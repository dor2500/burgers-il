/**
 * "קרב המבורגרים": two videos, one question. Three modes (views, likes, which is newer), three lives,
 * and pairs that get closer as the streak grows. The best streak of each mode is kept in localStorage.
 */
import { VIDEOS } from "./data/videos.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const nf = new Intl.NumberFormat("he-IL");
const monthYear = new Intl.DateTimeFormat("he-IL", { month: "long", year: "numeric" });
const sfx = (name) => window.__burgerSfx?.(name);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

const DAY = 864e5;
const MODES = {
  views: {
    ask: "מי קיבל יותר צפיות?", hidden: "? צפיות", key: "burgers_il_battle_best",
    value: (v) => v.reel.views, show: (n) => `${nf.format(Math.round(n))} צפיות`
  },
  likes: {
    ask: "מי קיבל יותר לייקים?", hidden: "? לייקים", key: "burgers_il_battle_best_likes",
    value: (v) => v.reel.likes, show: (n) => `${nf.format(Math.round(n))} לייקים`
  },
  date: {
    ask: "איזה סרטון עלה מאוחר יותר?", hidden: "מתי?", key: "burgers_il_battle_best_date",
    value: (v) => (v.reel.uploadDate ? new Date(v.reel.uploadDate).getTime() : 0), show: (n) => monthYear.format(new Date(n)), text: true
  }
};
const LIVES = 3;

const root = document.getElementById("battle");
if (root) init();

