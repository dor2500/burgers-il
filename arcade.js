/**
 * "ארקייד ההמבורגרים": the games section and the full-screen player every game runs in.
 * Each game is a module in games/ with start(host, api) and is loaded only when it is opened.
 *   api: add(points) · lives(n) · sfx(name) · over({ text, videos }) · reduced
 *   returns: { stage? , key?(event, down), pause?, resume?, cleanup? }
 * Best scores, medals and the daily challenge live in localStorage; "#play-<id>" opens a game.
 */
import { drawBurger, drawLayer } from "./games/art.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const touch = matchMedia("(pointer: coarse)").matches;
const nf = new Intl.NumberFormat("he-IL");
const sfx = (name) => window.__burgerSfx?.(name);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

/* ---------------- The games ---------------- */

const GAMES = [
  {
    id: "missiles", name: "כיפת בורגר", hue: 255, goals: [500, 1500, 3500], featured: true, load: () => import("./games/missiles.js"),
    blurb: "טילי קטשופ וחרדל נופלים על ההמבורגרייה. ירו קציצות ויירטו אותם באוויר!",
    how: ["לחצו על השמיים, קצת לפני הבקבוק, כדי לשגר לשם קציצה.", "פיצוץ שתופס כמה בקבוקים ביחד שווה הרבה יותר.", "פגעו בצ׳יפס המעופף: הוא מחזיר המבורגר אבוד או נותן קציצות בלי הגבלה."],
    keys: "חצים לכיוון, רווח לירי"
  },
  {
    id: "tower", name: "מגדל ההמבורגר", hue: 22, goals: [25, 60, 120], load: () => import("./games/tower.js"),
    blurb: "כמה גבוה תצליחו לבנות לפני שהכול נופל?",
    how: ["השכבה הבאה מתנדנדת מעל ההמבורגר. לחצו כדי להפיל אותה.", "מה שבולט החוצה נחתך, והמגדל נהיה צר יותר.", "שלוש הנחות מושלמות ברצף מרחיבות אותו בחזרה."],
    keys: "רווח להפלה"
  },
  {
    id: "kitchen", name: "מטבח בלחץ", hue: 205, goals: [150, 350, 700], load: () => import("./games/kitchen.js"),
    blurb: "לקוחות רעבים, 45 שניות, ואתם לבד במטבח.",
    how: ["בנו את ההמבורגר שבהזמנה, מלמטה למעלה ובסדר הנכון.", "כל המבורגר נכון מוסיף זמן. כל טעות עולה 3 שניות."],
    keys: "מקשים 1 עד 8"
  },
  {
    id: "grill", name: "אש על הגריל", hue: 8, goals: [250, 600, 1400], load: () => import("./games/grill.js"),
    blurb: "הפכו כל קציצה ברגע המדויק, שנייה לפני שהיא נשרפת.",
    how: ["כשהטבעת נכנסת לאזור הזהוב, לחצו כדי להפוך.", "בפעם השנייה לחצו כדי להגיש.", "שלוש קציצות שרופות וסוגרים את הגריל."],
    keys: "מקשים 1 עד 6"
  },
  {
    id: "catch", name: "גשם של תוספות", hue: 140, goals: [200, 500, 1000], load: () => import("./games/catch.js"),
    blurb: "הכול נופל מהשמיים. תפסו רק את מה שהזמינו.",
    how: ["הזיזו את הלחמנייה ותפסו את מה שמופיע בהזמנה.", "תוספת שלא הוזמנה או קציצה שרופה עולות בחיים.", "סיימו לפני שפס הסבלנות של הלקוח נגמר."],
    keys: "חצים או עכבר"
  },
  {
    id: "memory", name: "זיכרון בורגר", hue: 265, goals: [120, 300, 550], load: () => import("./games/memory.js"),
    blurb: "מצאו זוגות של סרטונים אמיתיים מהערוץ.",
    how: ["הציצו בקלפים, ואז מצאו את הזוגות.", "זוגות ברצף שווים יותר, והזמן שנשאר הופך לבונוס.", "כל לוח גדול מהקודם."],
    keys: "עכבר"
  },
  {
    id: "quiz", name: "חידון הבורגריסטים", hue: 45, goals: [500, 750, 1000], load: () => import("./games/quiz.js"),
    blurb: "10 שאלות על הערוץ. כמה אתם באמת מכירים?",
    how: ["איפה זה, באיזו שנה עלה, ומה הכי נצפה.", "12 שניות לכל שאלה. תשובה מהירה שווה יותר."],
    keys: "מקשים 1 עד 4"
  }
];
const BY_ID = Object.fromEntries(GAMES.map((g) => [g.id, g]));
const MEDALS = [
  { name: "ארד", cls: "bronze" },
  { name: "כסף", cls: "silver" },
  { name: "זהב", cls: "gold" }
];
const RANKS = [
  [0, "שוטף כלים"], [2, "אחראי צ׳יפס"], [5, "איש גריל"], [9, "סו־שף"], [13, "שף ראשי"], [21, "אגדת המבורגרים"]
];
const medalOf = (game, score) => game.goals.filter((g) => score >= g).length; // 0–3
const medalHtml = (level) => (level ? `<span class="medal medal--${MEDALS[level - 1].cls}" title="מדליית ${MEDALS[level - 1].name}"></span>` : "");

