import { BURGER_IMAGES, REGIONS, RESTAURANTS } from "./data/restaurants.js";

// Inline SVG fallback data URI so zero cards ever show a broken image icon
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

const state = {
  region: "all",
  subCategory: "all",
  query: ""
};

const els = {
  totalCount: document.getElementById("total-count"),
  filteredCount: document.getElementById("filtered-count"),
  searchInput: document.getElementById("search-input"),
  clearSearchBtn: document.getElementById("clear-search-btn"),
  regionTabs: document.getElementById("region-tabs"),
  subfilterBar: document.getElementById("subfilter-bar"),
  subfilterPills: document.getElementById("subfilter-pills"),
  grid: document.getElementById("restaurants-grid"),
  randomBtn: document.getElementById("random-picker-btn"),
  modal: document.getElementById("random-modal"),
  modalBody: document.getElementById("modal-body"),
  modalCloseBtn: document.getElementById("modal-close-btn"),
  rerollBtn: document.getElementById("reroll-btn")
};

function getRegionCount(regionId) {
  if (regionId === "all") return RESTAURANTS.length;
  return RESTAURANTS.filter((item) => item.regionId === regionId).length;
}

function getFilteredRestaurants() {
  const normalizedQuery = state.query.trim().toLowerCase();

  return RESTAURANTS.filter((item) => {
    if (state.region !== "all" && item.regionId !== state.region) {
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
      const haystack = `${item.name} ${item.city} ${item.regionLabel} ${item.subCategory || ""}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    }

    return true;
  });
}

function getImageForIndex(index) {
  return BURGER_IMAGES[index % BURGER_IMAGES.length];
}

function createCardElement(restaurant, imageIndex) {
  const card = document.createElement("article");
  card.className = "restaurant-card";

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
        <span class="badge-region">${escapeHtml(restaurant.regionLabel)}</span>
        ${subBadgeHtml}
      </div>
    </div>
    <div class="card-body">
      <h2 class="card-title">${escapeHtml(restaurant.name)}</h2>
      <div class="card-location">
        <span aria-hidden="true">📍</span>
        <span>${escapeHtml(restaurant.city)}</span>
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
      </div>
    </div>
  `;

  const img = card.querySelector(".card-img");
  img.addEventListener("error", () => {
    if (img.src !== FALLBACK_BURGER_SVG) {
      img.src = FALLBACK_BURGER_SVG;
    }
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

function updateSubfilterPills() {
  const pills = els.subfilterPills.querySelectorAll(".subfilter-pill");
  pills.forEach((pill) => {
    pill.classList.toggle("is-active", pill.dataset.sub === state.subCategory);
  });
}

function renderEmptyState() {
  const isEmptyRegion = state.region === "jerusalem" && !state.query.trim();
  const wrapper = document.createElement("div");
  wrapper.className = "empty-state";

  if (isEmptyRegion) {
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
        נסו לחפש שם מסעדה או עיר אחרת, או לאפס את הסינון הנוכחי.
      </p>
      <button type="button" class="btn-reset" id="empty-reset-btn">אפס חיפוש וסינון</button>
    `;
    wrapper.querySelector("#empty-reset-btn").addEventListener("click", () => {
      state.query = "";
      state.region = "all";
      state.subCategory = "all";
      els.searchInput.value = "";
      els.clearSearchBtn.hidden = true;
      updateSubfilterPills();
      renderRegionTabs();
      render();
    });
  }

  els.grid.appendChild(wrapper);
}

function render() {
  const filtered = getFilteredRestaurants();

  els.totalCount.textContent = String(RESTAURANTS.length);
  els.filteredCount.textContent = String(filtered.length);
  els.subfilterBar.hidden = state.region !== "usa-canada";

  els.grid.innerHTML = "";

  if (filtered.length === 0) {
    renderEmptyState();
    return;
  }

  const fragment = document.createDocumentFragment();
  filtered.forEach((restaurant) => {
    const originalIndex = RESTAURANTS.indexOf(restaurant);
    fragment.appendChild(createCardElement(restaurant, originalIndex));
  });
  els.grid.appendChild(fragment);
}

function pickRandomRestaurant() {
  const filtered = getFilteredRestaurants();
  const pool = filtered.length > 0 ? filtered : RESTAURANTS;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  const originalIndex = RESTAURANTS.indexOf(chosen);

  els.modalBody.innerHTML = "";

  if (filtered.length === 0) {
    const note = document.createElement("p");
    note.className = "modal-note";
    note.textContent = "האזור המסונן ריק כרגע — הוגרלה מסעדה מכלל המאגר:";
    els.modalBody.appendChild(note);
  }

  els.modalBody.appendChild(createCardElement(chosen, originalIndex));
  els.modal.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeModal() {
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

  els.subfilterPills.addEventListener("click", (event) => {
    const pill = event.target.closest(".subfilter-pill");
    if (!pill) return;
    state.subCategory = pill.dataset.sub;
    updateSubfilterPills();
    render();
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
}

renderRegionTabs();
initEvents();
render();
