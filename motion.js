/**
 * Small motion touches (all off with prefers-reduced-motion, and pointer ones only with a mouse):
 *  - the hero's ember glow follows the pointer
 *  - magnetic hero buttons lean toward the cursor
 *  - the sticky filter bar gains a shadow once the page scrolls under it
 */
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

/* Hero spotlight */
const hero = document.querySelector(".hero");
if (hero && finePointer && !reducedMotion) {
  let raf = 0;
  hero.addEventListener("pointermove", (e) => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const r = hero.getBoundingClientRect();
      hero.style.setProperty("--hx", `${e.clientX - r.left}px`);
      hero.style.setProperty("--hy", `${e.clientY - r.top}px`);
      hero.classList.add("has-pointer");
    });
  });
  hero.addEventListener("pointerleave", () => hero.classList.remove("has-pointer"));
}

/* Magnetic buttons */
if (finePointer && !reducedMotion) {
  document.querySelectorAll(".hero-cta-group > button, .hero-cta-group > a, .fresh-all, .view-toggle").forEach((el) => {
    el.classList.add("magnetic");
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) / r.width;
      const y = (e.clientY - r.top - r.height / 2) / r.height;
      el.style.translate = `${(x * 8).toFixed(1)}px ${(y * 6).toFixed(1)}px`;
    });
    el.addEventListener("pointerleave", () => {
      el.style.translate = "";
    });
  });
}

/* Filter bar: a shadow only while content scrolls beneath it */
const bar = document.querySelector(".controls-bar");
if (bar) {
  const sentinel = document.createElement("div");
  sentinel.setAttribute("aria-hidden", "true");
  sentinel.style.cssText = "height:1px;margin-bottom:-1px";
  bar.before(sentinel);
  new IntersectionObserver(([e]) => bar.classList.toggle("is-stuck", !e.isIntersecting)).observe(sentinel);
}

/* Click ripple on buttons and chips: an ember ring spreading from the exact tap point. */
if (!reducedMotion) {
  const RIPPLE = ".region-tab, .cat-filter-chip, .tool-chip, .xbtn, .xmap-tool, .xcity, .fresh-all, .fresh-arrow, .btn-reel, .btn-visited, .btn-locate, .btn-copy-link, .view-toggle, .hero-cta-group > button, .kpal-trigger";
  document.addEventListener("pointerdown", (e) => {
    const el = e.target.closest(RIPPLE);
    if (!el) return;
    el.classList.add("has-ripple");
    const r = el.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2.2;
    const dot = document.createElement("span");
    dot.className = "ripple";
    dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    el.appendChild(dot);
    dot.addEventListener("animationend", () => dot.remove());
  });
}

/* Android app hooks (the app's user agent ends with "BurgersILApp"):
 * window.__appBack() closes the top-most overlay and says whether it did, for the hardware back button. */
const OVERLAYS = [
  [".notify[open]", (el) => el],
    [".finder[open]", (el) => el],
  [".wrapped:not([hidden])", (el) => el],
  [".arcade:not([hidden])", (el) => el],
  [".reels:not([hidden])", (el) => el],
  [".kpal:not([hidden])", (el) => el.querySelector(".kpal-input")],
  ["#random-modal:not([hidden])", (el) => el],
  ["#chat-panel:not([hidden])", (el) => el]
];
window.__appBack = () => {
  for (const [sel, target] of OVERLAYS) {
    const el = document.querySelector(sel);
    if (!el) continue;
    target(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    return true;
  }
  return false;
};
if (/BurgersILApp/.test(navigator.userAgent)) document.documentElement.classList.add("in-app");
