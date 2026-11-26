import { BURGER_IMAGES, REGIONS, RESTAURANTS } from "./data/restaurants.js";

const FAVORITES_KEY = "burgers_il_favorites_v1";

const CATEGORY_META = {
  "סמאש בורגר": { icon: "🔥", cls: "cat-tag--smash" },
  "בורגר קלאסי": { icon: "🍔", cls: "" },
  "רשת": { icon: "🏪", cls: "cat-tag--chain" },
  "קריספי צ׳יקן": { icon: "🍗", cls: "cat-tag--chicken" },
  "פודטראק": { icon: "🚚", cls: "cat-tag--truck" },
  "דיינר": { icon: "🇺🇸", cls: "cat-tag--diner" },
  "מדריך עיר": { icon: "🗺️", cls: "" },
  "חו״ל": { icon: "✈️", cls: "" }
};

const FALLBACK_BURGER_SVG =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" fill="none">
      <rect width="640" height="400" fill="#181411"/>
      <circle cx="320" cy="200" r="140" fill="#F59E0B" fill-opacity="0.08"/>
      <path d="M210 175C210 125 259 92 320 92C381 92 430 125 430 175H210Z" fill="#F59E0B"/>
      <circle cx="270" cy="135" r="5" fill="#FEF3C7"/>
      <circle cx="320" cy="122" r="5" fill="#FEF3C7"/>
      <circle cx="370" cy="136" r="5" fill="#FEF3C7"/>
      <circle cx="295" cy="152" r="4.5" fill="#FEF3C7"/>
      <circle cx="345" cy="152" r="4.5" fill="#FEF3C7"/>
      <path d="M202 195C218 182 236 206 252 195C268 182 286 206 302 195C318 182 336 206 352 195C368 182 386 206 402 195C418 182 430 198 438 195" stroke="#22C55E" stroke-width="14" stroke-linecap="round"/>
      <rect x="202" y="210" width="236" height="36" rx="18" fill="#78350F" stroke="#EA580C" stroke-width="4"/>
      <path d="M250 210L285 242L320 210" fill="#FBBF24"/>
      <path d="M335 210L370 240L400 210" fill="#FBBF24"/>
      <path d="M216 254H424" stroke="#DC2626" stroke-width="10" stroke-linecap="round"/>
      <path d="M216 268H424V286C424 301.464 411.464 314 396 314H244C228.536 314 216 301.464 216 286V268Z" fill="#D97706"/>
    </svg>
  `);

const INSTAGRAM_ICON = `
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" stroke="currentColor" stroke-width="2" />
    <circle cx="12" cy="12" r="4.2" stroke="currentColor" stroke-width="2" />
    <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" />
  </svg>
`;

const COPY_ICON = `
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="9" y="9" width="11" height="11" rx="2.5" stroke="currentColor" stroke-width="2" />
    <path d="M5 15H4.5C3.11929 15 2 13.8807 2 12.5V4.5C2 3.11929 3.11929 2 4.5 2H12.5C13.8807 2 15 3.11929 15 4.5V5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
  </svg>
