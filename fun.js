/**
 * Extra flavour: live "did you know" ticker, animated counters, 3D card tilt, scroll reveals,
 * a sesame-seed cursor trail, opt-in sound effects (generated with WebAudio — no audio files),
 * and the burger conveyor in the footer. Everything respects prefers-reduced-motion.
 */
import { VIDEOS } from "./data/videos.js";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canHover = matchMedia("(hover: hover) and (pointer: fine)").matches;
const fmt = new Intl.NumberFormat("he-IL");
const compact = new Intl.NumberFormat("he-IL", { notation: "compact", maximumFractionDigits: 1 });

/* ---------------- 1. "הידעת?" ticker, computed from the catalog ---------------- */

function cityOf(v) {
  return String(v.city || "")
    .replace(/^סניף\s+/, "")
    .replace(/ת״א/g, "תל אביב")
    .replace(/\s*\(.*\)$/, "")
    .trim();
}

function tickerFacts() {
  const named = VIDEOS.filter((v) => v.named !== false);
  const views = VIDEOS.reduce((s, v) => s + (v.reel?.views || 0), 0);
  const likes = VIDEOS.reduce((s, v) => s + (v.reel?.likes || 0), 0);
  const seconds = VIDEOS.reduce((s, v) => s + (v.reel?.fullDuration || 0), 0);
  const cities = {};
  named.forEach((v) => {
    const c = cityOf(v);
    if (c && !/ארה״ב|קנדה|חו״ל/.test(c)) cities[c] = (cities[c] || 0) + 1;
  });
  const [topCity, topCount] = Object.entries(cities).sort((a, b) => b[1] - a[1])[0] || ["", 0];
  const abroad = VIDEOS.filter((v) => v.regionId === "international" || v.regionId === "usa-canada").length;
  const smash = VIDEOS.filter((v) => v.reel?.tags?.includes("smash")).length;
  const kosher = VIDEOS.filter((v) => v.reel?.tags?.includes("kosher")).length;
  const first = [...VIDEOS].filter((v) => v.reel?.uploadDate).sort((a, b) => a.reel.uploadDate.localeCompare(b.reel.uploadDate))[0];
  const top = [...VIDEOS].sort((a, b) => (b.reel?.views || 0) - (a.reel?.views || 0))[0];
  const years = first ? new Date().getFullYear() - Number(first.reel.uploadDate.slice(0, 4)) : 0;
  return [
    `🍔 ${fmt.format(VIDEOS.length)} סרטונים באתר`,
    `👀 ${compact.format(views)} צפיות בסך הכול`,
    `❤️ ${compact.format(likes)} לייקים`,
    `⏱️ ${Math.round(seconds / 3600)} שעות של המבורגרים`,
    topCity && `📍 העיר הכי מסוקרת: ${topCity} (${topCount} סרטונים)`,
    `✈️ ${abroad} סרטונים מחו״ל`,
    `🔥 ${smash} סמאשים · ✡️ ${kosher} כשרים`,
    top && `🏆 הכי נצפה: ${top.name} (${compact.format(top.reel.views)})`,
    years > 0 && `🎂 ${years} שנים של ביקורות, מאז ${first.reel.uploadDate.slice(0, 4)}`,
    `🧪 מתוך הסרטונים נבנו ${fmt.format(VIDEOS.filter((v) => v.reel?.teaser).length)} טיזרים שנחתכים בסוף משפט`
  ].filter(Boolean);
}

function initTicker() {
  const host = document.getElementById("ticker");
  if (!host) return;
  const items = tickerFacts()
    .map((t) => `<span class="ticker-item">${t}</span>`)
    .join('<span class="ticker-dot" aria-hidden="true">🍔</span>');
  // Two copies side by side make the loop seamless.
  host.innerHTML = `<div class="ticker-track"><div class="ticker-group">${items}</div><div class="ticker-group" aria-hidden="true">${items}</div></div>`;
}

/* ---------------- 2. Animated counters ---------------- */

function countUp(el, to, ms = 1200) {
  if (reducedMotion || !Number.isFinite(to)) return;
  const start = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - start) / ms);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = fmt.format(Math.round(to * eased));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function initCounters() {
  // Let app.js fill the numbers first, then animate them from zero once.
  setTimeout(() => {
    document.querySelectorAll(".hero .stat-value").forEach((el) => {
      const n = Number(el.textContent.replace(/[^\d]/g, ""));
      if (n > 0) countUp(el, n);
    });
  }, 250);
}

/* ---------------- 3. 3D tilt on cards (desktop) ---------------- */

function initTilt() {
  if (reducedMotion || !canHover) return;
  const grid = document.getElementById("restaurants-grid");
  if (!grid) return;
  let current = null;
  grid.addEventListener("pointermove", (e) => {
    const card = e.target.closest(".restaurant-card");
    if (card !== current) {
      current?.style.removeProperty("--rx");
      current?.style.removeProperty("--ry");
      current = card;
    }
    if (!card) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    card.style.setProperty("--rx", `${(-y * 7).toFixed(2)}deg`);
    card.style.setProperty("--ry", `${(x * 9).toFixed(2)}deg`);
  });
  grid.addEventListener("pointerleave", () => {
    current?.style.removeProperty("--rx");
    current?.style.removeProperty("--ry");
    current = null;
  });
}

/* ---------------- 4. Scroll reveals (only for things below the fold at load) ---------------- */