/* ---------------- Saved progress ---------------- */

const KEY = "burgers_il_arcade_v1";
const save = { best: {}, daily: { last: "", streak: 0 } };
try {
  const s = JSON.parse(localStorage.getItem(KEY) || "{}");
  for (const g of GAMES) if (Number.isFinite(s.best?.[g.id])) save.best[g.id] = s.best[g.id];
  if (typeof s.daily?.last === "string") save.daily = { last: s.daily.last, streak: Number(s.daily.streak) || 0 };
} catch {
  /* corrupt or blocked storage: start fresh */
}
function store() {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* private mode */
  }
}
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const yesterday = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayKey(d);
};
/** Today's challenge: one game and a target between bronze and silver, the same for everyone. */
function daily() {
  const d = new Date();
  const n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const game = GAMES[n % GAMES.length];
  const [lo, hi] = game.goals;
  const target = Math.round((lo + (hi - lo) * [0.3, 0.6, 1][Math.floor(n / GAMES.length) % 3]) / 5) * 5;
  return { game, target, done: save.daily.last === dayKey() };
}

/* ---------------- Card art ---------------- */

function paint(canvas, id) {
  const w = 320;
  const h = 200;
  canvas.width = w * 2;
  canvas.height = h * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  const scene = {
    missiles() {
      [[66, 84, "#dc2626", 0.35], [254, 58, "#facc15", -0.3]].forEach(([x, y, color, a]) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-a);
        const g = ctx.createLinearGradient(0, -110, 0, 0);
        g.addColorStop(0, "rgba(255,255,255,0)");
        g.addColorStop(1, color);
        ctx.fillStyle = g;
        ctx.fillRect(-8, -110, 16, 100);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(-14, -36, 28, 46, 7);
        ctx.fill();
        ctx.fillStyle = "rgba(0,0,0,.35)";
        ctx.fillRect(-14, -20, 28, 12);
        ctx.fillStyle = "#fffbeb";
        ctx.beginPath();
        ctx.moveTo(-10, 10);
        ctx.lineTo(10, 10);
        ctx.lineTo(2, 30);
        ctx.lineTo(-2, 30);
        ctx.fill();
        ctx.restore();
      });
      const f = ctx.createRadialGradient(160, 62, 0, 160, 62, 44);
      f.addColorStop(0, "#fffbeb");
      f.addColorStop(0.5, "#fde047");
      f.addColorStop(1, "rgba(249,115,22,.35)");
      ctx.fillStyle = f;
      ctx.beginPath();
      ctx.arc(160, 62, 44, 0, 7);
      ctx.fill();
      drawBurger(ctx, ["patty", "cheese", "lettuce"], 160, 196, 104);
    },
    tower() {
      ctx.translate(160, 204);
      ctx.rotate(-0.04);
      drawBurger(ctx, ["patty", "cheese", "tomato", "patty", "lettuce", "egg"], 0, 0, 130, { top: false });
      ctx.rotate(0.04);
      drawLayer(ctx, "patty", 52, -146, 126);
    },
    kitchen() {
      ctx.fillStyle = "#fffbeb";
      ctx.save();
      ctx.translate(228, 104);
      ctx.rotate(0.07);
      ctx.beginPath();
      ctx.roundRect(-60, -80, 120, 160, 8);
      ctx.fill();
      drawBurger(ctx, ["patty", "cheese", "lettuce"], 0, 62, 92);
      ctx.restore();
      drawBurger(ctx, ["patty"], 90, 178, 118, { top: false });
      drawLayer(ctx, "cheese", 86, 100, 118);
    },
    grill() {
      for (let y = 10; y < h; y += 20) {
        ctx.fillStyle = "rgba(0,0,0,.6)";
        ctx.fillRect(0, y, w, 9);
      }
      [[92, 104, 0.8, "#6b2710"], [228, 104, 0.45, "#d97362"]].forEach(([x, y, k, color]) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 50, 0, 7);
        ctx.fill();
        ctx.lineWidth = 10;
        ctx.strokeStyle = "rgba(0,0,0,.55)";
        ctx.beginPath();
        ctx.arc(x, y, 64, 0, 7);
        ctx.stroke();
        ctx.strokeStyle = k > 0.6 ? "#facc15" : "#f5f5f4";
        ctx.beginPath();
        ctx.arc(x, y, 64, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
        ctx.stroke();
      });
      ctx.strokeStyle = "rgba(20,8,4,.75)";
      ctx.lineWidth = 7;
      for (const o of [-22, 0, 22]) {
        ctx.beginPath();
        ctx.moveTo(62, 104 + o);
        ctx.lineTo(122, 104 + o);
        ctx.stroke();
      }
    },
    catch() {
      [["tomato", 60, 50, -0.3], ["cheese", 250, 40, 0.25], ["burnt", 270, 120, -0.15], ["egg", 160, 78, 0.1], ["pickles", 52, 120, 0.3]].forEach(([l, x, y, a]) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        drawLayer(ctx, l, 0, 8, 78);
        ctx.restore();
      });
      drawBurger(ctx, ["patty", "lettuce"], 160, 196, 124, { top: false });
    },
    memory() {
      [[70, -0.12, false], [160, 0.03, true], [250, 0.12, false]].forEach(([x, a, up]) => {
        ctx.save();
        ctx.translate(x, 104);
        ctx.rotate(a);
        ctx.fillStyle = up ? "#fffbeb" : "#7c3aed";
        ctx.strokeStyle = up ? "#fde68a" : "#c4b5fd";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(-40, -62, 80, 124, 12);
        ctx.fill();
        ctx.stroke();
        if (up) drawBurger(ctx, ["patty", "cheese"], 0, 46, 62);
        else {
          ctx.fillStyle = "rgba(255,255,255,.16)";
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, 7);
          ctx.fill();
        }
        ctx.restore();
      });
    },
    quiz() {
      drawBurger(ctx, ["lettuce", "patty", "cheese"], 112, 188, 130);
      ctx.fillStyle = "#fffbeb";
      ctx.beginPath();
      ctx.roundRect(188, 24, 96, 88, 22);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(200, 94);
      ctx.lineTo(178, 124);
      ctx.lineTo(226, 110);
      ctx.fill();
      ctx.fillStyle = "#c2410c";
      ctx.font = '900 70px "Rubik", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("?", 236, 72);
    }
  };
  scene[id]();
}