`;

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveFavorites(favSet) {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favSet]));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

const state = {
  region: "all",
  category: "all",
  subCategory: "all",
  query: "",
  onlyFavorites: false,
  sortAlpha: false,
  favorites: loadFavorites()
};

const els = {
  totalCount: document.getElementById("total-count"),
  filteredCount: document.getElementById("filtered-count"),
  favoritesCount: document.getElementById("favorites-count"),
  favoritesFilterBtn: document.getElementById("favorites-filter-btn"),
  sortToggleBtn: document.getElementById("sort-toggle-btn"),
  sortLabel: document.getElementById("sort-label"),
  searchInput: document.getElementById("search-input"),
  clearSearchBtn: document.getElementById("clear-search-btn"),
  regionTabs: document.getElementById("region-tabs"),
  categoryChips: document.getElementById("category-chips"),
  subfilterBar: document.getElementById("subfilter-bar"),
  subfilterPills: document.getElementById("subfilter-pills"),
  grid: document.getElementById("restaurants-grid"),
  randomBtn: document.getElementById("random-picker-btn"),
  shareSiteBtn: document.getElementById("share-site-btn"),
  modal: document.getElementById("random-modal"),
  modalBody: document.getElementById("modal-body"),
  modalCloseBtn: document.getElementById("modal-close-btn"),
  rerollBtn: document.getElementById("reroll-btn"),
  confettiLayer: document.getElementById("confetti-layer"),
  backToTopBtn: document.getElementById("back-to-top-btn"),
  toast: document.getElementById("toast"),
  emberCanvas: document.getElementById("ember-canvas")
};

let toastTimer = null;
let rouletteTimer = null;

function showToast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2400);
}

async function copyText(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch {
    showToast("לא ניתן להעתיק אוטומטית בדפדפן זה");
  }
}

function getRegionCount(regionId) {
  if (regionId === "all") return RESTAURANTS.length;
  return RESTAURANTS.filter((item) => item.regionId === regionId).length;
}

function getFilteredRestaurants() {
  const normalizedQuery = state.query.trim().toLowerCase();

  const filtered = RESTAURANTS.filter((item) => {
    if (state.onlyFavorites && !state.favorites.has(item.id)) {
      return false;
    }

    if (state.region !== "all" && item.regionId !== state.region) {
      return false;
    }

    if (state.category !== "all" && !(item.categories || []).includes(state.category)) {
      return false;
    }

    if (
      state.region === "usa-canada" &&
      state.subCategory !== "all" &&
      item.subCategory !== state.subCategory
    ) {
      return false;
    }

    if (normalizedQuery) {
      const cats = (item.categories || []).join(" ");
      const haystack = `${item.name} ${item.city} ${item.regionLabel} ${item.subCategory || ""} ${cats}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    }

    return true;
  });

  if (state.sortAlpha) {
    return [...filtered].sort((a, b) => a.name.localeCompare(b.name, "he"));
  }

  return filtered;
}

function getImageForIndex(index) {
  return BURGER_IMAGES[index % BURGER_IMAGES.length];
}

function toggleFavorite(id) {
  if (state.favorites.has(id)) {
    state.favorites.delete(id);
    showToast("הוסר מהמועדפים");
  } else {
    state.favorites.add(id);
    showToast("נוסף למועדפים ♥");
  }
  saveFavorites(state.favorites);
  render();
}

function renderCategoryBadges(categories = []) {
  return categories
    .map((cat) => {
      const meta = CATEGORY_META[cat] || { icon: "🍔", cls: "" };
      return `<span class="cat-tag ${meta.cls}"><span aria-hidden="true">${meta.icon}</span><span>${escapeHtml(cat)}</span></span>`;
    })
    .join("");
}

function createCardElement(restaurant, imageIndex, staggerIndex = 0) {
  const card = document.createElement("article");
  card.className = "restaurant-card";
  card.style.setProperty("--stagger", String(Math.min(staggerIndex, 12)));
  const isFav = state.favorites.has(restaurant.id);

  const subBadgeHtml = restaurant.subCategory
    ? `<span class="badge-sub ${
        restaurant.subCategory === "הרשתות הגדולות" ? "badge-sub--chain" : "badge-sub--indie"
      }">${escapeHtml(restaurant.subCategory)}</span>`
    : "";

  card.innerHTML = `
    <div class="card-media">
      <img
        class="card-img"
        src="${getImageForIndex(imageIndex)}"
        alt="${escapeHtml(restaurant.name)} — ${escapeHtml(restaurant.city)}"
        loading="lazy"
      />
      <div class="card-media-overlay" aria-hidden="true"></div>
      <div class="card-badges">
        <div class="card-badges-right">
          <span class="badge-region">${escapeHtml(restaurant.regionLabel)}</span>
          ${subBadgeHtml}
        </div>
        <button
          type="button"
          class="btn-fav${isFav ? " is-saved" : ""}"
          aria-label="${isFav ? "הסר מהמועדפים" : "שמור למועדפים"}"
          aria-pressed="${isFav}"
          title="${isFav ? "הסר מהמועדפים" : "שמור למועדפים"}"
        >
          ♥
        </button>
      </div>
    </div>
    <div class="card-body">
      <h2 class="card-title">${escapeHtml(restaurant.name)}</h2>
      <div class="card-location">
        <span aria-hidden="true">📍</span>
        <span>${escapeHtml(restaurant.city)}</span>
      </div>
      <div class="card-categories">
        ${renderCategoryBadges(restaurant.categories)}
      </div>
      <div class="card-actions">
        <a
          class="btn-reel"
          href="${escapeHtml(restaurant.reelUrl)}"
          target="_blank"
          rel="noopener noreferrer"
        >
          ${INSTAGRAM_ICON}
          <span>צפו בסקירה באינסטגרם</span>
        </a>
        <button
          type="button"
          class="btn-copy-link"
          aria-label="העתק קישור לריל"
          title="העתק קישור לריל"
        >
          ${COPY_ICON}
        </button>
      </div>
    </div>
  `;

  // Pointer-tracking spotlight
  card.addEventListener("pointermove", (e) => {
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    card.style.setProperty("--my", `${e.clientY - rect.top}px`);
  });

  const img = card.querySelector(".card-img");
  img.addEventListener("error", () => {
    if (img.src !== FALLBACK_BURGER_SVG) {
      img.src = FALLBACK_BURGER_SVG;
    }
  });

  card.querySelector(".btn-fav").addEventListener("click", () => {
    toggleFavorite(restaurant.id);
  });

  card.querySelector(".btn-copy-link").addEventListener("click", () => {
    copyText(restaurant.reelUrl, "קישור הסקירה הועתק!");
  });

  return card;
}

