/**
 * Visitors' ratings and reviews: 1 to 5 burgers in one tap, and a short text for those who want to write.
 * The server is reviews/worker.js (Cloudflare); a review is public at once. A place is visited.js's placeKey, so all
 * the videos of a place share its reviews; the chains of the challenge use "chain:<id>".
 * The site works without the server: ratings then simply do not show.
 */
import { VIDEOS } from "./data/videos.js";
import { placeKey } from "./visited.js";

const local = ["localhost", "127.0.0.1"].includes(location.hostname);
export const API = local ? "http://localhost:8788" : "https://burgers-il-reviews.burgers-il.workers.dev";
const MINE = "burgers_il_reviews_v1";
const DEVICE = "burgers_il_reviews_device";
const ENOUGH = 3; // ratings before a score is shown: one person must not decide a place's score
const MAX_TEXT = 300;
const WORDS = ["", "לא טוב", "ככה־ככה", "בסדר", "טעים", "מושלם"];
const TAGS = {
  worth: "שווה את המחיר",
  patty: "קציצה מעולה",
  fries: "צ׳יפס מעולה",
  bun: "לחמנייה מעולה",
  service: "שירות טוב",
  pricey: "יקר",
  slow: "המתנה ארוכה",
  dry: "יבש"
};
const ERRORS = {
  link: "אי אפשר לשים קישורים בביקורת. מחקו את הקישור ושלחו שוב.",
  contact: "אי אפשר לפרסם טלפון או מייל. מחקו אותם ושלחו שוב.",
  abuse: "יש בטקסט קללה או עלבון. נסחו אחרת ושלחו שוב.",
  slow: "יותר מדי פעולות ברצף. נסו שוב בעוד דקה.",
  network: "הגיעו היום הרבה דירוגים למקום הזה מהרשת שלכם. נסו שוב מחר."
};

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: this visit only */
  }
};
const mine = read(MINE) || {};
let device = read(DEVICE);
let totals = {};