/* ---------------- The section on the page ---------------- */

const section = document.getElementById("games");
const gridEl = section.querySelector(".arc-grid");

gridEl.innerHTML = GAMES.map(
  (g) => `
  <li${g.featured ? ' class="is-featured"' : ""}>
    <button type="button" class="arc-card" data-game="${g.id}" style="--hue:${g.hue}">
      <canvas aria-hidden="true"></canvas>
      <span class="arc-card-body">
        <strong>${g.name}</strong>
        <span>${g.blurb}</span>
        <span class="arc-card-best"></span>
      </span>
    </button>
  </li>`
).join("");
gridEl.querySelectorAll(".arc-card").forEach((c) => paint(c.querySelector("canvas"), c.dataset.game));

function paintSection() {
  let points = 0;
  for (const g of GAMES) {
    const best = save.best[g.id] || 0;
    const m = medalOf(g, best);
    points += m;
    gridEl.querySelector(`[data-game="${g.id}"] .arc-card-best`).innerHTML = best ? `${medalHtml(m)} שיא ${nf.format(best)}` : "עוד לא שיחקתם";
  }
  const rank = RANKS.findLast(([need]) => points >= need);
  const next = RANKS.find(([need]) => need > points);
  section.querySelector(".arc-rank-name").textContent = rank[1];
  section.querySelector(".arc-rank-next").textContent = next ? `עוד ${next[0] - points} נקודות מדליה לדרגת ${next[1]}` : "אספתם את כל מדליות הזהב!";
  section.querySelector(".arc-rank-bar span").style.transform = `scaleX(${points / (GAMES.length * 3)})`;

  const d = daily();
  const streak = save.daily.last === dayKey() || save.daily.last === yesterday() ? save.daily.streak : 0;
  const box = section.querySelector(".arc-daily");
  box.classList.toggle("is-done", d.done);
  box.querySelector(".arc-daily-text").textContent = d.done
    ? `השלמתם את האתגר של היום. מחר מחכה חדש.`
    : `הגיעו ל־${d.target} נקודות ב״${d.game.name}״`;
  box.querySelector(".arc-daily-streak").textContent = streak > 1 ? `${streak} ימים ברצף` : "";
  const btn = box.querySelector("button");
  btn.dataset.game = d.game.id;
  btn.textContent = d.done ? "לשחק שוב" : "לאתגר";
}