function renderRegionTabs() {
  els.regionTabs.innerHTML = "";

  REGIONS.forEach((region) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `region-tab${state.region === region.id ? " is-active" : ""}`;
    btn.dataset.region = region.id;

    const count = getRegionCount(region.id);
    btn.innerHTML = `
      <span>${escapeHtml(region.label)}</span>
      <span class="tab-count">${count}</span>
    `;

    btn.addEventListener("click", () => {
      state.region = region.id;
      if (region.id !== "usa-canada") {
        state.subCategory = "all";
        updateSubfilterPills();
      }
      renderRegionTabs();
      render();
    });

    els.regionTabs.appendChild(btn);
  });
}

function renderCategoryChips() {
  const allCategories = ["all", ...Object.keys(CATEGORY_META)];
  els.categoryChips.innerHTML = "";

  allCategories.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `cat-filter-chip${state.category === cat ? " is-active" : ""}`;
    if (cat === "all") {
      btn.innerHTML = `<span>✨ כל הסגנונות</span>`;
    } else {
      const meta = CATEGORY_META[cat];
      btn.innerHTML = `<span aria-hidden="true">${meta.icon}</span><span>${escapeHtml(cat)}</span>`;
    }

    btn.addEventListener("click", () => {
      state.category = cat;
      renderCategoryChips();
      render();
    });

    els.categoryChips.appendChild(btn);
  });
}

function updateSubfilterPills() {
  const pills = els.subfilterPills.querySelectorAll(".subfilter-pill");
  pills.forEach((pill) => {
    pill.classList.toggle("is-active", pill.dataset.sub === state.subCategory);
  });
}

