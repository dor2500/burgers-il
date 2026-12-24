/**
 * "התראות על סרטון חדש", without a push server:
 *  - Android: the app (its own background check, NewReelWorker) is offered first.
 *  - A browser: sw.js compares data/latest.json with what was there before, every few minutes while the
 *    site is open, and from the background when the site is installed in Chrome / Edge.
 */
const ON = "burgers_il_notify_v1";
const EVERY_MS = 5 * 60e3;
const ua = navigator.userAgent;
const inApp = /BurgersILApp/.test(ua);
const isAndroid = /Android/.test(ua);
const isIos = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const supported = !isIos && "serviceWorker" in navigator && "Notification" in window;
const APK = document.querySelector("a.app-dl")?.href;

const dialog = document.createElement("dialog");
dialog.className = "notify";
dialog.setAttribute("aria-labelledby", "notify-title");
document.body.appendChild(dialog);
dialog.addEventListener("click", (e) => (e.target === dialog || e.target.closest(".notify-close")) && dialog.close());
dialog.addEventListener("keydown", (e) => e.key === "Escape" && dialog.close());

const isOn = () => supported && !inApp && localStorage.getItem(ON) === "1" && Notification.permission === "granted";

let timer = 0;
async function start() {
  await navigator.serviceWorker.register("sw.js");
  const reg = await navigator.serviceWorker.ready;
  reg.active.postMessage("remember");
  clearInterval(timer);
  timer = setInterval(() => isOn() && reg.active.postMessage("check"), EVERY_MS);
  // Granted only to an installed site; elsewhere the check while the site is open is what there is.
  await reg.periodicSync?.register("new-video", { minInterval: 3 * 36e5 }).catch(() => {});
}

async function turnOn() {
  if ((await Notification.requestPermission()) !== "granted") return "denied";
  await start();
  localStorage.setItem(ON, "1");
  return "on";
}

async function turnOff() {
  localStorage.removeItem(ON);
  clearInterval(timer);
  await (await navigator.serviceWorker.getRegistration())?.unregister();
}

const btn = (cls, text) => `<button type="button" class="${cls}">${text}</button>`;
const SCREENS = {
  android: [
    "לקבל התראה כשעולה סרטון חדש?",
    "האפליקציה שלנו בודקת כל כמה שעות אם עלה סרטון ושולחת התראה, גם כשהיא סגורה.",
    `<a class="notify-go" href="${APK}">הורדת האפליקציה</a>${btn("notify-on", "רק בדפדפן")}`
  ],
  offer: [
    "לקבל התראה כשעולה סרטון חדש?",
    "כשהאתר פתוח בלשונית, גם אם אתם בחלון אחר, תקבלו הודעה על כל סרטון חדש שנכנס.",
    btn("notify-go notify-on", "הפעלת התראות")
  ],
  on: ["ההתראות פעילות", "השאירו את האתר פתוח בלשונית, ותקבלו הודעה כשנכנס סרטון חדש.", btn("notify-off", "כיבוי ההתראות")],
  denied: ["ההתראות חסומות בדפדפן", "כדי להפעיל: לחצו על הסמל שליד כתובת האתר, אפשרו התראות ונסו שוב.", ""],
  app: ["האפליקציה כבר שולחת התראות", "אם הן לא מגיעות, אפשרו התראות ל-BURGERS.IL בהגדרות הטלפון.", ""],
  ios: ["באייפון עוד אין התראות", "ההתראות זמינות כרגע באנדרואיד ובמחשב. הסרטונים החדשים תמיד מופיעים באתר תחת ״חם מהגריל״.", ""],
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
    if (isIos) return show("ios");
    if (isOn()) return show("on");
    if (isAndroid && APK) return show("android");
    if (!supported) return show("unsupported");
    show(Notification.permission === "denied" ? "denied" : "offer");
  })
);
paint();
if (isOn()) start().catch(() => {});
