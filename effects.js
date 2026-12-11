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


/* Ketchup & mustard splash on the main call-to-action buttons. */
function initSplash() {
  if (reducedMotion) return;
  const SELECTOR = ".btn-reel, .btn-random, .btn-follow, .bb-find, .chat-send, .teaser-end-cta, .btn-flights, .random-option, .btn-ask-bot";
  document.addEventListener(
    "pointerdown",
    (e) => {
      const btn = e.target.closest(SELECTOR);
      if (!btn) return;
      const burst = document.createElement("div");
      burst.className = "splash";
      burst.style.left = `${e.clientX}px`;
      burst.style.top = `${e.clientY}px`;
      for (let i = 0; i < 9; i += 1) {
        const drop = document.createElement("span");
        const angle = (i / 9) * Math.PI * 2 + Math.random() * 0.5;
        const dist = 22 + Math.random() * 26;
        drop.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
        drop.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
        drop.style.background = i % 2 ? "#dc2626" : "#facc15";
        burst.appendChild(drop);
      }
      document.body.appendChild(burst);
      setTimeout(() => burst.remove(), 650);
    },
    { passive: true }
  );
}

/* Easter egg: type "burger" / "המבורגר" anywhere (or click the logo 5 times) → it rains burgers. */
function initBurgerRain() {
  const rain = () => {
    if (reducedMotion || document.querySelector(".burger-rain")) return;
    const layer = document.createElement("div");
    layer.className = "burger-rain";
    layer.setAttribute("aria-hidden", "true");
    const items = ["🍔", "🍔", "🍔", "🍟", "🧀", "🥓", "🍔"];
    for (let i = 0; i < 42; i += 1) {
      const b = document.createElement("span");
      b.textContent = items[i % items.length];
      b.style.left = `${Math.random() * 100}%`;
      b.style.fontSize = `${18 + Math.random() * 26}px`;
      b.style.animationDelay = `${Math.random() * 1.6}s`;
      b.style.animationDuration = `${2.2 + Math.random() * 1.6}s`;
      layer.appendChild(b);
    }
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 4600);
  };
  let typed = "";
  document.addEventListener("keydown", (e) => {
    if (e.target.closest?.("input, textarea, [contenteditable]") || e.key?.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-8);
    if (typed.endsWith("burger") || typed.endsWith("המבורגר")) rain();
  });
  let clicks = 0;
  let timer = null;
  document.querySelector(".brand-badge-wrap")?.addEventListener("click", () => {
    clicks += 1;
    clearTimeout(timer);
    timer = setTimeout(() => (clicks = 0), 1500);
    if (clicks >= 5) {
      clicks = 0;
      rain();
    }
  });
}

initScrollProgress();
initFloaters();
initFavBurst();
initIngredientConfetti();
initSplash();
initBurgerRain();
