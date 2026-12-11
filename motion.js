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
