/**
 * "התראות על סרטון חדש": Web Push, also when the site is closed. The sender is push/worker.js (Cloudflare);
 * it only wakes sw.js, which reads data/latest.json and writes the notification.
 */
const API = "https://burgers-il-push.burgers-il.workers.dev";
const KEY = "BNnSbROI5egC0wGhvFpYcETq4Y9Zg2aMQ0uj8iaGjigxOGBtIt0r8vxOltuEngxSXKXKN6uJa_83cyAAg29J1SE"; // public half of the key in the Worker
const ON = "burgers_il_notify_v1"; // when this browser last registered
const RENEW_MS = 7 * 864e5;
const ua = navigator.userAgent;
const inApp = /BurgersILApp/.test(ua);
const isIos = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const embedded = /Instagram|FBAN|FBAV|TikTok/.test(ua);
const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const dialog = document.createElement("dialog");
dialog.className = "notify";
dialog.setAttribute("aria-labelledby", "notify-title");
document.body.appendChild(dialog);
dialog.addEventListener("click", (e) => (e.target === dialog || e.target.closest(".notify-close")) && dialog.close());
dialog.addEventListener("keydown", (e) => e.key === "Escape" && dialog.close());

const isOn = () => supported && !inApp && Boolean(localStorage.getItem(ON)) && Notification.permission === "granted";
const keyBytes = Uint8Array.from(atob(KEY.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function tell(path, sub) {
  const res = await fetch(`${API}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: sub.endpoint }),
    signal: AbortSignal.timeout(15000)
  });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
}

/** Registers this browser with its push service and with the Worker. Safe to repeat. */
async function subscribe() {
  await navigator.serviceWorker.register("sw.js");
  const reg = await navigator.serviceWorker.ready;
  reg.active.postMessage("remember");
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes }));
  await tell("subscribe", sub);
  localStorage.setItem(ON, String(Date.now()));
}

async function turnOn() {
  if ((await Notification.requestPermission()) !== "granted") return "denied";
  await subscribe();
  return "on";
}

async function turnOff() {
  localStorage.removeItem(ON);
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await tell("unsubscribe", sub).catch(() => {}); // the Worker drops a dead address by itself
    await sub.unsubscribe();
  }
  await reg?.unregister();
}

const btn = (cls, text) => `<button type="button" class="${cls}">${text}</button>`;
const SCREENS = {
  offer: [
    "לקבל התראה כשעולה סרטון חדש?",
    "נשלח הודעה כשסרטון חדש נכנס לאתר, גם כשהאתר סגור. בלי הרשמה ובלי מייל, ואפשר לכבות בכל רגע.",
    btn("notify-go notify-on", "הפעלת התראות")
  ],
  on: ["ההתראות פעילות", "כשסרטון חדש ייכנס לאתר תקבלו הודעה במכשיר הזה, גם כשהאתר סגור.", btn("notify-off", "כיבוי ההתראות")],
  denied: ["ההתראות חסומות בדפדפן", "כדי להפעיל: לחצו על הסמל שליד כתובת האתר, אפשרו התראות ונסו שוב.", ""],
  app: ["האפליקציה כבר שולחת התראות", "אם הן לא מגיעות, אפשרו התראות ל-BURGERS.IL בהגדרות הטלפון.", ""],
  ios: ["באייפון צריך קודם להוסיף למסך הבית", "פתחו את האתר ב-Safari, לחצו על שיתוף ובחרו ״הוספה למסך הבית״. אחר כך פתחו את האתר מהסמל החדש ולחצו שוב על ״התראות על סרטון חדש״.", ""],
  embedded: ["פתחו את האתר בדפדפן", "הדפדפן שבתוך האפליקציה לא תומך בהתראות. פתחו את התפריט, בחרו פתיחה בדפדפן ונסו שוב.", ""],
  unsupported: ["הדפדפן הזה לא תומך בהתראות", "נסו ב-Chrome, Edge או Firefox מעודכן.", ""],
  error: ["ההפעלה לא הצליחה", "בדקו את החיבור לאינטרנט ונסו שוב.", btn("notify-go notify-on", "ניסיון נוסף")]
};

function show(name) {
  const [title, text, acts] = SCREENS[name];
  dialog.innerHTML = `<h2 id="notify-title">${title}</h2><p>${text}</p><div class="notify-acts">${acts}${btn("notify-close", "סגירה")}</div>`;
  dialog.querySelector(".notify-on")?.addEventListener("click", async (e) => {
    e.target.disabled = true;
    show(await turnOn().catch((err) => (console.warn("notifications:", err), "error")));
    paint();
  });
  dialog.querySelector(".notify-off")?.addEventListener("click", async () => {
    await turnOff();
    dialog.close();
    paint();
  });
  if (!dialog.open) dialog.showModal();
}

const buttons = document.querySelectorAll("[data-notify]");
const paint = () => buttons.forEach((b) => (b.textContent = isOn() ? "ההתראות פעילות" : "התראות על סרטון חדש"));
buttons.forEach((b) =>
  b.addEventListener("click", () => {
    if (inApp) return show("app");
    if (isOn()) return show("on");
    if (embedded) return show("embedded");
    if (!supported) return show(isIos ? "ios" : "unsupported");
    show(Notification.permission === "denied" ? "denied" : "offer");
  })
);
paint();
// Keep it alive: browsers may replace the address, and every visit marks the current videos as seen.
if (isOn())
  navigator.serviceWorker.getRegistration().then(async (reg) => {
    const sub = await reg?.pushManager.getSubscription();
    if (!sub || Date.now() - Number(localStorage.getItem(ON)) > RENEW_MS) return subscribe();
    reg.active?.postMessage("remember");
  }).catch(() => {});