function initReveal() {
  if (reducedMotion || !("IntersectionObserver" in window)) return;
  const targets = [...document.querySelectorAll(".builder, .bb-panel, .bb-stage, .popular-head, .battle-head, .battle-arena, .about-head, .feature, .about-note, .site-footer")].filter(
    (el) => el.getBoundingClientRect().top > innerHeight
  );
  targets.forEach((el, i) => {
    el.classList.add("reveal");
    el.style.setProperty("--reveal-delay", `${(i % 6) * 60}ms`);
  });
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("is-visible");
          io.unobserve(e.target);
        }
      });
    },
    { rootMargin: "0px 0px -8% 0px" }
  );
  targets.forEach((el) => io.observe(el));
  // Safety net: never leave anything hidden (e.g. when jumping straight to an anchor).
  addEventListener("hashchange", () => targets.forEach((el) => el.classList.add("is-visible")));
  setTimeout(() => targets.forEach((el) => el.getBoundingClientRect().top < innerHeight && el.classList.add("is-visible")), 1500);
}

/* ---------------- 5. Sesame-seed trail in the hero ---------------- */

function initSesameTrail() {
  if (reducedMotion || !canHover) return;
  const hero = document.querySelector(".hero");
  if (!hero) return;
  let last = 0;
  hero.addEventListener("pointermove", (e) => {
    const now = performance.now();
    if (now - last < 45) return;
    last = now;
    const seed = document.createElement("span");
    seed.className = "sesame";
    seed.style.left = `${e.clientX}px`;
    seed.style.top = `${e.clientY}px`;
    seed.style.setProperty("--rot", `${Math.random() * 180}deg`);
    seed.style.setProperty("--drift", `${(Math.random() - 0.5) * 30}px`);
    document.body.appendChild(seed);
    setTimeout(() => seed.remove(), 900);
  });
}

/* ---------------- 6. Opt-in sound effects (WebAudio, no files) ---------------- */

const SOUND_KEY = "burgers_il_sfx";
let audio = null;
let soundOn = false;
try {
  soundOn = localStorage.getItem(SOUND_KEY) === "1";
} catch {
  soundOn = false;
}

function ctx() {
  if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === "suspended") audio.resume();
  return audio;
}

const SFX = {
  /** Frying-pan sizzle: filtered noise with a quick decay. */
  sizzle() {
    const a = ctx();
    const len = Math.floor(a.sampleRate * 0.45);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (Math.random() > 0.97 ? 1 : 0.35);
    const src = a.createBufferSource();
    src.buffer = buf;
    const band = a.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 4200;
    band.Q.value = 0.7;
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.35, a.currentTime + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.45);
    src.connect(band).connect(g).connect(a.destination);
    src.start();
  },
  /** Kitchen bell "ding". */
  ding() {
    const a = ctx();
    [1320, 1980].forEach((f, i) => {
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, a.currentTime);
      g.gain.exponentialRampToValueAtTime(i ? 0.08 : 0.22, a.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.9);
      o.connect(g).connect(a.destination);
      o.start();
      o.stop(a.currentTime + 0.95);
    });
  },
  /** Low thump for a mistake. */
  thud() {
    const a = ctx();
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(170, a.currentTime);
    o.frequency.exponentialRampToValueAtTime(45, a.currentTime + 0.25);
    g.gain.setValueAtTime(0.4, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.3);
    o.connect(g).connect(a.destination);
    o.start();
    o.stop(a.currentTime + 0.32);
  },
  /** Short click: turning a card, tapping too early. */
  tick() {
    const a = ctx();
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = "square";
    o.frequency.value = 420;
    g.gain.setValueAtTime(0.07, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.05);
    o.connect(g).connect(a.destination);
    o.start();
    o.stop(a.currentTime + 0.06);
  },
  /** Soft "pop". */
  pop() {
    const a = ctx();
    const o = a.createOscillator();
    const g = a.createGain();
    o.frequency.setValueAtTime(700, a.currentTime);
    o.frequency.exponentialRampToValueAtTime(180, a.currentTime + 0.09);
    g.gain.setValueAtTime(0.25, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.12);
    o.connect(g).connect(a.destination);
    o.start();
    o.stop(a.currentTime + 0.13);
  }
};

export function sfx(name) {
  if (!soundOn || reducedMotion) return;
  try {
    SFX[name]?.();
  } catch {
    // audio unavailable — stay silent
  }
}
window.__burgerSfx = sfx;

function initSoundToggle() {
  const btn = document.getElementById("sfx-toggle");
  if (!btn) return;
  const paint = () => {
    btn.textContent = soundOn ? "🔊 אפקטים קוליים: פועל" : "🔈 אפקטים קוליים";
    btn.setAttribute("aria-pressed", String(soundOn));
  };
  paint();
  btn.addEventListener("click", () => {
    soundOn = !soundOn;
    try {
      localStorage.setItem(SOUND_KEY, soundOn ? "1" : "0");
    } catch {
      // private mode
    }
    paint();
    sfx("ding");
  });

  // Hooks across the site.
  document.addEventListener("click", (e) => {
    if (e.target.closest(".bb-chip")) sfx("sizzle");
    else if (e.target.closest(".btn-fav")) sfx("pop");
    else if (e.target.closest(".random-option, #reroll-btn")) sfx("sizzle");
  });
  addEventListener("burgers:picked", () => sfx("ding"));
  addEventListener("burgers:order-up", () => sfx("ding"));
}

/* ---------------- 7. Footer: burger conveyor over the grill ---------------- */

function initConveyor() {
  const belt = document.getElementById("conveyor");
  if (!belt) return;
  const items = ["🍔", "🍟", "🥤", "🍔", "🧀", "🥓", "🍔", "🌭", "🍔", "🍦"];
  const row = items.map((e) => `<span>${e}</span>`).join("");
  belt.innerHTML = `<div class="conveyor-track"><div class="conveyor-group">${row}${row}</div><div class="conveyor-group" aria-hidden="true">${row}${row}</div></div>`;
}

initTicker();
initCounters();
initTilt();
initReveal();
initSesameTrail();
initSoundToggle();
initConveyor();
