/** "חידון הבורגריסטים": ten quick questions built from the channel's own videos. Faster answers score more. */
import { VIDEOS } from "../data/videos.js";
import { hasPlace, normalize } from "../search-core.js";
import { pick, shuffle } from "./kit.js";

const ROUNDS = 10;
const TIME = 12;
const ABROAD = "חו״ל";
const nf = new Intl.NumberFormat("he-IL");
const NAMED = VIDEOS.filter((v) => v.named !== false && v.reel?.poster && !v.categories.includes("לא רק המבורגרים"));
// One spelling per city, so two answers are never the same place ("סניף ת״א" → "תל אביב").
const SAME = { "ת״א": "תל אביב", "רוטשילד ת״א": "תל אביב", "ראשל״צ": "ראשון לציון", "באקה אל ארבייה": "באקה אל גרביה" };
const cityOf = (v) => {
  const c = (v.city || "").replace(/^סניף /, "");
  return SAME[c] || c;
};
// Countries and regions would overlap with real cities ("ארה״ב" and "ניו יורק"), so they are not asked about.
const WIDE = new Set(["ארה״ב", "ארה״ב וקנדה", "אמריקה", "חו״ל", "הצפון", "קנדה", "צרפת", "איטליה", "אוסטריה", "פולין", "בולגריה", "רומניה", "תאילנד", "איסלנד", "סיציליה", "ליד ראש פינה"]);
const title = (v) => v.name.replace(/[״"“”]/g, "");
const brand = (v) => normalize(title(v).split("—")[0]).replace(/^מסעדת /, "");
// The name must not give the city away.
const CITY = NAMED.filter((v) => v.city && !WIDE.has(v.city) && !hasPlace(normalize(v.name), normalize(cityOf(v))));
const VIEWS = NAMED.filter((v) => v.reel.views > 0);
const YEARS = [...new Set(NAMED.map((v) => v.reel.uploadDate?.slice(0, 4)).filter(Boolean))];
const HOOKS = NAMED.filter((v) => {
  const hook = normalize(v.reel.hook || "");
  const words = normalize(v.name).split(" ").filter((w) => w.length > 2);
  return v.city && hook.length >= 25 && hook.length <= 120 && !words.some((w) => hook.includes(w));
});

function others(list, right, key) {
  const out = [];
  for (const v of shuffle(list)) {
    const k = key(v);
    if (k === right || out.includes(k)) continue;
    out.push(k);
    if (out.length === 3) break;
  }
  return out;
}

const MAKERS = {
  city() {
    const v = pick(CITY);
    // Wrong answers come from the same side of the border, so the right one never stands out.
    const abroad = v.categories.includes(ABROAD);
    // A chain may have a branch in another city: those cities are not "wrong", so they are left out.
    const branch = new Set(NAMED.filter((o) => brand(o) === brand(v)).map(cityOf));
    const near = CITY.filter((o) => o.categories.includes(ABROAD) === abroad && !branch.has(cityOf(o)));
    return { v, q: `איפה נמצא ״${title(v)}״?`, right: cityOf(v), wrong: others(near, cityOf(v), cityOf) };
  },
  hook() {
    const v = pick(HOOKS);
    return { v, hide: true, q: `לאיזה סרטון שייך התיאור: ״${v.reel.hook.replace(/[״"“”]/g, "").trim()}״?`, right: v.name, wrong: others(HOOKS, v.name, (o) => o.name) };
  },
  year() {
    const v = pick(NAMED.filter((o) => o.reel.uploadDate));
    const right = v.reel.uploadDate.slice(0, 4);
    return { v, q: `באיזו שנה עלה הסרטון ״${title(v)}״?`, right, wrong: shuffle(YEARS.filter((y) => y !== right)).slice(0, 3), sorted: true };
  },
  views() {
    const set = [];
    for (const v of shuffle(VIEWS)) {
      const far = (o) => Math.max(o.reel.views, v.reel.views) / Math.min(o.reel.views, v.reel.views) > 1.3;
      if (set.every((o) => o.name !== v.name && far(o))) set.push(v);
      if (set.length === 4) break;
    }
    set.sort((a, b) => b.reel.views - a.reel.views);
    return {
      v: set[0], hide: true, q: "לאיזה מהסרטונים יש הכי הרבה צפיות?",
      right: set[0].name, wrong: set.slice(1).map((o) => o.name), note: `${nf.format(set[0].reel.views)} צפיות`
    };
  }
};

export function start(host, api) {
  let round = 0;
  let time = TIME;
  let right = 0;
  let combo = 0;
  let cur = null;
  let locked = true;
  let wait = 0;
  let paused = false;
  let last = performance.now();
  const used = new Set();
  const plan = shuffle(["city", "city", "city", "city", "hook", "hook", "year", "year", "views", "views"]);
  const videos = [];

  const wrap = document.createElement("div");
  wrap.className = "quiz";
  wrap.innerHTML = `
    <div class="quiz-dots" aria-hidden="true">${"<i></i>".repeat(ROUNDS)}</div>
    <div class="quiz-media"><img alt="" /><span class="quiz-mark" aria-hidden="true">?</span></div>
    <div class="mem-bar"><span></span></div>
    <p class="quiz-q" aria-live="polite"></p>
    <div class="quiz-answers"></div>`;
  host.appendChild(wrap);
  const $ = (s) => wrap.querySelector(s);
  const bar = $(".mem-bar span");
  const dots = wrap.querySelectorAll(".quiz-dots i");

  function ask() {
    let tries = 0;
    do cur = MAKERS[plan[round]]();
    while ((used.has(cur.v.id) || cur.wrong.length < 3) && ++tries < 60);
    used.add(cur.v.id);
    time = TIME;
    locked = false;
    wrap.classList.remove("is-in");
    void wrap.offsetWidth;
    wrap.classList.add("is-in");
    $(".quiz-media").classList.toggle("is-hidden", Boolean(cur.hide));
    $("img").src = cur.v.reel.poster;
    $(".quiz-q").textContent = cur.q;
    const answers = cur.sorted ? [cur.right, ...cur.wrong].sort() : shuffle([cur.right, ...cur.wrong]);
    $(".quiz-answers").replaceChildren(
      ...answers.map((a, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.innerHTML = `<kbd>${i + 1}</kbd><span></span>`;
        b.lastChild.textContent = a;
        b.dataset.a = a;
        return b;
      })
    );
    dots[round].className = "is-now";
  }

  function answer(b) {
    if (locked || paused) return;
    locked = true;
    const ok = b?.dataset.a === cur.right;
    wrap.querySelectorAll(".quiz-answers button").forEach((x) => {
      x.disabled = true;
      if (x.dataset.a === cur.right) x.classList.add("is-right");
      else if (x === b) x.classList.add("is-wrong");
    });
    $(".quiz-media").classList.remove("is-hidden");
    dots[round].className = ok ? "is-right" : "is-wrong";
    videos.push(cur.v);
    const note = cur.note ? ` · ${cur.note}` : "";
    if (ok) {
      right++;
      combo++;
      const pts = 50 + Math.round((time / TIME) * 50) + Math.min(5, combo - 1) * 10;
      api.add(pts);
      api.sfx("ding");
      $(".quiz-q").textContent = `נכון! +${pts}${note}`;
    } else {
      combo = 0;
      api.sfx("thud");
      $(".quiz-q").textContent = `${b ? "לא בדיוק" : "נגמר הזמן"}. התשובה: ${cur.right}${note}`;
    }
    wait = ok ? 1.5 : 2.4;
  }
  $(".quiz-answers").addEventListener("click", (e) => answer(e.target.closest("button")));

  function advance(dt) {
    if (wait > 0) {
      wait -= dt;
      if (wait > 0) return;
      round++;
      if (round < ROUNDS) ask();
      else api.over({ text: `${right} תשובות נכונות מתוך ${ROUNDS}`, videos });
      return;
    }
    if (locked) return;
    time -= dt;
    bar.style.transform = `scaleX(${Math.max(0, time / TIME)})`;
    bar.classList.toggle("is-low", time < 4);
    if (time <= 0) answer(null);
  }
  const tick = setInterval(() => {
    const now = performance.now();
    const dt = Math.min(0.5, (now - last) / 1000);
    last = now;
    if (!paused) advance(dt);
  }, 80);

  ask();
  return {
    pause: () => (paused = true),
    resume: () => (paused = false),
    key(e, down) {
      const i = "1234".indexOf(e.key);
      if (i < 0 || e.key.length !== 1) return false;
      const b = wrap.querySelectorAll(".quiz-answers button")[i];
      if (down && !e.repeat && b) answer(b);
      return true;
    },
    cleanup: () => clearInterval(tick),
    state: () => ({ round, cur, locked }),
    advance,
    answer
  };
}
