/**
 * מצב רילס: full-screen vertical feed of teasers (swipe / scroll / arrow keys), Instagram-style.
 * Plays the most visible teaser, shows the place, and links to the full reel on Instagram.
 * Opens with the current grid filter (or everything) — listens for "burgers:reels" with a list of ids.
 */
import { VIDEOS } from "./data/videos.js";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const BY_ID = new Map(VIDEOS.map((v) => [v.id, v]));
const BATCH = 8;
let soundOn = false;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const compact = new Intl.NumberFormat("he-IL", { notation: "compact", maximumFractionDigits: 1 });

const root = document.createElement("div");
root.className = "reels";
root.hidden = true;
root.setAttribute("role", "dialog");
root.setAttribute("aria-modal", "true");
root.setAttribute("aria-label", "מצב רילס — טיזרים ברצף");
root.innerHTML = `
  <div class="reels-top">
    <button type="button" class="reels-close" aria-label="סגירת מצב רילס">✕</button>
    <span class="reels-title">🍔 מצב רילס</span>
    <button type="button" class="reels-sound" aria-pressed="false" aria-label="הפעלת סאונד">🔇</button>
  </div>
  <div class="reels-feed"></div>
  <p class="reels-hint" aria-hidden="true">גללו למעלה לסרטון הבא ↑</p>`;
document.body.appendChild(root);

const feed = root.querySelector(".reels-feed");
const soundBtn = root.querySelector(".reels-sound");
let list = [];
let rendered = 0;
let lastFocus = null;

function slideHtml(v) {
  const r = v.reel || {};
  const meta = [
    v.city || v.regionLabel,
    r.views ? `▶ ${compact.format(r.views)}` : r.likes ? `❤️ ${compact.format(r.likes)}` : "",
    r.series?.kind === "day" ? `יום ${r.series.n}/${r.series.of}` : ""
  ].filter(Boolean);
  return `
    <section class="reel-slide" data-id="${esc(v.id)}">
      <video class="reel-video" data-src="${esc(r.teaser)}" poster="${esc(r.poster || "")}" playsinline muted preload="none" loop></video>
      <div class="reel-shade" aria-hidden="true"></div>
      <div class="reel-info">
        <h3 class="reel-name">${esc(v.name)}</h3>
        <p class="reel-meta">📍 ${meta.map(esc).join(" · ")}</p>
        <div class="reel-actions">
          <a class="reel-cta" href="${esc(v.reelUrl)}" target="_blank" rel="noopener noreferrer">לשאר הסרטון באינסטגרם ←</a>
          <button type="button" class="reel-open" data-open="${esc(v.id)}">פרטים</button>
        </div>
      </div>
    </section>`;
}

function renderMore() {
  const next = list.slice(rendered, rendered + BATCH);
  feed.insertAdjacentHTML("beforeend", next.map(slideHtml).join(""));
  rendered += next.length;
}

/** The slide filling the screen is the one that plays (one slide = one screen height). */
let activeIndex = -1;
function activate(index) {
  const slides = feed.children;
  if (index === activeIndex || !slides[index]) return;
  slides[activeIndex]?.classList.remove("is-active");
  slides[activeIndex]?.querySelector("video")?.pause();
  activeIndex = index;
  const slide = slides[index];
  slide.classList.add("is-active");
  const video = slide.querySelector("video");
  if (!video.src) video.src = video.dataset.src;
  video.muted = !soundOn;
  if (!reducedMotion) video.play().catch(() => {});
  // Warm up the next teaser, and keep the feed topped up.
  const nextVideo = slides[index + 1]?.querySelector("video");
  if (nextVideo && !nextVideo.src) {
    nextVideo.preload = "auto";
    nextVideo.src = nextVideo.dataset.src;
  }
  if (index >= rendered - 3) renderMore();
}

let scrollTimer = null;
feed.addEventListener(
  "scroll",
  () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => activate(Math.round(feed.scrollTop / feed.clientHeight)), 80);
  },
  { passive: true }
);

function open(ids, startId) {
  list = (ids?.length ? ids : VIDEOS.map((v) => v.id)).map((id) => BY_ID.get(id)).filter((v) => v?.reel?.teaser);
  if (startId) {
    const i = list.findIndex((v) => v.id === startId);
    if (i > 0) list = [...list.slice(i), ...list.slice(0, i)];
  }
  feed.innerHTML = "";
  rendered = 0;
  activeIndex = -1;
  renderMore();
  lastFocus = document.activeElement;
  root.hidden = false;
  document.body.style.overflow = "hidden";
  feed.scrollTop = 0;
  activate(0);
  root.querySelector(".reels-close").focus();
  dispatchEvent(new CustomEvent("burgers:pause-all"));
}

function close() {
  feed.querySelectorAll("video").forEach((v) => v.pause());
  root.hidden = true;
  document.body.style.overflow = "";
  lastFocus?.focus?.();
}

soundBtn.addEventListener("click", () => {
  soundOn = !soundOn;
  soundBtn.textContent = soundOn ? "🔊" : "🔇";
  soundBtn.setAttribute("aria-pressed", String(soundOn));
  soundBtn.setAttribute("aria-label", soundOn ? "השתקה" : "הפעלת סאונד");
  const active = feed.querySelector(".reel-slide.is-active video");
  if (active) active.muted = !soundOn;
});

root.querySelector(".reels-close").addEventListener("click", close);
feed.addEventListener("click", (e) => {
  const more = e.target.closest(".reel-open");
  if (more) {
    close();
    dispatchEvent(new CustomEvent("burgers:open", { detail: more.dataset.open }));
    return;
  }
  // Tap on the video toggles play/pause.
  const slide = e.target.closest(".reel-slide");
  if (slide && !e.target.closest("a, button")) {
    const v = slide.querySelector("video");
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  }
});
root.addEventListener("keydown", (e) => {
  if (e.key === "Escape") close();
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    feed.scrollBy({ top: (e.key === "ArrowDown" ? 1 : -1) * feed.clientHeight, behavior: reducedMotion ? "auto" : "smooth" });
  }
});

addEventListener("burgers:reels", (e) => open(e.detail?.ids, e.detail?.start));