async function api(path, body) {
  if (body) {
    if (!device) write(DEVICE, (device = crypto.randomUUID()));
    body = { ...body, device };
  }
  const res = await fetch(`${API}/${path}`, {
    ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(12000)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(ERRORS[data.error] || "השליחה לא הצליחה. בדקו את החיבור ונסו שוב.");
  return data;
}

/* ---------- the score, on cards and on the chains board ---------- */

const people = (n) => (n === 1 ? "דירוג אחד" : `${n} דירוגים`);

/** What the button that opens the reviews says. */
function chipHtml(key) {
  const [n, avg] = totals[key] || [0, 0];
  const text = n >= ENOUGH ? `<bdi dir="ltr"><b>${avg}</b>/5</bdi> · ${people(n)}` : n ? `${people(n)}, דרגו גם` : "אכלתם פה? דרגו";
  return `<span aria-hidden="true">🍔</span> <span>${text}</span>${mine[key] ? ' <span class="rv-done">דירגתם ✓</span>' : ""}`;
}

/** A button for any page part; one listener below serves them all. */
export const ratingChip = (key, name) =>
  key ? `<button type="button" class="rv-chip" data-rv="${esc(key)}" data-rv-name="${esc(name)}">${chipHtml(key)}</button>` : "";

const repaint = () => {
  document.querySelectorAll("[data-rv]").forEach((b) => (b.innerHTML = chipHtml(b.dataset.rv)));
  paintTop();
};

function setTotal(key, total) {
  if (total[0]) totals[key] = total;
  else delete totals[key];
  repaint();
}

/* ---------- the panel: the visitor's rating, then everybody's reviews ---------- */

let serial = 0;

export function reviewsPanel(key, name) {
  const id = `rv${++serial}`;
  const root = document.createElement("section");
  root.className = "rv";
  root.setAttribute("aria-labelledby", `${id}-t`);
  root.innerHTML = `
    <h3 id="${id}-t">מה אתם אומרים?</h3>
    <p class="rv-total"></p>
    <fieldset class="rv-stars">
      <legend>הדירוג שלכם</legend>
      <div class="rv-row">${[1, 2, 3, 4, 5]
        .map((n) => `<label><input type="radio" name="${id}" value="${n}" aria-label="${n} מתוך 5, ${WORDS[n]}" /><span aria-hidden="true">🍔</span></label>`)
        .join("")}<output class="rv-word"></output></div>
    </fieldset>
    <form class="rv-form" hidden>
      <div class="rv-tags" role="group" aria-label="מה בלט?">${Object.entries(TAGS)
        .map(([t, label]) => `<label><input type="checkbox" value="${t}" /><span>${label}</span></label>`)
        .join("")}</div>
      <label class="rv-field"><span>כמה מילים <small>(לא חובה)</small></span>
        <textarea name="text" rows="3" maxlength="${MAX_TEXT}" placeholder="מה אכלתם, ואיך היה?"></textarea></label>
      <label class="rv-field"><span>שם או כינוי <small>(לא חובה)</small></span>
        <input name="name" maxlength="24" autocomplete="nickname" /></label>
      <p class="rv-rules">הביקורת מתפרסמת מיד, וכולם רואים אותה. כתבו רק מה שחוויתם בעצמכם, בלי קללות, קישורים או טלפונים.</p>
      <div class="rv-acts">
        <button class="rv-send">פרסום הביקורת</button>
        <button type="button" class="rv-remove">מחיקת הדירוג שלי</button>
      </div>
    </form>
    <p class="rv-msg" role="status"></p>
    <ul class="rv-list"></ul>`;
  const $ = (s) => root.querySelector(s);
  const form = $(".rv-form");
  const radios = [...root.querySelectorAll(".rv-stars input")];
  const say = (text, bad = false) => {
    $(".rv-msg").textContent = text;
    $(".rv-msg").classList.toggle("is-bad", bad);
  };

  function paint() {
    const [n, avg] = totals[key] || [0, 0];
    $(".rv-total").innerHTML =
      n >= ENOUGH ? `ציון הקהל: <strong>${avg}</strong> מתוך 5 · ${people(n)}` : n ? `${people(n)} עד עכשיו. הציון יופיע אחרי ${ENOUGH} דירוגים.` : "עוד אין דירוגים. תהיו הראשונים!";
    const stars = mine[key]?.stars || 0;
    radios.forEach((r) => (r.checked = Number(r.value) === stars));
    $(".rv-row").style.setProperty("--n", stars);
    showStars(stars);
    form.hidden = !stars;
  }
  function showStars(n) {
    radios.forEach((r) => r.parentElement.classList.toggle("is-on", Number(r.value) <= n));
    $(".rv-word").textContent = WORDS[n];
  }
  function fill() {
    const m = mine[key] || {};
    form.elements.text.value = m.text || "";
    form.elements.name.value = m.name || read(`${MINE}_name`) || "";
    form.querySelectorAll(".rv-tags input").forEach((b) => (b.checked = (m.tags || []).includes(b.value)));
  }

  async function list() {
    try {
      const rows = await api(`reviews?place=${encodeURIComponent(key)}`);
      const day = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "short", year: "numeric" });
      $(".rv-list").innerHTML = rows
        .map(
          (r) => `<li>
            <div class="rv-by"><strong><bdi>${esc(r.name || "בורגריסט אנונימי")}</bdi></strong><span class="rv-given" aria-label="${r.stars} מתוך 5">🍔 <bdi dir="ltr">${r.stars}/5</bdi></span><time>${day.format(new Date(r.created))}</time></div>
            ${r.text ? `<p dir="auto">${esc(r.text)}</p>` : ""}
            ${r.tags.length ? `<div class="rv-given-tags">${r.tags.map((t) => `<span>${TAGS[t] || ""}</span>`).join("")}</div>` : ""}
            ${r.text ? `<button type="button" class="rv-report" data-report="${r.id}">דיווח</button>` : ""}
          </li>`
        )
        .join("");
    } catch {
      say("לא הצלחנו לטעון את הביקורות. נסו שוב עוד מעט.", true);
    }
  }

  /** One request at a time, so quick taps cannot arrive out of order. */
  let busy = false;
  let again = false;
  async function saveStars(stars) {
    const before = mine[key];
    mine[key] = { ...before, stars };
    paint();
    if (!before) fill();
    if (busy) return void (again = true);
    busy = true;
    try {
      do {
        again = false;
        const { total } = await api("review", { place: key, ...mine[key] });
        setTotal(key, total);
      } while (again);
      write(MINE, mine);
      say("הדירוג נשמר. רוצים להוסיף כמה מילים?");
      window.__burgerSfx?.("pop");
      list();
    } catch (err) {
      if (before) mine[key] = before;
      else delete mine[key];
      say(err.message, true);
      repaint();
    }
    busy = false;
    paint();
  }

  $(".rv-stars").addEventListener("change", (e) => saveStars(Number(e.target.value)));
  $(".rv-row").addEventListener("pointerover", (e) => {
    const input = e.pointerType === "mouse" && e.target.closest("label")?.querySelector("input");
    if (input) showStars(Number(input.value));
  });
  $(".rv-row").addEventListener("pointerleave", () => showStars(mine[key]?.stars || 0));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    const next = {
      stars: mine[key].stars,
      text: form.elements.text.value.trim(),
      name: form.elements.name.value.trim(),
      tags: [...form.querySelectorAll(".rv-tags input:checked")].map((b) => b.value)
    };
    busy = $(".rv-send").disabled = true;
    try {
      const { total } = await api("review", { place: key, ...next });
      mine[key] = next;
      write(MINE, mine);
      write(`${MINE}_name`, next.name);
      setTotal(key, total);
      paint();
      say("תודה! הביקורת באתר. אפשר לערוך אותה כאן בכל רגע, מהדפדפן הזה.");
      await list();
    } catch (err) {
      say(err.message, true);
    }
    busy = $(".rv-send").disabled = false;
  });

  $(".rv-remove").addEventListener("click", async () => {
    if (busy) return;
    busy = true;
    try {
      const { total } = await api("remove", { place: key });
      delete mine[key];
      write(MINE, mine);
      setTotal(key, total);
      paint();
      say("הדירוג והביקורת נמחקו.");
      radios[0].focus({ preventScroll: true });
      await list();
    } catch (err) {
      say(err.message, true);
    }
    busy = false;
  });

  $(".rv-list").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-report]");
    if (!b) return;
    b.disabled = true;
    try {
      await api("report", { id: Number(b.dataset.report) });
      b.textContent = "הדיווח נשלח, תודה";
    } catch (err) {
      b.disabled = false;
      say(err.message, true);
    }
  });

  root.dataset.place = name;
  paint();
  fill();
  list();
  return root;
}