/* ---------------- The player ---------------- */

const root = document.createElement("div");
root.className = "arcade";
root.hidden = true;
root.tabIndex = -1;
root.setAttribute("role", "dialog");
root.setAttribute("aria-modal", "true");
root.innerHTML = `
  <header class="arc-top">
    <strong class="arc-title"></strong>
    <div class="arc-score"><b>0</b><small></small></div>
    <div class="arc-tools">
      <span class="arc-lives" role="img"></span>
      <button type="button" class="arc-sound"></button>
      <button type="button" class="arc-pause" aria-label="השהיה">❚❚</button>
      <button type="button" class="arc-close" aria-label="סגירת המשחק">✕</button>
    </div>
  </header>
  <div class="arc-stage"></div>
  <div class="arc-panel" hidden></div>`;
document.body.appendChild(root);
const $ = (s) => root.querySelector(s);
const stageEl = $(".arc-stage");
const panel = $(".arc-panel");

let game = null; // the GAMES entry on screen
let run = null; // the running instance
let mode = "closed"; // closed · intro · loading · play · paused · over
let score = 0;
let pushed = false;
let returnFocus = null;
let session = 0;

function setMode(m) {
  mode = m;
  root.dataset.mode = m;
  $(".arc-pause").hidden = m !== "play";
}
function paintScore(pop = false) {
  const b = $(".arc-score b");
  b.textContent = nf.format(score);
  if (pop && !reduced) b.animate([{ transform: "scale(1.35)" }, { transform: "scale(1)" }], { duration: 220, easing: "cubic-bezier(.34,1.56,.64,1)" });
}
function paintSound() {
  const on = document.getElementById("sfx-toggle")?.getAttribute("aria-pressed") === "true";
  $(".arc-sound").textContent = on ? "🔊" : "🔇";
  $(".arc-sound").setAttribute("aria-label", on ? "כיבוי צלילים" : "הפעלת צלילים");
}
function showPanel(html, focus = ".arc-go") {
  panel.innerHTML = `<div class="arc-box">${html}</div>`;
  panel.hidden = false;
  panel.querySelector(focus)?.focus({ preventScroll: true });
}

function stopRun() {
  session++;
  run?.stage?.destroy();
  run?.cleanup?.();
  run = null;
  stageEl.replaceChildren();
}

function intro() {
  stopRun();
  setMode("intro");
  score = 0;
  paintScore();
  $(".arc-lives").textContent = "";
  const best = save.best[game.id] || 0;
  const d = daily();
  showPanel(`
    <canvas class="arc-art" style="--hue:${game.hue}" aria-hidden="true"></canvas>
    <h3>${game.name}</h3>
    <ul class="arc-how">${game.how.map((l) => `<li>${l}</li>`).join("")}</ul>
    ${touch ? "" : `<p class="arc-keys">במקלדת: ${game.keys}</p>`}
    <div class="arc-goals">${game.goals.map((g, i) => `<span class="${best >= g ? "is-won" : ""}">${medalHtml(i + 1)} ${nf.format(g)}</span>`).join("")}</div>
    ${d.game === game && !d.done ? `<p class="arc-note">האתגר של היום: ${d.target} נקודות</p>` : ""}
    <button type="button" class="arc-go" data-act="start">יאללה, משחקים</button>`);
  paint(panel.querySelector(".arc-art"), game.id);
}