function renderEmptyState() {
  const isEmptyRegion =
    state.region === "jerusalem" && !state.query.trim() && !state.onlyFavorites && state.category === "all";
  const wrapper = document.createElement("div");
  wrapper.className = "empty-state";

  if (state.onlyFavorites && state.favorites.size === 0) {
    wrapper.innerHTML = `
      <div class="empty-state-icon" aria-hidden="true">♥</div>
      <h2 class="empty-state-title">עדיין לא שמרתם מסעדות במועדפים</h2>
      <p class="empty-state-text">
        לחצו על כפתור הלב ♥ בכל כרטיס מסעדה כדי לבנות את רשימת ההמבורגרים האישית שלכם.
      </p>
      <button type="button" class="btn-reset" id="empty-show-all-btn">חזרה לכל המסעדות</button>
    `;
    wrapper.querySelector("#empty-show-all-btn").addEventListener("click", () => {
      state.onlyFavorites = false;
      els.favoritesFilterBtn.classList.remove("is-active");
      els.favoritesFilterBtn.setAttribute("aria-pressed", "false");
      render();
    });
  } else if (isEmptyRegion) {
    wrapper.innerHTML = `
      <div class="empty-state-icon" aria-hidden="true">🍔</div>
      <h2 class="empty-state-title">בקרוב יעלו המלצות לאזור זה 🍔</h2>
      <p class="empty-state-text">
        אנחנו עדיין טועמים, בוחנים ומדרגים המבורגרים בירושלים והסביבה. בקרוב יתווספו לכאן המקומות המאושרים!
      </p>
      <button type="button" class="btn-reset" id="empty-show-all-btn">הצג את כל האזורים</button>
    `;
    wrapper.querySelector("#empty-show-all-btn").addEventListener("click", () => {
      state.region = "all";
      renderRegionTabs();
      render();
    });
  } else {
    wrapper.innerHTML = `
      <div class="empty-state-icon" aria-hidden="true">🔍</div>
      <h2 class="empty-state-title">לא נמצאו מסעדות תואמות</h2>
      <p class="empty-state-text">
        נסו לחפש שם מסעדה, עיר או קטגוריה אחרת, או לאפס את הסינון הנוכחי.
      </p>
      <button type="button" class="btn-reset" id="empty-reset-btn">אפס חיפוש וסינון</button>
    `;
    wrapper.querySelector("#empty-reset-btn").addEventListener("click", () => {
      state.query = "";
      state.region = "all";
      state.category = "all";
      state.subCategory = "all";
      state.onlyFavorites = false;
      els.searchInput.value = "";
      els.clearSearchBtn.hidden = true;
      els.favoritesFilterBtn.classList.remove("is-active");
      els.favoritesFilterBtn.setAttribute("aria-pressed", "false");
      updateSubfilterPills();
      renderRegionTabs();
      renderCategoryChips();
      render();
    });
  }

  els.grid.appendChild(wrapper);
}

function render() {
  const filtered = getFilteredRestaurants();

  els.totalCount.textContent = String(RESTAURANTS.length);
  els.filteredCount.textContent = String(filtered.length);
  els.favoritesCount.textContent = String(state.favorites.size);
  els.subfilterBar.hidden = state.region !== "usa-canada";

  els.grid.innerHTML = "";

  if (filtered.length === 0) {
    renderEmptyState();
    return;
  }

  const fragment = document.createDocumentFragment();
  filtered.forEach((restaurant, idx) => {
    const originalIndex = RESTAURANTS.indexOf(restaurant);
    fragment.appendChild(createCardElement(restaurant, originalIndex, idx));
  });
  els.grid.appendChild(fragment);
}