/* ---------- the dialog, opened by any score button ---------- */

const dialog = document.createElement("dialog");
dialog.className = "notify rv-dialog";
dialog.setAttribute("aria-labelledby", "rv-dialog-title");
document.body.appendChild(dialog);
dialog.addEventListener("click", (e) => (e.target === dialog || e.target.closest(".rv-close")) && dialog.close());

addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-rv]");
  if (!b) return;
  dialog.innerHTML = `<div class="rv-dialog-head"><h2 id="rv-dialog-title">${esc(b.dataset.rvName)}</h2><button type="button" class="rv-close" aria-label="סגירה">✕</button></div>`;
  dialog.append(reviewsPanel(b.dataset.rv, b.dataset.rvName));
  dialog.showModal();
});

/* ---------- "בחירת הקהל": the best-rated places ---------- */

const byPlace = new Map();
for (const v of VIDEOS) {
  const key = placeKey(v);
  if (key && v.reel?.poster && !byPlace.has(key)) byPlace.set(key, v);
}

function paintTop() {
  const section = document.getElementById("crowd");
  if (!section) return;
  // Pulled towards an average score, so 3 perfect ratings do not beat 80 excellent ones.
  const rank = ([n, avg]) => (n * avg + 5 * 3.5) / (n + 5);
  const top = Object.entries(totals)
    .filter(([key, [n]]) => n >= ENOUGH && byPlace.has(key))
    .sort((a, b) => rank(b[1]) - rank(a[1]))
    .slice(0, 10);
  section.hidden = top.length < 3;
  section.querySelector("ol").innerHTML = top
    .map(([key, [n, avg]], i) => {
      const v = byPlace.get(key);
      return `<li class="pop-tile" style="--i:${i}"><button type="button" class="pop-btn" data-open="${esc(v.id)}">
        <span class="pop-rank" aria-hidden="true">${i + 1}</span>
        <span class="pop-media"><img src="${esc(v.reel.poster)}" alt="" loading="lazy" decoding="async" /><span class="pop-metric">🍔 <bdi dir="ltr">${avg}/5</bdi> · ${people(n)}</span></span>
        <span class="pop-name">${esc(v.name.split(" — ")[0])}</span><span class="pop-city">📍 ${esc(v.city)}</span>
      </button></li>`;
    })
    .join("");
}

document.getElementById("crowd")?.addEventListener("click", (e) => {
  const b = e.target.closest("[data-open]");
  if (b) dispatchEvent(new CustomEvent("burgers:open", { detail: b.dataset.open }));
});

api("summary")
  .then((data) => {
    totals = { ...data, ...totals };
    repaint();
  })
  .catch(() => {});