async function begin() {
  stopRun();
  const mine = session;
  setMode("loading");
  panel.hidden = true;
  score = 0;
  paintScore();
  $(".arc-lives").textContent = "";
  const g = game;
  const best = save.best[g.id] || 0;
  $(".arc-score small").textContent = best ? `שיא ${nf.format(best)}` : "";
  let mod;
  try {
    mod = await g.load();
  } catch {
    if (mine === session) showPanel(`<h3>המשחק לא נטען</h3><p>בדקו את החיבור לאינטרנט ונסו שוב.</p><button type="button" class="arc-go" data-act="start">נסו שוב</button>`);
    return;
  }
  if (mine !== session) return; // closed while loading
  run = mod.start(stageEl, {
    reduced,
    sfx,
    add(n) {
      if (mine !== session) return;
      score += n;
      paintScore(true);
    },
    lives(n) {
      $(".arc-lives").textContent = "❤️".repeat(Math.max(0, n)) + "🖤".repeat(Math.max(0, 3 - n));
      $(".arc-lives").setAttribute("aria-label", `נשארו ${n} חיים`);
    },
    over: (result) => mine === session && finish(result)
  });
  setMode("play");
  run.stage?.play();
  root.focus({ preventScroll: true });
}

function pause() {
  if (mode !== "play") return;
  run.stage?.pause();
  run.pause?.();
  setMode("paused");
  showPanel(`
    <h3>הפסקת צ׳יפס</h3>
    <button type="button" class="arc-go" data-act="resume">להמשיך</button>
    <button type="button" class="arc-alt" data-act="start">להתחיל מחדש</button>
    <button type="button" class="arc-alt" data-act="close">לצאת</button>`);
}
function resume() {
  if (mode !== "paused") return;
  panel.hidden = true;
  setMode("play");
  run.resume?.();
  run.stage?.play();
  root.focus({ preventScroll: true });
}

function finish({ text = "", videos = [] } = {}) {
  run?.stage?.pause();
  run?.pause?.();
  setMode("over");
  const before = save.best[game.id] || 0;
  const record = score > before;
  if (record) save.best[game.id] = score;
  const d = daily();
  const dailyDone = d.game === game && !d.done && score >= d.target;
  if (dailyDone) save.daily = { last: dayKey(), streak: save.daily.last === yesterday() ? save.daily.streak + 1 : 1 };
  store();
  paintSection();
  const m = medalOf(game, score);
  const goal = game.goals[m];
  const others = GAMES.filter((g) => g !== game).sort((a, b) => (save.best[a.id] || 0) - (save.best[b.id] || 0)).slice(0, 2);
  showPanel(`
    <div class="arc-medal">${m ? medalHtml(m) : `<span class="medal medal--none"></span>`}</div>
    <p class="arc-final"><b>0</b> נקודות</p>
    ${record && before ? `<p class="arc-note is-record">שיא חדש! הקודם היה ${nf.format(before)}</p>` : ""}
    ${dailyDone ? `<p class="arc-note is-record">השלמתם את האתגר של היום${save.daily.streak > 1 ? `, ${save.daily.streak} ימים ברצף` : ""}!</p>` : ""}
    <p class="arc-sum">${esc(text)}${goal ? `. עוד ${nf.format(goal - score)} למדליית ${MEDALS[m].name}` : ""}</p>
    ${videos.length ? `<div class="arc-videos">${videos.map((v) => `<button type="button" data-video="${esc(v.id)}" title="${esc(v.name)}"><img src="${esc(v.reel.poster)}" alt="${esc(v.name)}" /></button>`).join("")}</div>` : ""}
    <button type="button" class="arc-go" data-act="start">עוד סיבוב</button>
    <div class="arc-row">
      <button type="button" class="arc-alt" data-act="share">לשתף תוצאה</button>
      <button type="button" class="arc-alt" data-act="close">לכל המשחקים</button>
    </div>
    <div class="arc-more">${others.map((g) => `<button type="button" data-open-game="${g.id}">${g.name} ←</button>`).join("")}</div>`);
  const out = panel.querySelector(".arc-final b");
  const total = score;
  if (reduced || !total) out.textContent = nf.format(total);
  else {
    const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 700));
      out.textContent = nf.format(Math.round(total * (1 - (1 - k) ** 3)));
      if (k < 1 && out.isConnected) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  sfx(m ? "ding" : "pop");
}

