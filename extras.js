/**
 * Extras:
 *  1. "חם מהגריל" — the newest videos (last 14 days): hover teasers, arrows, "show all new".
 *  1b. "צפיתם לאחרונה" — videos opened in this browser (localStorage), most recent first.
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

const FRESH_DAYS = 14;
const canHover = matchMedia("(hover: hover) and (pointer: fine)").matches;
const fullDate = new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "long" });

function freshTile(v, i, { badge = true } = {}) {
  return `
      <li class="fresh-tile${i < 3 && badge ? " is-hot" : ""}" style="--i:${i}">
        <button type="button" class="fresh-btn" data-id="${esc(v.id)}" aria-label="${esc(v.name)}, ${daysAgo(v.reel.uploadDate)}">
          <span class="fresh-media">
            <img src="${esc(v.reel.poster)}" alt="" loading="lazy" decoding="async" />
            ${v.reel.teaser && canHover && !reducedMotion ? `<video muted playsinline preload="none" data-src="${esc(v.reel.teaser)}"></video>` : ""}
            <span class="fresh-steam" aria-hidden="true"><i></i><i></i><i></i></span>
            ${badge ? `<span class="fresh-badge">${i < 3 ? "🔥 חדש" : "חדש"}</span>` : ""}
            <span class="fresh-play" aria-hidden="true">▶</span>
            <span class="fresh-day">${daysAgo(v.reel.uploadDate)}</span>
          </span>
          <span class="fresh-name">${esc(v.name)}</span>
          <span class="fresh-when">${v.city ? esc(v.city) : esc(v.regionLabel || "")}</span>
        </button>
      </li>`;
}

/** Desktop: a tile's teaser plays while the pointer is over it. */
function wireHoverTeasers(host) {
  host.addEventListener("pointerover", (e) => {
    const media = e.target.closest(".fresh-media");
    const video = media?.querySelector("video");
    if (!video || media.contains(e.relatedTarget)) return;
    if (!video.src) video.src = video.dataset.src;
    video.currentTime = 0;
    video.play().then(() => media.classList.add("is-playing")).catch(() => {});
  });
  host.addEventListener("pointerout", (e) => {
    const media = e.target.closest(".fresh-media");
    if (!media || media.contains(e.relatedTarget)) return;
    media.classList.remove("is-playing");
    media.querySelector("video")?.pause();
  });
}

function initFresh() {
  const host = document.getElementById("fresh-row");
  if (!host) return;
  const dated = VIDEOS.filter((v) => v.reel?.uploadDate && v.reel?.poster).sort((a, b) =>
    b.reel.uploadDate.localeCompare(a.reel.uploadDate)
  );
  const recent = dated.filter((v) => Date.now() - new Date(v.reel.uploadDate).getTime() < FRESH_DAYS * 864e5);
  const list = (recent.length >= 4 ? recent : dated.slice(0, 10)).slice(0, 24);
  document.getElementById("fresh-count").textContent = recent.length
    ? `${recent.length} סרטונים חדשים בשבועיים האחרונים`
    : "הסרטונים האחרונים שעלו";
  if (dated[0]) document.getElementById("fresh-updated").textContent = `· הסרטון האחרון עלה ${daysAgo(dated[0].reel.uploadDate)} (${fullDate.format(new Date(dated[0].reel.uploadDate))})`;
  host.innerHTML = list.map((v, i) => freshTile(v, i)).join("");
  host.addEventListener("click", (e) => {
    const b = e.target.closest(".fresh-btn");
    if (b) open(b.dataset.id);
  });
  wireHoverTeasers(host);

  // "Show all new" → the list below, filtered to the last two weeks.
  const all = document.getElementById("fresh-all");
  all.textContent = `🔥 הצג את כל ${recent.length || list.length} החדשים`;
  all.addEventListener("click", () => dispatchEvent(new CustomEvent("burgers:fresh")));

  // Arrows + a thin progress bar. RTL: scrollLeft runs from 0 to negative values.
  const bar = document.getElementById("fresh-progress");
  const arrows = document.querySelectorAll(".fresh-arrow");
  const update = () => {
    const max = host.scrollWidth - host.clientWidth;
    const pos = Math.abs(host.scrollLeft);
    bar.style.transform = `scaleX(${max > 0 ? Math.max(0.08, (pos + host.clientWidth) / host.scrollWidth) : 1})`;
    arrows[0].disabled = pos < 4;
    arrows[1].disabled = pos > max - 4;
  };
  arrows.forEach((b) =>
    b.addEventListener("click", () => {
      const step = host.clientWidth * 0.8 * (b.dataset.dir === "next" ? -1 : 1);
      host.scrollBy({ left: step, behavior: reducedMotion ? "auto" : "smooth" });
    })
  );
  host.addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update, { passive: true });
  update();
}

/* ---------------- 1b. Recently watched (kept in this browser only) ---------------- */

const WATCHED_KEY = "burgers_il_watched_v1";

function initRecent() {
  const section = document.getElementById("recent-watch");
  const host = document.getElementById("recent-row");
  if (!section || !host) return;
  const byId = new Map(VIDEOS.map((v) => [v.id, v]));
  const read = () => {
    try {
      return JSON.parse(localStorage.getItem(WATCHED_KEY) || "[]");
    } catch {
      return [];
    }
  };
  const draw = () => {
    const items = read().map((id) => byId.get(id)).filter((v) => v?.reel?.poster);
    section.hidden = items.length === 0;
    host.innerHTML = items.map((v, i) => freshTile(v, i, { badge: false })).join("");
  };
  addEventListener("burgers:watched", (e) => {
    const ids = [e.detail, ...read().filter((id) => id !== e.detail)].slice(0, 12);
    try {
      localStorage.setItem(WATCHED_KEY, JSON.stringify(ids));
    } catch {
      /* private mode */
    }
    draw();
  });
  host.addEventListener("click", (e) => {
    const b = e.target.closest(".fresh-btn");
    if (b) open(b.dataset.id);
  });
  document.getElementById("recent-clear").addEventListener("click", () => {
    localStorage.removeItem(WATCHED_KEY);
    draw();
  });
  wireHoverTeasers(host);
  draw();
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

/* Footer: when the daily Instagram scan last ran (data/scan.json, written by scripts/auto-update-local.sh). */
async function initScanStatus() {
  const el = document.getElementById("scan-status");
  if (!el) return;
  try {
    const res = await fetch("data/scan.json", { cache: "no-store" });
    if (!res.ok) return;
    const scan = await res.json();
    const at = new Date(scan.at);
    if (Number.isNaN(at.getTime())) return;
    const hours = Math.max(0, Math.round((Date.now() - at.getTime()) / 36e5));
    const ago = hours < 1 ? "לפני פחות משעה" : hours < 24 ? `לפני ${hours === 1 ? "שעה" : `${hours} שעות`}`
      : `לפני ${Math.round(hours / 24) === 1 ? "יום" : `${Math.round(hours / 24)} ימים`}`;
    const found = scan.new === 1 ? "נוסף סרטון חדש" : scan.new > 1 ? `נוספו ${scan.new} סרטונים חדשים` : "אין סרטונים חדשים";
    el.textContent = `🔄 האתר סורק את האינסטגרם כל יום אוטומטית · סריקה אחרונה ${ago} · ${found}`;
    el.title = at.toLocaleString("he-IL");
    el.hidden = false;
  } catch {
    /* no status yet — keep the line hidden */
  }
}

initFresh();
initRecent();
initBattle();
initScanStatus();
