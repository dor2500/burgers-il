/**
 * Extras:
 *  1. "חם מהגריל" — the newest videos (last 14 days), with a sizzling NEW badge and steam.
 *  2. "קרב המבורגרים" — a higher/lower game: which of two videos got more views? Keep a streak,
 *     best score is remembered in localStorage.
 */
import { VIDEOS } from "./data/videos.js";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const sfx = (name) => window.__burgerSfx?.(name);
const nf = new Intl.NumberFormat("he-IL");
const open = (id) => dispatchEvent(new CustomEvent("burgers:open", { detail: id }));

function daysAgo(date) {
  const d = Math.floor((Date.now() - new Date(date).getTime()) / 864e5);
  return d <= 0 ? "היום" : d === 1 ? "אתמול" : d === 2 ? "לפני יומיים" : `לפני ${d} ימים`;
}

/* ---------------- 1. Fresh off the grill ---------------- */

function initFresh() {
  const host = document.getElementById("fresh-row");
  if (!host) return;
  const dated = VIDEOS.filter((v) => v.reel?.uploadDate && v.reel?.poster);
  const recent = dated.filter((v) => Date.now() - new Date(v.reel.uploadDate).getTime() < 14 * 864e5);
  const list = (recent.length >= 4 ? recent : dated.slice(0, 8)).slice(0, 14);
  document.getElementById("fresh-count").textContent = recent.length
    ? `${recent.length} סרטונים חדשים בשבועיים האחרונים`
    : "הסרטונים האחרונים שעלו";
  host.innerHTML = list
    .map(
      (v, i) => `
      <li class="fresh-tile" style="--i:${i}">
        <button type="button" class="fresh-btn" data-id="${esc(v.id)}" aria-label="${esc(v.name)}, ${daysAgo(v.reel.uploadDate)}">
          <span class="fresh-media">
            <img src="${esc(v.reel.poster)}" alt="" loading="lazy" decoding="async" />
            <span class="fresh-steam" aria-hidden="true"><i></i><i></i><i></i></span>
            <span class="fresh-badge">${i < 3 ? "🔥 חדש" : "חדש"}</span>
          </span>
          <span class="fresh-name">${esc(v.name)}</span>
          <span class="fresh-when">${daysAgo(v.reel.uploadDate)}${v.city ? ` · ${esc(v.city)}` : ""}</span>
        </button>
      </li>`
    )
    .join("");
  host.addEventListener("click", (e) => {
    const b = e.target.closest(".fresh-btn");
    if (b) open(b.dataset.id);
  });
}

/* ---------------- 2. Burger battle (higher / lower by views) ---------------- */

const BEST_KEY = "burgers_il_battle_best";

function initBattle() {
  const root = document.getElementById("battle");
  if (!root) return;
  const pool = VIDEOS.filter((v) => v.named !== false && v.reel?.poster && Number.isFinite(v.reel?.views) && v.reel.views > 0);
  if (pool.length < 10) {
    root.hidden = true;
    return;
  }
  const arena = root.querySelector(".battle-arena");
  const streakEl = root.querySelector(".battle-streak");
  const bestEl = root.querySelector(".battle-best");
  const msg = root.querySelector(".battle-msg");
  const nextBtn = root.querySelector(".battle-next");
  let best = Number(localStorage.getItem(BEST_KEY) || 0);
  let streak = 0;
  let pair = [];
  let locked = false;

  const paintScore = () => {
    streakEl.textContent = String(streak);
    bestEl.textContent = String(best);
  };

  function pickPair() {
    // Two different places whose views differ by at least 15%, so every round has a fair answer.
    for (let tries = 0; tries < 200; tries++) {
      const a = pool[Math.floor(Math.random() * pool.length)];
      const b = pool[Math.floor(Math.random() * pool.length)];
      if (a === b || a.name === b.name) continue;
      const hi = Math.max(a.reel.views, b.reel.views);
      const lo = Math.min(a.reel.views, b.reel.views);
      if (hi / lo >= 1.15) return [a, b];
    }
    return [pool[0], pool[1]];
  }

  function round() {
    locked = false;
    pair = pickPair();
    msg.textContent = "מי קיבל יותר צפיות? לחצו על ההמבורגר המנצח 👇";
    msg.className = "battle-msg";
    nextBtn.hidden = true;
    arena.innerHTML = pair
      .map(
        (v, i) => `
        <button type="button" class="battle-card" data-i="${i}">
          <span class="battle-media"><img src="${esc(v.reel.poster)}" alt="" /></span>
          <strong class="battle-name">${esc(v.name)}</strong>
          <small class="battle-city">${esc(v.city || v.regionLabel || "")}</small>
          <span class="battle-views" aria-live="polite">? צפיות</span>
        </button>
        ${i === 0 ? '<span class="battle-vs" aria-hidden="true">VS</span>' : ""}`
      )
      .join("");
  }

  function countUp(el, to) {
    if (reducedMotion) {
      el.textContent = `${nf.format(to)} צפיות`;
      return;
    }
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 900);
      el.textContent = `${nf.format(Math.round(to * (1 - (1 - k) ** 3)))} צפיות`;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  arena.addEventListener("click", (e) => {
    const card = e.target.closest(".battle-card");
    if (!card || locked) return;
    locked = true;
    const i = Number(card.dataset.i);
    const winner = pair[0].reel.views >= pair[1].reel.views ? 0 : 1;
    arena.querySelectorAll(".battle-card").forEach((c, j) => {
      countUp(c.querySelector(".battle-views"), pair[j].reel.views);
      c.classList.add(j === winner ? "is-winner" : "is-loser");
      c.disabled = true;
    });
    if (i === winner) {
      streak++;
      if (streak > best) {
        best = streak;
        try {
          localStorage.setItem(BEST_KEY, String(best));
        } catch {
          // private mode
        }
      }
      msg.textContent = streak >= 5 ? `🔥 ${streak} ברצף! אתם בורגריסטים אמיתיים` : "✅ צדקתם! ממשיכים…";
      msg.className = "battle-msg is-good";
      sfx("ding");
      if (!reducedMotion) burst(card);
      setTimeout(round, 1900);
    } else {
      msg.textContent = `❌ לא הפעם! הרצף נגמר ב-${streak}. ${pair[winner].name} ניצח.`;
      msg.className = "battle-msg is-bad";
      sfx("sizzle");
      streak = 0;
      nextBtn.hidden = false;
      arena.insertAdjacentHTML(
        "beforeend",
        `<button type="button" class="battle-watch" data-open="${esc(pair[winner].id)}">▶ לצפות בטיזר של המנצח</button>`
      );
    }
    paintScore();
  });

  arena.addEventListener("click", (e) => {
    const w = e.target.closest("[data-open]");
    if (w) open(w.dataset.open);
  });
  nextBtn.addEventListener("click", round);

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

  paintScore();
  round();
}

initFresh();
initBattle();