async function share() {
  const url = `${location.origin}${location.pathname}#play-${game.id}`;
  const m = medalOf(game, score);
  const text = `${nf.format(score)} נקודות ב״${game.name}״${m ? ` ומדליית ${MEDALS[m - 1].name}` : ""}. תעברו אותי? 🍔`;
  try {
    if (navigator.share && touch) await navigator.share({ title: "BURGERS.IL", text, url });
    else {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      const b = panel.querySelector('[data-act="share"]');
      if (b) b.textContent = "הועתק ✓";
    }
  } catch {
    /* the user closed the share sheet */
  }
}

export function openGame(id, { push = true } = {}) {
  if (!BY_ID[id]) return;
  if (mode === "closed") {
    returnFocus = document.activeElement;
    document.body.style.overflow = "hidden";
    document.querySelectorAll("video").forEach((v) => v.pause());
    for (const el of document.body.children) if (el !== root && !el.inert && el.tagName !== "SCRIPT") (el.inert = true), el.setAttribute("data-arc-inert", "");
    pushed = push;
    if (push) history.pushState({ arcade: id }, "", `#play-${id}`);
  } else history.replaceState(history.state, "", `#play-${id}`);
  game = BY_ID[id];
  root.hidden = false;
  root.setAttribute("aria-label", game.name);
  root.style.setProperty("--hue", game.hue);
  $(".arc-title").textContent = game.name;
  $(".arc-score small").textContent = "";
  paintSound();
  intro();
}

function hide() {
  if (mode === "closed") return;
  stopRun();
  setMode("closed");
  root.hidden = true;
  panel.hidden = true;
  document.body.style.overflow = "";
  document.querySelectorAll("[data-arc-inert]").forEach((el) => {
    el.inert = false;
    el.removeAttribute("data-arc-inert");
  });
  returnFocus?.focus?.({ preventScroll: true });
}
function close() {
  if (mode === "closed") return;
  const back = pushed;
  hide();
  if (back) history.back();
  else history.replaceState(null, "", location.pathname + location.search);
}

root.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.classList.contains("arc-close")) close();
  else if (b.classList.contains("arc-pause")) pause();
  else if (b.classList.contains("arc-sound")) {
    document.getElementById("sfx-toggle")?.click();
    paintSound();
  } else if (b.dataset.openGame) openGame(b.dataset.openGame);
  else if (b.dataset.video) {
    const id = b.dataset.video;
    close();
    dispatchEvent(new CustomEvent("burgers:open", { detail: id }));
  } else if (b.dataset.act === "start") begin();
  else if (b.dataset.act === "resume") resume();
  else if (b.dataset.act === "share") share();
  else if (b.dataset.act === "close") close();
});

// Keys go to the game and never to the page behind it ("/" search, typed easter eggs…).
root.addEventListener("keydown", (e) => {
  e.stopPropagation();
  if (e.key === "Escape") {
    e.preventDefault();
    if (mode === "play") pause();
    else close();
    return;
  }
  if (e.key === "Tab") {
    const list = [...root.querySelectorAll("button:not(:disabled)")].filter((b) => b.offsetParent);
    const edge = e.shiftKey ? list[0] : list.at(-1);
    if (document.activeElement === edge || document.activeElement === root) {
      e.preventDefault();
      (e.shiftKey ? list.at(-1) : list[0])?.focus();
    }
    return;
  }
  // Space / Enter on a focused button should press it, not play.
  if (e.target.closest("button") && (e.key === " " || e.key === "Enter")) return;
  if (mode === "play" && run?.key?.(e, true)) e.preventDefault();
});
root.addEventListener("keyup", (e) => mode === "play" && run?.key?.(e, false));
document.addEventListener("visibilitychange", () => document.hidden && pause());
addEventListener("blur", pause);
addEventListener("popstate", hide);

section.addEventListener("click", (e) => {
  const b = e.target.closest("[data-game]");
  if (b) openGame(b.dataset.game);
});
addEventListener("burgers:game", (e) => openGame(e.detail));

paintSection();
const fromHash = () => {
  const id = /^#play-(\w+)$/.exec(location.hash)?.[1];
  if (id && mode === "closed") openGame(id, { push: false });
};
addEventListener("hashchange", fromHash);
fromHash();

// Local testing only: drive a game from the console.
if (location.hostname === "localhost") window.__arcade = { get run() { return run; }, get mode() { return mode; }, get score() { return score; }, begin, pause, resume, close, openGame };
