/**
 * Decorative burger-themed effects. Purely cosmetic: every effect is skipped under
 * prefers-reduced-motion, and nothing here is needed for the site to work.
 */
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/* Scroll progress: a ketchup→mustard bar with a burger riding its tip. */
function initScrollProgress() {
  const bar = document.getElementById("scroll-progress");
  if (!bar) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty("--p", String(max > 0 ? Math.min(1, scrollY / max) : 0));
  };
  addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true }
  );
  update();
}

/* Floating ingredients in the hero, drifting slowly with a little mouse parallax. */
function initFloaters() {
  const host = document.getElementById("hero-floaters");
  if (!host || reducedMotion) return;
  const items = ["🍔", "🍟", "🧀", "🥓", "🍅", "🥬", "🧅", "🥒", "🌶️", "🍔"];
  host.innerHTML = items
    .map((emoji, i) => {
      const x = (i * 97) % 100;
      const y = 10 + ((i * 53) % 75);
      const size = 18 + ((i * 7) % 4) * 8;
      const depth = 0.4 + ((i * 3) % 5) / 6;
      return `<span class="floater" style="--x:${x}%;--y:${y}%;--s:${size}px;--depth:${depth};--delay:${-i * 1.7}s">${emoji}</span>`;
    })
    .join("");
  if (!canHover) return;
  const hero = host.parentElement;
  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    host.style.setProperty("--mx", String((e.clientX - r.left) / r.width - 0.5));
    host.style.setProperty("--my", String((e.clientY - r.top) / r.height - 0.5));
  });
}

/* Sesame-seed burst + "bite" when a card is added to favourites. */
function initFavBurst() {
  if (reducedMotion) return;
  document.addEventListener(
    "click",
    (e) => {
      const btn = e.target.closest(".btn-fav");
      if (!btn || btn.classList.contains("is-saved")) return; // only on add
      const r = btn.getBoundingClientRect();
      const burst = document.createElement("div");
      burst.className = "seed-burst";
      burst.style.left = `${r.left + r.width / 2}px`;
      burst.style.top = `${r.top + r.height / 2}px`;
      for (let i = 0; i < 10; i += 1) {
        const seed = document.createElement("span");
        const angle = (i / 10) * Math.PI * 2;
        seed.style.setProperty("--dx", `${Math.cos(angle) * 34}px`);
        seed.style.setProperty("--dy", `${Math.sin(angle) * 34}px`);
        seed.style.setProperty("--rot", `${angle}rad`);
        burst.appendChild(seed);
      }
      document.body.appendChild(burst);
      setTimeout(() => burst.remove(), 700);
    },
    true
  );
}

/* Ingredient confetti in the random-picker modal instead of plain squares. */
function initIngredientConfetti() {
  const layer = document.getElementById("confetti-layer");
  if (!layer) return;
  const emoji = ["🍔", "🍟", "🧀", "🥓", "🍅", "🥬", "🔥"];
  new MutationObserver(() => {
    layer.querySelectorAll(".confetti-piece:not([data-emoji])").forEach((piece, i) => {
      piece.dataset.emoji = "1";
      piece.textContent = emoji[i % emoji.length];
    });
  }).observe(layer, { childList: true });
}

initScrollProgress();
initFloaters();
initFavBurst();
initIngredientConfetti();
