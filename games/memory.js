/** "זיכרון בורגר": find the pairs of BURGERS.IL videos before the clock runs out. Each board is bigger. */
import { VIDEOS } from "../data/videos.js";
import { shuffle } from "./kit.js";

const BOARDS = [
  { pairs: 4, time: 30 },
  { pairs: 6, time: 45 },
  { pairs: 8, time: 60 },
  { pairs: 10, time: 80 },
  { pairs: 12, time: 95 }
];
const POOL = VIDEOS.filter((v) => v.named !== false && v.city && v.reel?.poster)
  .sort((a, b) => (b.reel.views || 0) - (a.reel.views || 0))
  .slice(0, 160);

export function start(host, api) {
  let level = 0;
  let time = 0;
  let total = 1;
  let open = [];
  let left = 0;
  let combo = 0;
  let busy = true;
  let clock = false; // runs from the end of the peek until the board is solved
  let paused = false;
  let ended = false;
  let last = performance.now();
  const seen = new Set();
  // Delays run on the game's own clock, so pausing holds them too.
  let queue = [];
  const later = (fn, ms) => queue.push({ fn, left: ms / 1000 });

  const wrap = document.createElement("div");
  wrap.className = "mem";
  wrap.innerHTML = `<div class="mem-bar"><span></span></div><p class="mem-info" aria-live="polite"></p><div class="mem-grid"></div>`;
  host.appendChild(wrap);
  const bar = wrap.querySelector(".mem-bar span");
  const info = wrap.querySelector(".mem-info");
  const grid = wrap.querySelector(".mem-grid");

  /** Full rows only, with the column count that makes the cards largest on this screen. */
  function layout() {
    const n = grid.children.length;
    const { clientWidth: w, clientHeight: h } = grid;
    let best = { size: 0, cols: 4 };
    for (let cols = 2; cols <= 8; cols++) {
      if (n % cols) continue;
      const size = Math.min(150, (w - 8 * (cols - 1)) / cols, ((h - 8 * (n / cols - 1)) / (n / cols)) * 0.75);
      if (size > best.size) best = { size, cols };
    }
    grid.style.setProperty("--cols", best.cols);
    grid.style.setProperty("--card", `${Math.max(40, Math.floor(best.size))}px`);
  }
  const ro = new ResizeObserver(layout);
  ro.observe(grid);

  function deal() {
    const b = BOARDS[Math.min(level, BOARDS.length - 1)];
    if (seen.size > POOL.length - 20) seen.clear();
    const videos = shuffle(POOL.filter((v) => !seen.has(v.id))).slice(0, b.pairs);
    videos.forEach((v) => seen.add(v.id));
    left = b.pairs;
    total = time = Math.max(35, b.time - Math.max(0, level - BOARDS.length + 1) * 8);
    open = [];
    busy = true;
    clock = false;
    bar.style.transform = "";
    bar.classList.remove("is-low");
    info.textContent = `לוח ${level + 1}: הציצו רגע…`;
    grid.replaceChildren(
      ...shuffle([...videos, ...videos]).map((v, i) => {
        const c = document.createElement("button");
        c.type = "button";
        c.className = "mem-card is-open";
        c.style.setProperty("--i", i);
        c.dataset.id = v.id;
        c.setAttribute("aria-label", `קלף ${i + 1}`);
        c.innerHTML = `<span class="mem-inner"><span class="mem-back"></span><span class="mem-front"><img alt="" /><b></b></span></span>`;
        c.querySelector("img").src = v.reel.poster;
        c.querySelector("b").textContent = v.name;
        c.video = v;
        return c;
      })
    );
    layout();
    later(() => {
      grid.querySelectorAll(".mem-card").forEach((c) => c.classList.remove("is-open"));
      info.textContent = `לוח ${level + 1}: מצאו ${b.pairs} זוגות`;
      busy = false;
      clock = true;
    }, 1300 + b.pairs * 110);
  }

  function solved() {
    busy = true;
    clock = false;
    const bonus = Math.round(time);
    api.add(bonus);
    api.sfx("ding");
    info.textContent = `לוח ${level + 1} הושלם! בונוס זמן +${bonus}`;
    level++;
    later(deal, 1500);
  }

  function flip(c) {
    if (!c || busy || paused || ended || c.classList.contains("is-open")) return;
    c.classList.add("is-open");
    c.setAttribute("aria-label", c.video.name);
    api.sfx("tick");
    open.push(c);
    if (open.length < 2) return;
    const [a, b] = open;
    open = [];
    if (a.dataset.id === b.dataset.id) {
      combo++;
      left--;
      const pts = 10 + Math.min(8, combo - 1) * 5;
      api.add(pts);
      api.sfx("pop");
      info.textContent = `${a.video.name} · +${pts}`;
      [a, b].forEach((x) => x.classList.add("is-match"));
      if (!left) solved();
      return;
    }
    combo = 0;
    busy = true;
    later(() => {
      [a, b].forEach((x) => {
        x.classList.remove("is-open");
        x.setAttribute("aria-label", "קלף סגור");
      });
      busy = false;
    }, 750);
  }
  grid.addEventListener("click", (e) => flip(e.target.closest(".mem-card")));

  function advance(dt) {
    const due = [];
    queue = queue.filter((q) => ((q.left -= dt) > 0 ? true : (due.push(q), false)));
    due.forEach((q) => q.fn());
    if (!clock || ended) return;
    time -= dt;
    bar.style.transform = `scaleX(${Math.max(0, time / total)})`;
    bar.classList.toggle("is-low", time < 8);
    if (time > 0) return;
    ended = true;
    queue = [];
    api.sfx("thud");
    info.textContent = "נגמר הזמן!";
    grid.querySelectorAll(".mem-card").forEach((c) => c.classList.add("is-open"));
    later(() => api.over({ text: level === 1 ? "לוח אחד הושלם" : `${level} לוחות הושלמו` }), 1300);
  }
  const tick = setInterval(() => {
    const now = performance.now();
    const dt = Math.min(0.5, (now - last) / 1000);
    last = now;
    if (!paused) advance(dt);
  }, 80);

  deal();
  return {
    pause: () => (paused = true),
    resume: () => (paused = false),
    cleanup() {
      clearInterval(tick);
      ro.disconnect();
    },
    state: () => ({ level, time, left, busy, ended }),
    advance,
    flip
  };
}