function init() {
  const pool = VIDEOS.filter((v) => v.named !== false && v.reel?.poster);
  const $ = (s) => root.querySelector(s);
  const arena = $(".battle-arena");
  const msg = $(".battle-msg");
  const nextBtn = $(".battle-next");
  const shareBtn = $(".battle-share");
  let mode = "views";
  let streak = 0;
  let lives = LIVES;
  let best = 0;
  let pair = [];
  let locked = true;
  let timer = 0;
  let recent = [];

  const readBest = () => {
    try {
      return Number(localStorage.getItem(MODES[mode].key)) || 0;
    } catch {
      return 0;
    }
  };
  const paint = () => {
    $(".battle-streak").textContent = String(streak);
    $(".battle-best").textContent = String(best);
    $(".battle-lives").textContent = "❤️".repeat(lives) + "🖤".repeat(LIVES - lives);
    $(".battle-lives").setAttribute("aria-label", `נשארו ${lives} חיים`);
  };

  /** How far apart a pair must be: easy at first, close calls later on. */
  function fair(a, b) {
    const [x, y] = [MODES[mode].value(a), MODES[mode].value(b)];
    if (mode === "date") {
      const gap = Math.abs(x - y) / DAY;
      return gap >= Math.max(45, 400 - streak * 45);
    }
    const ratio = Math.max(x, y) / Math.min(x, y);
    const easy = Math.max(1.12, 3 - streak * 0.25);
    return ratio >= easy && (streak < 6 || ratio < 4);
  }
  function pickPair() {
    const list = pool.filter((v) => MODES[mode].value(v) > 0);
    const free = list.filter((v) => !recent.includes(v.id));
    const any = () => free[Math.floor(Math.random() * free.length)];
    let out = [free[0], free[1]];
    for (let tries = 0; tries < 400; tries++) {
      const [a, b] = [any(), any()];
      if (a.name !== b.name && fair(a, b)) {
        out = [a, b];
        break;
      }
    }
    recent = [...recent, ...out.map((v) => v.id)].slice(-60);
    return out;
  }

  function round() {
    clearTimeout(timer);
    locked = false;
    pair = pickPair();
    msg.textContent = MODES[mode].ask;
    msg.className = "battle-msg";
    nextBtn.hidden = true;
    shareBtn.hidden = true;
    arena.innerHTML = pair
      .map(
        (v, i) => `
        <button type="button" class="battle-card" data-i="${i}">
          <span class="battle-media"><img src="${esc(v.reel.poster)}" alt="" />${
            v.reel.teaser && !reduced ? `<video muted loop playsinline preload="none" data-src="${esc(v.reel.teaser)}"></video>` : ""
          }</span>
          <strong class="battle-name">${esc(v.name)}</strong>
          <small class="battle-city">${esc(v.city || v.regionLabel || "")}</small>
          <span class="battle-views">${MODES[mode].hidden}</span>
        </button>
        ${i === 0 ? '<span class="battle-vs" aria-hidden="true">VS</span>' : ""}`
      )
      .join("");
  }

  function reveal(el, to) {
    const { show, text } = MODES[mode];
    if (reduced || text) {
      el.textContent = show(to);
      return;
    }
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 900));
      el.textContent = show(to * (1 - (1 - k) ** 3));
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function answer(card) {
    if (locked) return;
    locked = true;
    const values = pair.map(MODES[mode].value);
    const winner = values[0] >= values[1] ? 0 : 1;
    const ok = Number(card.dataset.i) === winner;
    arena.querySelectorAll(".battle-card").forEach((c, j) => {
      reveal(c.querySelector(".battle-views"), values[j]);
      c.classList.add(j === winner ? "is-winner" : "is-loser");
      c.disabled = true;
    });
    if (ok) {
      streak++;
      const record = streak > best;
      if (record) {
        best = streak;
        try {
          localStorage.setItem(MODES[mode].key, String(best));
        } catch {
          /* private mode */
        }
      }
      msg.textContent = streak % 5 === 0 ? `${streak} ברצף! אתם בורגריסטים אמיתיים 🔥` : record && streak > 3 ? `נכון, ושיא חדש: ${streak}` : "נכון! ממשיכים…";
      msg.className = "battle-msg is-good";
      sfx("ding");
      if (!reduced) burst(card);
      timer = setTimeout(round, 1900);
    } else {
      lives--;
      sfx("thud");
      msg.className = "battle-msg is-bad";
      if (lives > 0) {
        msg.textContent = `לא הפעם. ${pair[winner].name} ניצח. נשארו ${lives === 1 ? "לכם חיים אחרונים" : `${lives} חיים`}.`;
        timer = setTimeout(round, 2600);
      } else {
        msg.textContent = `הקרב נגמר. ניצחונות: ${streak}, שיא: ${best}`;
        nextBtn.hidden = false;
        shareBtn.hidden = streak === 0;
        shareBtn.textContent = "לשתף תוצאה";
        arena.insertAdjacentHTML("beforeend", `<button type="button" class="battle-watch" data-open="${esc(pair[winner].id)}">▶ לצפות בטיזר של המנצח</button>`);
      }
    }
    paint();
  }

  function restart() {
    streak = 0;
    lives = LIVES;
    best = readBest();
    paint();
    round();
  }

  arena.addEventListener("click", (e) => {
    const watch = e.target.closest("[data-open]");
    if (watch) return dispatchEvent(new CustomEvent("burgers:open", { detail: watch.dataset.open }));
    const card = e.target.closest(".battle-card");
    if (card) answer(card);
  });
  // With a mouse, a card plays its teaser while the pointer is over it.
  if (!reduced && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    arena.addEventListener("pointerover", (e) => {
      const card = e.target.closest(".battle-card");
      const video = card?.querySelector("video");
      if (!video || card.contains(e.relatedTarget)) return;
      if (!video.src) video.src = video.dataset.src;
      video.play().then(() => video.classList.add("is-on")).catch(() => {});
    });
    arena.addEventListener("pointerout", (e) => {
      const card = e.target.closest(".battle-card");
      if (!card || card.contains(e.relatedTarget)) return;
      const video = card.querySelector("video");
      video?.pause();
      video?.classList.remove("is-on");
    });
  }
  nextBtn.addEventListener("click", restart);
  shareBtn.addEventListener("click", async () => {
    const text = `הגעתי לרצף של ${streak} בקרב ההמבורגרים של BURGERS.IL. תעברו אותי? 🍔`;
    const url = `${location.origin}${location.pathname}#battle`;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: "BURGERS.IL", text, url });
      else {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        shareBtn.textContent = "הועתק ✓";
      }
    } catch {
      /* the user closed the share sheet */
    }
  });
  $(".battle-modes").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.dataset.mode === mode) return;
    mode = b.dataset.mode;
    root.querySelectorAll(".battle-modes button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    restart();
  });

  function burst(card) {
    const r = card.getBoundingClientRect();
    const layer = document.createElement("div");
    layer.className = "battle-burst";
    layer.style.left = `${r.left + r.width / 2}px`;
    layer.style.top = `${r.top + r.height / 3}px`;
    layer.setAttribute("aria-hidden", "true");
    ["🍔", "🍟", "🧀", "🔥", "🥓", "🍔", "⭐", "🍔"].forEach((em, k) => {
      const s = document.createElement("span");
      s.textContent = em;
      const ang = (k / 8) * Math.PI * 2;
      s.style.setProperty("--dx", `${Math.cos(ang) * 90}px`);
      s.style.setProperty("--dy", `${Math.sin(ang) * 70 - 30}px`);
      layer.appendChild(s);
    });
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 1000);
  }

  restart();
}