function launchConfetti() {
  if (!els.confettiLayer) return;
  els.confettiLayer.innerHTML = "";
  const colors = ["#F59E0B", "#EA580C", "#DC2626", "#FBBF24", "#22C55E"];

  for (let i = 0; i < 28; i += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.25}s`;
    els.confettiLayer.appendChild(piece);
  }
}

function pickRandomRestaurant() {
  const filtered = getFilteredRestaurants();
  const pool = filtered.length > 0 ? filtered : RESTAURANTS;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  const originalIndex = RESTAURANTS.indexOf(chosen);

  clearInterval(rouletteTimer);
  els.confettiLayer.innerHTML = "";
  els.modal.hidden = false;
  document.body.style.overflow = "hidden";

  let ticks = 0;
  const maxTicks = 7;
  els.modalBody.innerHTML = `
    <div class="roulette-box">
      <div class="roulette-emoji" aria-hidden="true">🍔</div>
      <div class="roulette-name" id="roulette-name">${escapeHtml(pool[0].name)}</div>
    </div>
  `;

  rouletteTimer = setInterval(() => {
    ticks += 1;
    const preview = pool[Math.floor(Math.random() * pool.length)];
    const nameEl = document.getElementById("roulette-name");
    if (nameEl) {
      nameEl.textContent = preview.name;
    }

    if (ticks >= maxTicks) {
      clearInterval(rouletteTimer);
      els.modalBody.innerHTML = "";

      if (filtered.length === 0) {
        const note = document.createElement("p");
        note.className = "modal-note";
        note.textContent = "האזור המסונן ריק כרגע — הוגרלה מסעדה מכלל המאגר:";
        els.modalBody.appendChild(note);
      }

      els.modalBody.appendChild(createCardElement(chosen, originalIndex, 0));
      launchConfetti();
    }
  }, 65);
}

function closeModal() {
  clearInterval(rouletteTimer);
  els.confettiLayer.innerHTML = "";
  els.modal.hidden = true;
  document.body.style.overflow = "";
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function initEmberParticles() {
  const canvas = els.emberCanvas;
  if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let width = 0;
  let height = 0;
  const sparks = [];
  const sparkCount = 28;

  function resize() {
    width = canvas.width = canvas.offsetWidth;
    height = canvas.height = canvas.offsetHeight;
  }

  function createSpark(randomY = false) {
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + Math.random() * 20,
      r: 1 + Math.random() * 2.2,
      vy: 0.35 + Math.random() * 0.75,
      vx: (Math.random() - 0.5) * 0.4,
      alpha: 0.25 + Math.random() * 0.55,
      hue: Math.random() > 0.35 ? "245, 158, 11" : "234, 88, 12"
    };
  }

  resize();
  for (let i = 0; i < sparkCount; i += 1) {
    sparks.push(createSpark(true));
  }

  window.addEventListener("resize", resize, { passive: true });

  function tick() {
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < sparks.length; i += 1) {
      const s = sparks[i];
      s.y -= s.vy;
      s.x += s.vx;
      s.alpha -= 0.0018;

      if (s.y < -10 || s.alpha <= 0) {
        sparks[i] = createSpark(false);
        continue;
      }

      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${s.hue}, ${s.alpha})`;
      ctx.fill();
    }
    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

function initEvents() {
  els.searchInput.addEventListener("input", (event) => {
    state.query = event.target.value;
    els.clearSearchBtn.hidden = state.query.length === 0;
    render();
  });

  els.clearSearchBtn.addEventListener("click", () => {
    state.query = "";
    els.searchInput.value = "";
    els.clearSearchBtn.hidden = true;
    els.searchInput.focus();
    render();
  });

  els.favoritesFilterBtn.addEventListener("click", () => {
    state.onlyFavorites = !state.onlyFavorites;
    els.favoritesFilterBtn.classList.toggle("is-active", state.onlyFavorites);
    els.favoritesFilterBtn.setAttribute("aria-pressed", String(state.onlyFavorites));
    render();
  });

  els.sortToggleBtn.addEventListener("click", () => {
    state.sortAlpha = !state.sortAlpha;
    els.sortToggleBtn.classList.toggle("is-sorted", state.sortAlpha);
    els.sortToggleBtn.setAttribute("aria-pressed", String(state.sortAlpha));
    els.sortLabel.textContent = state.sortAlpha ? "מיון: א-ת" : "מיון: מקורי";
    render();
  });

  els.subfilterPills.addEventListener("click", (event) => {
    const pill = event.target.closest(".subfilter-pill");
    if (!pill) return;
    state.subCategory = pill.dataset.sub;
    updateSubfilterPills();
    render();
  });

  els.shareSiteBtn.addEventListener("click", async () => {
    const siteUrl = "https://dor2500.github.io/burgers-il/";
    if (navigator.share) {
      try {
        await navigator.share({
          title: "BURGERS.IL — מדריך ההמבורגרים המאושרים",
          text: "רשימת ההמבורגרים שעברו סקירה ואישור מאת BURGERS.IL 🍔",
          url: siteUrl
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    copyText(siteUrl, "הקישור לאתר הועתק!");
  });

  els.randomBtn.addEventListener("click", pickRandomRestaurant);
  els.rerollBtn.addEventListener("click", pickRandomRestaurant);
  els.modalCloseBtn.addEventListener("click", closeModal);

  els.modal.addEventListener("click", (event) => {
    if (event.target === els.modal) {
      closeModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !els.modal.hidden) {
      closeModal();
    }
  });

  window.addEventListener(
    "scroll",
    () => {
      els.backToTopBtn.hidden = window.scrollY < 420;
    },
    { passive: true }
  );

  els.backToTopBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

renderRegionTabs();
renderCategoryChips();
initEvents();
initEmberParticles();
render();
