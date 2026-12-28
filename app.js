import { BURGER_IMAGES, REGIONS } from "./data/restaurants.js";
import { EPISODE_TOTAL, TEASER_SECONDS, VIDEOS } from "./data/videos.js";
import { canonicalCity, expandCities } from "./data/places-data.js";
import { normalize } from "./search-core.js";
import { isVisited, placeKey, toggleVisited } from "./visited.js";
import { ratingChip, reviewsPanel } from "./reviews.js";

const FAVORITES_KEY = "burgers_il_favorites_v1";
const INSTAGRAM_PROFILE = "https://www.instagram.com/burgers.il/";

/** Display metadata for every filterable category (curated + caption-derived). */
const SERIES_CATEGORY = "סדרת 30 הימים";

const CATEGORY_META = {
  [SERIES_CATEGORY]: { icon: "🏆", cls: "cat-tag--series" },
  "סמאש בורגר": { icon: "🔥", cls: "cat-tag--smash" },
  "בורגר קלאסי": { icon: "🍔", cls: "" },
  "בורגר קצבים": { icon: "🥩", cls: "cat-tag--butcher" },
  "כשר": { icon: "✡️", cls: "cat-tag--kosher" },
  "טבעוני / צמחוני": { icon: "🌱", cls: "cat-tag--veg" },
  "ללא גלוטן": { icon: "🌾", cls: "" },
  "רשת": { icon: "🏪", cls: "cat-tag--chain" },
  "קריספי צ׳יקן": { icon: "🍗", cls: "cat-tag--chicken" },
  "פודטראק": { icon: "🚚", cls: "cat-tag--truck" },
  "דיינר": { icon: "🥤", cls: "cat-tag--diner" },
  "מדריך עיר": { icon: "🗺️", cls: "" },
  "דירוגים והשוואות": { icon: "📊", cls: "" },
  "לא רק המבורגרים": { icon: "🍩", cls: "cat-tag--other" },
  "חו״ל": { icon: "✈️", cls: "" }
};

/** Caption-derived tags (see scripts/build-teasers.mjs) → site categories. */
const TAG_TO_CATEGORY = {
  smash: "סמאש בורגר",
  kosher: "כשר",
  vegan: "טבעוני / צמחוני",
  vegetarian: "טבעוני / צמחוני",
  glutenfree: "ללא גלוטן",
  butcher: "בורגר קצבים"
};

const SORTS = {
  default: { label: "החדשים ביותר" },
  oldest: { label: "מההתחלה" },
  likes: { label: "הכי אהובים" },
  alpha: { label: "א-ת" }
};

/** Every @burgers.il reel (newest first), with place info and teaser metadata. */
const RESTAURANTS = VIDEOS.map((item, index) => {
  const reel = item.reel || null;
  const categories = new Set(item.categories || []);
  (reel?.tags || []).forEach((tag) => {
    if (TAG_TO_CATEGORY[tag]) categories.add(TAG_TO_CATEGORY[tag]);
  });
  if (reel?.series?.kind === "day" && reel.series.of === 30) categories.add(SERIES_CATEGORY);
  return { ...item, index, reel, categories: [...categories] };
});

const NEWEST_DATE = RESTAURANTS.reduce(
  (max, r) => (r.reel?.uploadDate && r.reel.uploadDate > max ? r.reel.uploadDate : max),
  ""
);

const FALLBACK_BURGER_SVG =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" fill="none">
      <rect width="400" height="500" fill="#181411"/>
      <circle cx="200" cy="230" r="140" fill="#F59E0B" fill-opacity="0.08"/>
      <path d="M90 205C90 155 139 122 200 122C261 122 310 155 310 205H90Z" fill="#F59E0B"/>
      <path d="M82 225C98 212 116 236 132 225C148 212 166 236 182 225C198 212 216 236 232 225C248 212 266 236 282 225C298 212 310 228 318 225" stroke="#22C55E" stroke-width="14" stroke-linecap="round"/>
      <rect x="82" y="240" width="236" height="36" rx="18" fill="#78350F" stroke="#EA580C" stroke-width="4"/>
      <path d="M96 298H304V316C304 331 291 344 276 344H124C109 344 96 331 96 316V298Z" fill="#D97706"/>
    </svg>
  `);

const ICONS = {
  instagram: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor"/></svg>`,
  copy: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5" stroke="currentColor" stroke-width="2"/><path d="M5 15H4.5C3.12 15 2 13.88 2 12.5V4.5C2 3.12 3.12 2 4.5 2H12.5C13.88 2 15 3.12 15 4.5V5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  play: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>`,
  replay: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  muted: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  pin: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21.5s-7-6.6-7-12a7 7 0 0 1 14 0c0 5.4-7 12-7 12Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="9.5" r="2.6" fill="currentColor"/></svg>`,
  check: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  sound: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`
};

const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

function loadFavorites() {
  try {
    const parsed = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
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
  year: "all",
  region: "all",
  category: "all",
  city: "all",
  subCategory: "all",
  query: "",
  onlyFavorites: false,
  fresh: false,
  sort: "default",
  soundOn: false,
  favorites: loadFavorites()
};

const els = {
  totalCount: document.getElementById("total-count"),
  filteredCount: document.getElementById("filtered-count"),
  episodeCount: document.getElementById("episode-count"),
  favoritesCount: document.getElementById("favorites-count"),
  favoritesFilterBtn: document.getElementById("favorites-filter-btn"),
  sortSelect: document.getElementById("sort-select"),
  citySelect: document.getElementById("city-select"),
  searchInput: document.getElementById("search-input"),
  clearSearchBtn: document.getElementById("clear-search-btn"),
  regionTabs: document.getElementById("region-tabs"),
  categoryChips: document.getElementById("category-chips"),
  subfilterBar: document.getElementById("subfilter-bar"),
  subfilterPills: document.getElementById("subfilter-pills"),
  resultsSummary: document.getElementById("results-summary"),
  grid: document.getElementById("restaurants-grid"),
  randomBtn: document.getElementById("random-picker-btn"),
  shareSiteBtn: document.getElementById("share-site-btn"),
  modal: document.getElementById("random-modal"),
  modalBody: document.getElementById("modal-body"),
  modalCloseBtn: document.getElementById("modal-close-btn"),
  modalTitle: document.getElementById("modal-title"),
  modalKicker: document.getElementById("modal-kicker"),
  popularSection: document.getElementById("popular-section"),
  popularTitle: document.getElementById("popular-title"),
  popularRow: document.getElementById("popular-row"),
  yearSelect: document.getElementById("year-select"),
  rerollBtn: document.getElementById("reroll-btn"),
  confettiLayer: document.getElementById("confetti-layer"),
  backToTopBtn: document.getElementById("back-to-top-btn"),
  toast: document.getElementById("toast"),
  emberCanvas: document.getElementById("ember-canvas")
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

let toastTimer = null;
let rouletteTimer = null;
let lastFocused = null;

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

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

/** Canonical reel URL without tracking params. */
function reelHref(item) {
  return item.reelUrl.split("?")[0];
}

const compactNumber = new Intl.NumberFormat("he-IL", { notation: "compact", maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat("he-IL", { month: "short", year: "numeric" });

function formatDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return dateFormat.format(new Date(y, m - 1, d));
}

function formatClock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Uploaded in the last two weeks — the same rule as the "חם מהגריל" strip (extras.js). */
const FRESH_DAYS = 14;
function isFresh(item) {
  return Boolean(item.reel?.uploadDate) && Date.now() - Date.parse(item.reel.uploadDate) < FRESH_DAYS * 864e5;
}

function isNew(item) {
  if (!item.reel?.uploadDate || !NEWEST_DATE) return false;
  const diff = (Date.parse(NEWEST_DATE) - Date.parse(item.reel.uploadDate)) / 86400000;
  return diff <= 45;
}

/** "יום 1 מתוך 30" when the caption names a challenge day, otherwise the chronological episode. */
function episodeBadge(item) {
  const series = item.reel?.series;
  if (series?.kind === "day") {
    return `<span class="ep-badge ep-badge--series">יום <b>${series.n}</b> מתוך ${series.of}</span>`;
  }
  if (series?.kind === "part") {
    return `<span class="ep-badge ep-badge--series">חלק <b>${series.n}</b></span>`;
  }
  if (item.reel?.episode) {
    return `<span class="ep-badge" dir="ltr" title="פרק ${item.reel.episode} מתוך ${EPISODE_TOTAL} בערוץ, לפי תאריך העלאה"><span class="ep-badge-kicker">EP</span><b>${item.reel.episode}</b><span class="ep-badge-of">/${EPISODE_TOTAL}</span></span>`;
  }
  return "";
}

/* ------------------------------------------------------------------ */
/* Filtering                                                           */
/* ------------------------------------------------------------------ */

/** Full caption + speech transcript per reel; loaded lazily after first paint. */
let searchIndex = null;
const indexReady = import("./data/search-index.js")
  .then((m) => {
    searchIndex = m.SEARCH_INDEX;
    RESTAURANTS.forEach((item) => {
      const entry = searchIndex[item.id];
      item.norm.caption = normalize(entry?.caption);
      item.norm.speech = normalize(entry?.speech);
    });
  })
  .catch(() => {
    // Search still works on names/cities if the index is unavailable.
  });

RESTAURANTS.forEach((item) => {
  item.norm = {
    name: normalize(item.name),
    place: normalize(`${item.city} ${item.regionLabel} ${item.subCategory || ""}`),
    meta: normalize(
      `${item.categories.join(" ")} ${item.reel?.hook || ""} ${(item.reel?.handles || []).join(" ")}`
    ),
    caption: "",
    speech: ""
  };
});

function queryWords() {
  return normalize(expandCities(state.query)).split(" ").filter(Boolean);
}

/** Relevance score (0 = no match). Every word must appear somewhere; name hits weigh most. */
function scoreItem(item, words) {
  const n = item.norm;
  let score = 0;
  for (const w of words) {
    let best = 0;
    if (n.name.includes(w)) best = n.name.split(" ").some((t) => t.startsWith(w)) ? 120 : 90;
    else if (n.place.includes(w)) best = 50;
    else if (n.meta.includes(w)) best = 30;
    else if (n.caption.includes(w)) best = 15;
    else if (n.speech.includes(w)) best = 10;
    if (!best) return 0;
    score += best;
  }
  return score;
}

/** Where the query was found inside the video (caption/speech) when it isn't in the card text. */
function contentMatch(item, words) {
  if (!words.length || !searchIndex) return null;
  const n = item.norm;
  const visible = `${n.name} ${n.place} ${n.meta}`;
  if (words.every((w) => visible.includes(w))) return null;
  const entry = searchIndex[item.id];
  const sources = [
    ["speech", entry?.speech, "🎙️ נאמר בסרטון"],
    ["caption", entry?.caption, "📝 מתוך הכיתוב"]
  ];
  for (const [, text, label] of sources) {
    if (!text) continue;
    const tokens = text.split(" ");
    const normTokens = tokens.map(normalize);
    const hit = normTokens.findIndex((t) => words.some((w) => t.includes(w)));
    if (hit === -1) continue;
    const start = Math.max(0, hit - 7);
    const end = Math.min(tokens.length, hit + 9);
    const html = tokens
      .slice(start, end)
      .map((tok, i) => {
        const safe = escapeHtml(tok);
        return words.some((w) => normTokens[start + i].includes(w)) ? `<mark>${safe}</mark>` : safe;
      })
      .join(" ");
    return { label, html: `${start > 0 ? "…" : ""}${html}${end < tokens.length ? "…" : ""}` };
  }
  return null;
}

function matchesFilters(item, { ignoreCategory = false, ignoreCity = false, ignoreRegion = false, ignoreFresh = false } = {}) {
  if (state.onlyFavorites && !state.favorites.has(item.id)) return false;
  if (!ignoreFresh && state.fresh && !isFresh(item)) return false;
  if (!ignoreRegion && state.region !== "all" && item.regionId !== state.region) return false;
  if (!ignoreCategory && state.category !== "all" && !item.categories.includes(state.category)) return false;
  if (!ignoreCity && state.city !== "all" && item.city !== state.city) return false;
  if (state.year !== "all" && !(item.reel?.uploadDate || "").startsWith(state.year)) return false;
  if (
    !ignoreRegion &&
    state.region === "usa-canada" &&
    state.subCategory !== "all" &&
    item.subCategory !== state.subCategory
  ) {
    return false;
  }

  const words = queryWords();
  return words.length === 0 || scoreItem(item, words) > 0;
}

/**
 * Views and likes live on different scales, so never mix them: rank by views only
 * when (almost) every reel has a view count, otherwise rank everything by likes.
 */
const WITH_REELS = RESTAURANTS.filter((r) => r.reel);
const RANK_BY_VIEWS =
  WITH_REELS.length > 0 && WITH_REELS.filter((r) => r.reel.views != null).length / WITH_REELS.length >= 0.9;

SORTS.likes.label = RANK_BY_VIEWS ? "הכי נצפים" : "הכי אהובים";

function popularity(item) {
  return (RANK_BY_VIEWS ? item.reel?.views : item.reel?.likes) ?? 0;
}

function getFilteredRestaurants() {
  const filtered = RESTAURANTS.filter((item) => matchesFilters(item));
  const words = queryWords();
  if (words.length && state.sort === "default") {
    return filtered
      .map((item) => [item, scoreItem(item, words)])
      .sort((a, b) => b[1] - a[1])
      .map(([item]) => item);
  }
  if (state.category === SERIES_CATEGORY && state.sort === "default") {
    return [...filtered].sort((a, b) => (a.reel?.series?.n || 0) - (b.reel?.series?.n || 0));
  }
  switch (state.sort) {
    case "alpha":
      return [...filtered].sort((a, b) => a.name.localeCompare(b.name, "he"));
    case "oldest":
      return [...filtered].reverse();
    case "likes":
      return [...filtered].sort((a, b) => popularity(b) - popularity(a));
    default:
      return filtered;
  }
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

/* ------------------------------------------------------------------ */
/* Teaser video player                                                 */
/* ------------------------------------------------------------------ */

const players = new Set();

/** Attach the real source only when the card nears the viewport. */
const lazyVideoObserver =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const video = entry.target;
            if (!video.src && video.dataset.src) {
              video.src = video.dataset.src;
            }
            lazyVideoObserver.unobserve(video);
          });
        },
        { rootMargin: "300px 0px" }
      )
    : null;

/** On touch devices the most-visible teaser auto-plays (muted), one at a time. */
const autoplayObserver =
  !canHover && !reducedMotion && "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const player = entry.target.__player;
            if (!player) return;
            if (entry.intersectionRatio >= 0.7) player.play({ auto: true });
            else player.pause();
          });
        },
        { threshold: [0, 0.7] }
      )
    : null;

function pauseOthers(except) {
  players.forEach((p) => {
    if (p !== except) p.pause();
  });
}

function createTeaserPlayer(media, item) {
  const video = media.querySelector(".card-video");
  const playBtn = media.querySelector(".teaser-play");
  const muteBtn = media.querySelector(".teaser-mute");
  const progress = media.querySelector(".teaser-progress-fill");
  const endCard = media.querySelector(".teaser-end");
  const replayBtn = media.querySelector(".teaser-replay");
  let raf = 0;

  const player = {
    media,
    play({ auto = false } = {}) {
      if (!video.src && video.dataset.src) video.src = video.dataset.src;
      if (auto && media.classList.contains("is-ended")) return;
      pauseOthers(player);
      media.classList.remove("is-ended");
      endCard.hidden = true;
      video.muted = !state.soundOn;
      const attempt = video.play();
      if (attempt?.catch) {
        attempt.catch(() => {
          // Autoplay with sound blocked → retry muted.
          video.muted = true;
          syncMute();
          video.play().catch(() => {});
        });
      }
    },
    pause() {
      if (!video.paused) video.pause();
    },
    syncMute
  };

  function syncMute() {
    const muted = video.muted;
    muteBtn.innerHTML = muted ? ICONS.muted : ICONS.sound;
    muteBtn.setAttribute("aria-label", muted ? "הפעל סאונד" : "השתק");
    muteBtn.setAttribute("aria-pressed", String(!muted));
  }

  function tick() {
    const d = video.duration || TEASER_SECONDS;
    progress.style.transform = `scaleX(${Math.min(1, video.currentTime / d)})`;
    if (!video.paused) raf = requestAnimationFrame(tick);
  }

  video.addEventListener("play", () => {
    media.classList.add("is-playing");
    playBtn.innerHTML = ICONS.pause;
    playBtn.setAttribute("aria-label", `השהה את הטיזר של ${item.name}`);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  });

  video.addEventListener("pause", () => {
    media.classList.remove("is-playing");
    playBtn.innerHTML = ICONS.play;
    playBtn.setAttribute("aria-label", `נגן את הטיזר של ${item.name}`);
    cancelAnimationFrame(raf);
  });

  video.addEventListener("ended", () => {
    media.classList.add("is-ended");
    progress.style.transform = "scaleX(1)";
    endCard.hidden = false;
  });

  playBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (video.paused) player.play();
    else player.pause();
  });

  replayBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    video.currentTime = 0;
    player.play();
  });

  muteBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    state.soundOn = video.muted;
    players.forEach((p) => {
      const v = p.media.querySelector(".card-video");
      v.muted = !state.soundOn;
      p.syncMute();
    });
    if (video.paused) player.play();
  });

  if (canHover && !reducedMotion) {
    media.addEventListener("mouseenter", () => player.play({ auto: true }));
    media.addEventListener("mouseleave", () => player.pause());
  }

  syncMute();
  media.__player = player;
  players.add(player);
  lazyVideoObserver?.observe(video);
  autoplayObserver?.observe(media);
  return player;
}

function releasePlayers(root) {
  root.querySelectorAll(".card-media").forEach((media) => {
    const player = media.__player;
    if (!player) return;
    player.pause();
    autoplayObserver?.unobserve(media);
    players.delete(player);
  });
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

function renderCategoryBadges(categories = []) {
  return categories
    .map((cat) => {
      const meta = CATEGORY_META[cat] || { icon: "🍔", cls: "" };
      return `<span class="cat-tag ${meta.cls}"><span aria-hidden="true">${meta.icon}</span><span>${escapeHtml(cat)}</span></span>`;
    })
    .join("");
}

function createCardElement(item, staggerIndex = 0) {
  const card = document.createElement("article");
  card.className = `restaurant-card${item.named === false ? " is-unnamed" : ""}`;
  card.style.setProperty("--stagger", String(Math.min(staggerIndex, 12)));
  card.setAttribute("aria-labelledby", `title-${item.id}`);
  card.dataset.id = item.id;
  const isFav = state.favorites.has(item.id);
  const reel = item.reel;
  const href = reelHref(item);
  const poster = reel?.poster || BURGER_IMAGES[item.index % BURGER_IMAGES.length];
  const teaserLen = reel?.teaserDuration || TEASER_SECONDS;
  const remaining = reel?.fullDuration ? Math.max(0, reel.fullDuration - teaserLen) : null;
  const handle = reel?.handles?.[0];
  const match = contentMatch(item, queryWords());

  const subBadgeHtml = item.subCategory
    ? `<span class="badge-sub ${
        item.subCategory === "הרשתות הגדולות" ? "badge-sub--chain" : "badge-sub--indie"
      }">${escapeHtml(item.subCategory)}</span>`
    : "";

  const mediaInner = reel?.teaser
    ? `
      <video
        class="card-video"
        data-src="${escapeHtml(reel.teaser)}"
        poster="${escapeHtml(poster)}"
        preload="metadata"
        muted
        playsinline
        disablepictureinpicture
        aria-label="טיזר פתיחה של ${Math.round(teaserLen)} שניות — ${escapeHtml(item.name)}"
      ></video>
      <button type="button" class="teaser-play" aria-label="נגן את הטיזר של ${escapeHtml(item.name)}">${ICONS.play}</button>
      <button type="button" class="teaser-mute" aria-pressed="false">${ICONS.muted}</button>
      <div class="teaser-progress" aria-hidden="true"><span class="teaser-progress-fill"></span></div>
      <div class="teaser-end" hidden>
        <p class="teaser-end-kicker">זה היה רק הפתיח 👀</p>
        <a class="teaser-end-cta" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">
          ${ICONS.instagram}<span>לשאר הסרטון באינסטגרם ←</span>
        </a>
        <button type="button" class="teaser-replay">${ICONS.replay}<span>שוב מההתחלה</span></button>
      </div>`
    : `<img class="card-img" src="${escapeHtml(poster)}" alt="" loading="lazy" decoding="async" />`;

  card.innerHTML = `
    <div class="card-media${reel?.teaser ? " has-teaser" : ""}">
      ${mediaInner}
      <div class="card-media-overlay" aria-hidden="true"></div>
      <div class="card-badges">
        <div class="card-badges-start">
          ${episodeBadge(item)}
          ${isNew(item) ? `<span class="badge-new">חדש</span>` : ""}
          ${subBadgeHtml}
        </div>
        <button
          type="button"
          class="btn-fav${isFav ? " is-saved" : ""}"
          aria-label="${isFav ? "הסר מהמועדפים" : "שמור למועדפים"}: ${escapeHtml(item.name)}"
          aria-pressed="${isFav}"
        >♥</button>
      </div>
      <div class="card-headline">
        ${reel?.teaser ? `<span class="teaser-chip"><span class="rec-dot" aria-hidden="true"></span>טיזר ${Math.round(teaserLen)} שנ׳</span>` : ""}
        <h3 class="card-title" id="title-${item.id}">${escapeHtml(item.name)}</h3>
        <div class="card-location">
          <span aria-hidden="true">📍</span>
          ${item.city ? `<span>${escapeHtml(item.city)}</span><span class="dot" aria-hidden="true">·</span>` : ""}
          <span>${escapeHtml(item.regionLabel)}</span>
        </div>
      </div>
    </div>
    <div class="card-body">
      ${match ? `<p class="card-match"><span class="card-match-label">${match.label}</span> <span dir="auto">${match.html}</span></p>` : ""}
      ${reel?.hook && !match ? `<p class="card-hook" dir="auto">“${escapeHtml(reel.hook)}”</p>` : ""}
      <div class="card-meta">
        ${reel?.views != null ? `<span title="צפיות באינסטגרם"><span aria-hidden="true">▶</span> ${compactNumber.format(reel.views)}</span>` : ""}
        ${reel?.likes != null ? `<span title="לייקים באינסטגרם"><span aria-hidden="true">❤️</span> ${compactNumber.format(reel.likes)}</span>` : ""}
        ${reel?.uploadDate ? `<span><span aria-hidden="true">🗓️</span> ${formatDate(reel.uploadDate)}</span>` : ""}
        ${handle ? `<a class="card-handle" dir="ltr" href="https://www.instagram.com/${encodeURIComponent(handle)}/" target="_blank" rel="noopener noreferrer">@${escapeHtml(handle)}</a>` : ""}
      </div>
      <div class="card-categories">${renderCategoryBadges(item.categories)}</div>
      ${ratingChip(placeKey(item), item.name.split(" — ")[0])}
      <div class="card-actions">
        <a class="btn-reel" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">
          ${ICONS.instagram}
          <span class="btn-reel-text">
            <span>צפו בשאר הסרטון באינסטגרם</span>
            ${remaining ? `<small>עוד ${formatClock(remaining)} דקות של סקירה ←</small>` : ""}
          </span>
        </a>
        ${placeKey(item) ? `<button type="button" class="btn-visited${isVisited(placeKey(item)) ? " is-on" : ""}" data-place="${escapeHtml(placeKey(item))}" aria-pressed="${isVisited(placeKey(item))}" title="אכלתי שם!">${ICONS.check}</button>` : ""}
        ${item.city && item.named !== false ? `<button type="button" class="btn-locate" aria-label="הצג את ${escapeHtml(item.name)} במפה" title="הצג במפה">${ICONS.pin}</button>` : ""}
        <button type="button" class="btn-copy-link" aria-label="שתפו את ${escapeHtml(item.name)}" title="שתפו קישור למקום">
          ${ICONS.copy}
        </button>
      </div>
    </div>
  `;

  if (canHover && !reducedMotion) {
    card.addEventListener("pointermove", (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
      card.style.setProperty("--my", `${e.clientY - rect.top}px`);
    });
  }

  const img = card.querySelector(".card-img");
  img?.addEventListener("error", () => {
    if (img.src !== FALLBACK_BURGER_SVG) img.src = FALLBACK_BURGER_SVG;
  });

  const media = card.querySelector(".card-media");
  if (reel?.teaser) createTeaserPlayer(media, item);

  card.querySelector(".btn-fav").addEventListener("click", () => toggleFavorite(item.id));
  card.querySelector(".btn-visited")?.addEventListener("click", (event) => {
    const on = toggleVisited(placeKey(item));
    if (on) {
      burst(event.currentTarget, ["🍔", "✅", "🎉", "🍟", "⭐"]);
      window.__burgerSfx?.("pop");
    }
    showToast(on ? `סומן: אכלתם ב״${item.name.split(" — ")[0]}״ 🎉` : "הסימון הוסר");
  });
  card.querySelector(".btn-locate")?.addEventListener("click", () => {
    if (!els.modal.hidden) closeModal();
    showOnMap(item.id);
  });
  // List → map: hovering (or focusing) a card lifts its pin.
  const hover = (on) => dispatchEvent(new CustomEvent("burgers:hover", { detail: { id: item.id, on } }));
  card.addEventListener("pointerenter", () => hover(true));
  card.addEventListener("pointerleave", () => hover(false));
  card.addEventListener("focusin", () => hover(true));
  card.addEventListener("focusout", () => hover(false));
  card.querySelector(".btn-copy-link").addEventListener("click", async () => {
    const placeUrl = `${location.origin}${location.pathname}#${item.id}`;
    if (navigator.share && !canHover) {
      try {
        await navigator.share({ title: `${item.name} — BURGERS.IL`, text: `${item.name} (${item.city}) 🍔`, url: placeUrl });
        return;
      } catch {
        // fall through to copy
      }
    }
    copyText(placeUrl, "הקישור למקום הועתק!");
  });

  return card;
}

/* ------------------------------------------------------------------ */
/* Filter controls                                                     */
/* ------------------------------------------------------------------ */

function renderRegionTabs() {
  els.regionTabs.innerHTML = "";
  REGIONS.forEach((region) => {
    const count = RESTAURANTS.filter(
      (item) => (region.id === "all" || item.regionId === region.id) && matchesFilters(item, { ignoreRegion: true })
    ).length;
    if (region.id !== "all" && count === 0 && state.region !== region.id) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `region-tab${state.region === region.id ? " is-active" : ""}`;
    btn.setAttribute("aria-pressed", String(state.region === region.id));
    btn.innerHTML = `<span>${escapeHtml(region.label)}</span><span class="tab-count">${count}</span>`;
    btn.addEventListener("click", () => {
      state.region = region.id;
      state.city = "all";
      if (region.id !== "usa-canada") {
        state.subCategory = "all";
        updateSubfilterPills();
      }
      render();
    });
    els.regionTabs.appendChild(btn);
  });
}

function renderCategoryChips() {
  els.categoryChips.innerHTML = "";
  const counts = {};
  RESTAURANTS.filter((item) => matchesFilters(item, { ignoreCategory: true })).forEach((item) =>
    item.categories.forEach((cat) => {
      counts[cat] = (counts[cat] || 0) + 1;
    })
  );

  const cats = ["all", ...Object.keys(CATEGORY_META).filter((c) => counts[c] || state.category === c)];
  cats.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    const active = state.category === cat;
    btn.className = `cat-filter-chip${active ? " is-active" : ""}`;
    btn.setAttribute("aria-pressed", String(active));
    btn.innerHTML =
      cat === "all"
        ? `<span>✨ כל הסגנונות</span>`
        : `<span aria-hidden="true">${CATEGORY_META[cat].icon}</span><span>${escapeHtml(cat)}</span><span class="chip-count">${counts[cat] || 0}</span>`;
    btn.addEventListener("click", () => {
      state.category = active && cat !== "all" ? "all" : cat;
      render();
    });
    els.categoryChips.appendChild(btn);
  });
}

function renderCityOptions() {
  const counts = new Map();
  RESTAURANTS.filter((item) => item.city && matchesFilters(item, { ignoreCity: true })).forEach((item) =>
    counts.set(item.city, (counts.get(item.city) || 0) + 1)
  );
  const cities = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "he"));
  if (state.city !== "all" && !counts.has(state.city)) cities.unshift([state.city, 0]);

  els.citySelect.innerHTML =
    `<option value="all">📍 כל הערים (${cities.length})</option>` +
    cities
      .map(
        ([city, n]) =>
          `<option value="${escapeHtml(city)}"${state.city === city ? " selected" : ""}>${escapeHtml(city)} (${n})</option>`
      )
      .join("");
  els.citySelect.value = state.city;
}

function updateSubfilterPills() {
  els.subfilterPills.querySelectorAll(".subfilter-pill").forEach((pill) => {
    const active = pill.dataset.sub === state.subCategory;
    pill.classList.toggle("is-active", active);
    pill.setAttribute("aria-pressed", String(active));
  });
}

function hasActiveFilters() {
  return (
    state.region !== "all" ||
    state.category !== "all" ||
    state.city !== "all" ||
    state.year !== "all" ||
    state.subCategory !== "all" ||
    state.onlyFavorites ||
    Boolean(state.fresh) ||
    state.query.trim() !== ""
  );
}

function resetFilters() {
  Object.assign(state, {
    query: "",
    region: "all",
    category: "all",
    city: "all",
    year: "all",
    subCategory: "all",
    onlyFavorites: false,
    fresh: false
  });
  els.yearSelect.value = "all";
  els.searchInput.value = "";
  els.clearSearchBtn.hidden = true;
  els.favoritesFilterBtn.classList.remove("is-active");
  els.favoritesFilterBtn.setAttribute("aria-pressed", "false");
  updateSubfilterPills();
  render();
}

function renderSummary(count) {
  const parts = [];
  if (state.category !== "all") parts.push(state.category);
  if (state.city !== "all") parts.push(state.city);
  if (state.region !== "all") parts.push(REGIONS.find((r) => r.id === state.region)?.label || "");
  if (state.query.trim()) parts.push(`״${state.query.trim()}״`);
  if (state.onlyFavorites) parts.push("מועדפים");
  if (state.fresh) parts.push("🔥 חדשים מהשבועיים האחרונים");
  if (state.year !== "all") parts.push(state.year);

  els.resultsSummary.innerHTML = `
    <span><strong>${count}</strong> סרטונים${parts.length ? ` · ${parts.map(escapeHtml).join(" · ")}` : ""}</span>
    <span class="summary-actions">
      ${count ? `<button type="button" class="btn-reels-here">▶ צפו בהם ברצף</button>` : ""}
      ${hasActiveFilters() ? `<button type="button" class="btn-clear-filters">נקה סינון ✕</button>` : ""}
    </span>
  `;
  els.resultsSummary.querySelector(".btn-clear-filters")?.addEventListener("click", resetFilters);
  els.resultsSummary.querySelector(".btn-reels-here")?.addEventListener("click", () =>
    dispatchEvent(new CustomEvent("burgers:reels", { detail: { ids: getFilteredRestaurants().map((r) => r.id) } }))
  );
}

function renderEmptyState() {
  const wrapper = document.createElement("div");
  wrapper.className = "empty-state";

  if (state.onlyFavorites && state.favorites.size === 0) {
    wrapper.innerHTML = `
      <div class="empty-state-icon" aria-hidden="true">♥</div>
      <h3 class="empty-state-title">עדיין לא שמרתם מסעדות במועדפים</h3>
      <p class="empty-state-text">לחצו על כפתור הלב ♥ בכל כרטיס כדי לבנות את רשימת ההמבורגרים האישית שלכם.</p>
      <button type="button" class="btn-reset">חזרה לכל המסעדות</button>
    `;
  } else {
    wrapper.innerHTML = `
      <div class="empty-state-icon" aria-hidden="true">🔍</div>
      <h3 class="empty-state-title">לא נמצאו מסעדות תואמות</h3>
      <p class="empty-state-text">נסו שם מסעדה, עיר או סגנון אחר, או אפסו את הסינון.</p>
      <button type="button" class="btn-reset">אפס חיפוש וסינון</button>
    `;
  }
  wrapper.querySelector(".btn-reset").addEventListener("click", resetFilters);
  els.grid.appendChild(wrapper);
}

/** Tell the map (map.js) what the list shows now. Kept on window too, for a map that loads later. */
function publishFiltered(items) {
  window.__burgersFiltered = { items, filtersActive: hasActiveFilters() };
  dispatchEvent(new CustomEvent("burgers:filtered", { detail: window.__burgersFiltered }));
}

/** Stat numbers roll from their old value to the new one. */
function countTo(el, to) {
  const from = Number(el.textContent) || 0;
  if (reducedMotion || from === to) {
    el.textContent = String(to);
    return;
  }
  const start = performance.now();
  const dur = Math.min(700, 250 + Math.abs(to - from) * 2);
  cancelAnimationFrame(el.__count);
  const step = (now) => {
    const t = Math.min(1, (now - start) / dur);
    el.textContent = String(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
    if (t < 1) el.__count = requestAnimationFrame(step);
  };
  el.__count = requestAnimationFrame(step);
  el.classList.remove("is-ticking");
  void el.offsetWidth;
  el.classList.add("is-ticking");
}

let booted = false;

/**
 * Re-render the list. A filter change (not typing in search) cross-fades the results with the View
 * Transitions API where the browser has it.
 */
function render() {
  const animate =
    booted && !reducedMotion && document.startViewTransition && document.activeElement !== els.searchInput;
  if (!animate) return renderNow();
  // A newer render skips the running transition; that rejection is expected, not an error.
  const t = document.startViewTransition(renderNow);
  [t.ready, t.finished, t.updateCallbackDone].forEach((p) => p.catch(() => {}));
}

function renderNow() {
  const filtered = getFilteredRestaurants();
  publishFiltered(filtered);
  updateFiltersDot();

  const freshBtn = document.getElementById("fresh-filter-btn");
  freshBtn.classList.toggle("is-active", Boolean(state.fresh));
  freshBtn.setAttribute("aria-pressed", String(Boolean(state.fresh)));
  freshBtn.querySelector(".tab-count").textContent = String(
    RESTAURANTS.filter((r) => isFresh(r) && matchesFilters(r, { ignoreFresh: true })).length
  );
  countTo(els.totalCount, RESTAURANTS.length);
  countTo(els.filteredCount, filtered.length);
  countTo(els.episodeCount, RESTAURANTS.filter((r) => r.reel?.teaser).length);
  els.favoritesCount.textContent = String(state.favorites.size);
  els.subfilterBar.hidden = state.region !== "usa-canada";

  renderRegionTabs();
  renderCategoryChips();
  renderCityOptions();
  renderSummary(filtered.length);

  releasePlayers(els.grid);
  els.grid.innerHTML = "";
  pageObserver?.disconnect();

  if (filtered.length === 0) {
    renderEmptyState();
    syncUrl();
    return;
  }

  // Hundreds of reels: render a page at a time and append more as the user nears the end.
  let shown = 0;
  const sentinel = document.createElement("div");
  sentinel.className = "grid-sentinel";
  sentinel.setAttribute("aria-hidden", "true");

  // A real button too, so keyboard / screen-reader users are not dependent on scroll loading.
  const more = document.createElement("button");
  more.type = "button";
  more.className = "load-more";

  const appendPage = () => {
    const next = filtered.slice(shown, shown + PAGE_SIZE);
    const fragment = document.createDocumentFragment();
    next.forEach((item, idx) => fragment.appendChild(createCardElement(item, idx)));
    els.grid.insertBefore(fragment, sentinel);
    shown += next.length;
    more.textContent = `הצג עוד סרטונים (נותרו ${filtered.length - shown})`;
    if (shown >= filtered.length) {
      pageObserver?.disconnect();
      sentinel.remove();
      more.remove();
    }
  };
  more.addEventListener("click", appendPage);
  pager = { filtered, appendPage, shown: () => shown };

  els.grid.appendChild(sentinel);
  els.grid.appendChild(more);
  appendPage();
  if (shown < filtered.length) {
    pageObserver = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && appendPage(), {
      rootMargin: "900px 0px"
    });
    pageObserver.observe(sentinel);
  }
  syncUrl();
}

const PAGE_SIZE = 24;
let pageObserver = null;
let pager = null;

/** A little burst of emoji flying out of an element (visited marks, etc.). */
function burst(from, emojis, count = 12) {
  if (reducedMotion) return;
  const r = from.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const s = document.createElement("span");
    s.className = "emoji-burst";
    s.textContent = emojis[i % emojis.length];
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const dist = 50 + Math.random() * 60;
    s.style.left = `${r.left + r.width / 2}px`;
    s.style.top = `${r.top + r.height / 2}px`;
    s.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    s.style.setProperty("--dy", `${Math.sin(angle) * dist - 30}px`);
    s.style.setProperty("--rot", `${Math.round(Math.random() * 360 - 180)}deg`);
    document.body.appendChild(s);
    s.addEventListener("animationend", () => s.remove());
  }
}

// Every card of the same place shows the same "visited" state.
addEventListener("burgers:visited", (event) => {
  document.querySelectorAll(`.btn-visited[data-place="${CSS.escape(event.detail.key)}"]`).forEach((b) => {
    b.classList.toggle("is-on", event.detail.on);
    b.setAttribute("aria-pressed", String(event.detail.on));
  });
});

/* ------------------------------------------------------------------ */
/* List ⇄ map                                                          */
/* ------------------------------------------------------------------ */

const explorer = document.getElementById("explorer");
const viewToggle = document.getElementById("view-toggle");
const isSplit = () => matchMedia("(min-width: 1100px)").matches;
const isPhone = () => matchMedia("(max-width: 760px)").matches;

/** Phones show either the list or the map; wider screens show both. */
function setView(view) {
  explorer.dataset.view = view;
  viewToggle.setAttribute("aria-pressed", String(view === "map"));
  viewToggle.querySelector(".view-toggle-label").textContent = view === "map" ? "רשימה" : "מפה";
  viewToggle.querySelector(".view-toggle-icon").textContent = view === "map" ? "☰" : "🗺️";
}

function showOnMap(id) {
  if (isPhone()) setView("map");
  if (!isSplit()) document.getElementById("burger-map").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
  dispatchEvent(new CustomEvent("burgers:locate", { detail: { id } }));
}

/** Make sure the card is rendered (later pages load lazily), scroll to it and light it up. */
function revealCard(id, { scroll = true } = {}) {
  if (!pager) return null;
  const index = pager.filtered.findIndex((r) => r.id === id);
  if (index < 0) return null;
  while (pager.shown() <= index) pager.appendPage();
  const card = els.grid.querySelector(`.restaurant-card[data-id="${CSS.escape(id)}"]`);
  if (!card) return null;
  els.grid.querySelectorAll(".restaurant-card.is-spotlight").forEach((c) => c.classList.remove("is-spotlight"));
  void card.offsetWidth;
  card.classList.add("is-spotlight");
  setTimeout(() => card.classList.remove("is-spotlight"), 2600);
  if (scroll) card.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
  return card;
}

/* Phones: the secondary filters (city, year, sort, favourites, styles) fold away behind "סינון". */
const controlsBar = document.querySelector(".controls-bar");
const filtersToggle = document.getElementById("filters-toggle");
filtersToggle.addEventListener("click", () => {
  const open = !controlsBar.classList.contains("is-expanded");
  controlsBar.classList.toggle("is-expanded", open);
  filtersToggle.setAttribute("aria-expanded", String(open));
});
function updateFiltersDot() {
  filtersToggle.querySelector(".filters-toggle-dot").hidden = !(
    state.category !== "all" ||
    state.city !== "all" ||
    state.year !== "all" ||
    state.onlyFavorites ||
    Boolean(state.fresh) ||
    state.sort !== "default"
  );
}
// The sticky map sits right under the sticky filter bar, whose height depends on the chips.
new ResizeObserver(([entry]) =>
  document.documentElement.style.setProperty("--bar-h", `${Math.round(entry.borderBoxSize?.[0]?.blockSize ?? controlsBar.offsetHeight)}px`)
).observe(controlsBar);

// Phones: the floating list/map toggle shows only while the list/map area is on screen.
new IntersectionObserver(([e]) => viewToggle.classList.toggle("is-shown", e.isIntersecting)).observe(explorer);

viewToggle.addEventListener("click", () => {
  setView(explorer.dataset.view === "map" ? "list" : "map");
  explorer.scrollIntoView({ behavior: "auto", block: "start" });
});
// Map popup → "הצג ברשימה".
addEventListener("burgers:reveal", (event) => {
  if (isPhone()) setView("list");
  requestAnimationFrame(() => revealCard(event.detail.id));
});
// A pin was clicked: on screens that show both, bring its card into view next to the map.
addEventListener("burgers:pin", (event) => {
  if (isPhone()) return;
  revealCard(event.detail.ids[0], { scroll: isSplit() });
});

/* ------------------------------------------------------------------ */
/* Shareable URL state (?q=…&cat=…&city=…&region=…&sort=… / #place-id) */
/* ------------------------------------------------------------------ */

const URL_KEYS = { q: "query", region: "region", cat: "category", city: "city", year: "year", sort: "sort", new: "fresh" };
const URL_DEFAULTS = { query: "", region: "all", category: "all", city: "all", year: "all", sort: "default", fresh: false };

function syncUrl() {
  const params = new URLSearchParams();
  Object.entries(URL_KEYS).forEach(([key, prop]) => {
    const value = prop === "query" ? state.query.trim() : state[prop];
    if (value && value !== URL_DEFAULTS[prop]) params.set(key, value);
  });
  const qs = params.toString();
  const next = `${location.pathname}${qs ? `?${qs}` : ""}${location.hash}`;
  if (next !== `${location.pathname}${location.search}${location.hash}`) {
    history.replaceState(null, "", next);
  }
}

function readUrl() {
  const params = new URLSearchParams(location.search);
  Object.entries(URL_KEYS).forEach(([key, prop]) => {
    const value = params.get(key);
    if (value) state[prop] = value;
  });
  state.city = canonicalCity(state.city); // old shared links may use an old spelling
  if (!SORTS[state.sort]) state.sort = "default";
  state.fresh = state.fresh === true || state.fresh === "true" || state.fresh === "1";
  els.searchInput.value = state.query;
  els.clearSearchBtn.hidden = !state.query;
  els.sortSelect.value = state.sort;
  if (els.yearSelect.querySelector(`option[value="${state.year}"]`)) els.yearSelect.value = state.year;
  else state.year = "all";
}

/** "📅 כל השנים" + one option per upload year, newest first, with counts. */
function renderYearOptions() {
  const counts = {};
  RESTAURANTS.forEach((r) => {
    const y = r.reel?.uploadDate?.slice(0, 4);
    if (y) counts[y] = (counts[y] || 0) + 1;
  });
  els.yearSelect.innerHTML =
    `<option value="all">📅 כל השנים</option>` +
    Object.keys(counts)
      .sort((a, b) => b - a)
      .map((y) => `<option value="${y}">${y} (${counts[y]})</option>`)
      .join("");
  els.yearSelect.value = state.year;
}

/* ------------------------------------------------------------------ */
/* Most-popular strip                                                  */
/* ------------------------------------------------------------------ */

function renderPopular() {
  if (!els.popularRow) return;
  const hasViews = RANK_BY_VIEWS;
  const top = RESTAURANTS.filter((r) => popularity(r) > 0)
    .sort((a, b) => popularity(b) - popularity(a))
    .slice(0, 10);
  if (!top.length) {
    els.popularSection.hidden = true;
    return;
  }
  els.popularTitle.textContent = hasViews ? "הסרטונים הכי נצפים" : "הסרטונים הכי אהובים";
  els.popularRow.innerHTML = top
    .map((item, i) => {
      const metric = hasViews
        ? `▶ ${compactNumber.format(item.reel.views)} צפיות`
        : `❤️ ${compactNumber.format(item.reel.likes)} לייקים`;
      const poster = item.reel?.poster || BURGER_IMAGES[item.index % BURGER_IMAGES.length];
      return `
        <li class="pop-tile" style="--i:${i}">
          <button type="button" class="pop-btn" data-id="${escapeHtml(item.id)}" aria-label="מקום ${i + 1}: ${escapeHtml(item.name)}, ${escapeHtml(item.city)} — ${metric}">
            <span class="pop-rank" aria-hidden="true">${i + 1}</span>
            <span class="pop-media">
              <img src="${escapeHtml(poster)}" alt="" loading="lazy" decoding="async" />
              ${item.reel?.teaser ? `<video muted playsinline preload="none" data-src="${escapeHtml(item.reel.teaser)}" aria-hidden="true"></video>` : ""}
              <span class="pop-metric">${metric}</span>
            </span>
            <span class="pop-name">${escapeHtml(item.name)}</span>
            <span class="pop-city">📍 ${escapeHtml(item.city || item.regionLabel)}</span>
          </button>
        </li>`;
    })
    .join("");

  els.popularRow.querySelectorAll(".pop-btn").forEach((btn) => {
    const item = RESTAURANTS.find((r) => r.id === btn.dataset.id);
    btn.addEventListener("click", () => openPlace(item));
    const video = btn.querySelector("video");
    if (!video || !canHover || reducedMotion) return;
    btn.addEventListener("mouseenter", () => {
      if (!video.src) video.src = video.dataset.src;
      pauseOthers(null);
      video.currentTime = 0;
      video.play().catch(() => {});
      btn.classList.add("is-playing");
    });
    btn.addEventListener("mouseleave", () => {
      video.pause();
      btn.classList.remove("is-playing");
    });
  });
}

/** Show one place in the modal (used by the popular strip and #place links). */
function openPlace(item) {
  if (!item) return;
  clearInterval(rouletteTimer);
  releasePlayers(els.modalBody);
  els.confettiLayer.innerHTML = "";
  if (els.modal.hidden) lastFocused = document.activeElement;
  els.modalKicker.textContent = item.reel?.episode ? `פרק ${item.reel.episode} בערוץ` : "BURGERS.IL";
  els.modalTitle.textContent = item.name;
  els.rerollBtn.hidden = true;
  els.modal.hidden = false;
  document.body.style.overflow = "hidden";
  els.modalBody.innerHTML = "";
  const card = createCardElement(item, 0);
  els.modalBody.appendChild(card);
  if (placeKey(item)) els.modalBody.appendChild(reviewsPanel(placeKey(item), item.name));
  els.modalCloseBtn.focus();
  card.querySelector(".card-media")?.__player?.play();
  history.replaceState(null, "", `${location.pathname}${location.search}#${item.id}`);
  dispatchEvent(new CustomEvent("burgers:watched", { detail: item.id }));
}

/* ------------------------------------------------------------------ */
/* Random picker                                                       */
/* ------------------------------------------------------------------ */

function launchConfetti() {
  els.confettiLayer.innerHTML = "";
  if (reducedMotion) return;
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

/** Only real burger places are worth a random dinner: no memes, rankings or desserts. */
const RANDOM_POOL = RESTAURANTS.filter((r) => r.named !== false && !r.categories.includes("לא רק המבורגרים") && r.city);
const ABROAD = new Set(["international", "usa-canada"]);
let randomRegion = "any";

/** Step 1 of the random picker: where should the random burger be? */
function openRandomChooser() {
  clearInterval(rouletteTimer);
  releasePlayers(els.modalBody);
  els.confettiLayer.innerHTML = "";
  if (els.modal.hidden) lastFocused = document.activeElement;
  els.modalKicker.textContent = "הגרל לי המבורגר";
  els.modalTitle.textContent = "איפה בא לכם לאכול?";
  els.rerollBtn.hidden = true;
  els.modal.hidden = false;
  document.body.style.overflow = "hidden";
  pauseOthers(null);

  const options = [
    { id: "any", label: "🎲 הפתיעו אותי", hint: "מכל העולם" },
    { id: "israel", label: "🇮🇱 בכל הארץ", hint: "רק בישראל" },
    ...REGIONS.filter((r) => r.id !== "all" && r.id !== "general").map((r) => ({ id: r.id, label: r.label })),
    { id: "abroad", label: "✈️ בחו״ל", hint: "כולל טיסה 😉" }
  ]
    .map((o) => ({ ...o, count: randomPool(o.id).length }))
    .filter((o) => o.count > 0);

  els.modalBody.innerHTML = `
    <div class="random-chooser" role="group" aria-label="בחירת אזור להגרלה">
      ${options
        .map(
          (o) => `<button type="button" class="random-option${o.id === randomRegion ? " is-last" : ""}" data-region="${o.id}">
            <strong>${o.label}</strong><small>${o.hint ? `${o.hint} · ` : ""}${o.count} מקומות</small>
          </button>`
        )
        .join("")}
    </div>`;
  els.modalBody.querySelectorAll(".random-option").forEach((btn) =>
    btn.addEventListener("click", () => {
      randomRegion = btn.dataset.region;
      pickRandomRestaurant();
    })
  );
  (els.modalBody.querySelector(".random-option.is-last") || els.modalBody.querySelector(".random-option"))?.focus();
}

function randomPool(region) {
  if (region === "any") return RANDOM_POOL;
  if (region === "israel") return RANDOM_POOL.filter((r) => !ABROAD.has(r.regionId));
  if (region === "abroad") return RANDOM_POOL.filter((r) => ABROAD.has(r.regionId));
  return RANDOM_POOL.filter((r) => r.regionId === region);
}

/** A Google Flights search from Tel Aviv to the place's city (for random picks abroad). */
function flightsLink(item) {
  const where = item.city || item.regionLabel;
  return `https://www.google.com/travel/flights?hl=he&q=${encodeURIComponent(`טיסות מתל אביב ל${where}`)}`;
}

/** Step 2: spin and land on a random burger place from the chosen region. */
function pickRandomRestaurant() {
  const pool = randomPool(randomRegion);
  if (!pool.length) {
    openRandomChooser();
    return;
  }
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  const regionName =
    { any: "מכל העולם", israel: "בישראל", abroad: "בחו״ל" }[randomRegion] ||
    REGIONS.find((r) => r.id === randomRegion)?.label ||
    "";

  clearInterval(rouletteTimer);
  releasePlayers(els.modalBody);
  els.confettiLayer.innerHTML = "";
  if (els.modal.hidden) lastFocused = document.activeElement;
  els.modalKicker.textContent = `הבחירה האקראית שלך · ${regionName}`;
  els.modalTitle.textContent = "היום אוכלים ב...";
  els.rerollBtn.hidden = false;
  els.modal.hidden = false;
  document.body.style.overflow = "hidden";
  pauseOthers(null);

  let ticks = 0;
  els.modalBody.innerHTML = `
    <div class="roulette-box">
      <div class="roulette-emoji" aria-hidden="true">🍔</div>
      <div class="roulette-name" id="roulette-name">${escapeHtml(pool[0].name)}</div>
    </div>
  `;
  els.modalCloseBtn.focus();

  rouletteTimer = setInterval(() => {
    ticks += 1;
    const nameEl = document.getElementById("roulette-name");
    if (nameEl) nameEl.textContent = pool[Math.floor(Math.random() * pool.length)].name;

    if (ticks >= 7) {
      clearInterval(rouletteTimer);
      els.modalBody.innerHTML = "";
      const card = createCardElement(chosen, 0);
      els.modalBody.appendChild(card);
      const extras = document.createElement("div");
      extras.className = "random-extras";
      extras.innerHTML = `
        ${
          ABROAD.has(chosen.regionId)
            ? `<a class="btn-flights" href="${escapeHtml(flightsLink(chosen))}" target="_blank" rel="noopener noreferrer">
                ✈️ <span>חפשו טיסה ל${escapeHtml(chosen.city || chosen.regionLabel)} ב-Google Flights</span>
              </a>`
            : ""
        }
        <button type="button" class="random-change">📍 להחליף אזור</button>`;
      extras.querySelector(".random-change").addEventListener("click", openRandomChooser);
      dispatchEvent(new CustomEvent("burgers:picked", { detail: chosen.id }));
      els.modalBody.appendChild(extras);
      card.querySelector(".card-media")?.__player?.play();
      if (placeKey(chosen)) els.modalBody.appendChild(reviewsPanel(placeKey(chosen), chosen.name));
      launchConfetti();
    }
  }, 65);
}

function closeModal() {
  clearInterval(rouletteTimer);
  releasePlayers(els.modalBody);
  els.modalBody.innerHTML = "";
  els.confettiLayer.innerHTML = "";
  els.modal.hidden = true;
  document.body.style.overflow = "";
  if (location.hash) history.replaceState(null, "", `${location.pathname}${location.search}`);
  lastFocused?.focus?.();
}

/* ------------------------------------------------------------------ */
/* Hero embers                                                         */
/* ------------------------------------------------------------------ */

function initEmberParticles() {
  const canvas = els.emberCanvas;
  if (!canvas || reducedMotion) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let visible = true;
  const sparks = [];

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
  for (let i = 0; i < 28; i += 1) sparks.push(createSpark(true));
  window.addEventListener("resize", resize, { passive: true });

  // Stop drawing while the hero is scrolled out of view.
  new IntersectionObserver(([entry]) => {
    const wasVisible = visible;
    visible = entry.isIntersecting;
    if (visible && !wasVisible) requestAnimationFrame(tick);
  }).observe(canvas);

  function tick() {
    if (!visible) return;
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

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

function initEvents() {
  let searchTimer = null;
  els.searchInput.addEventListener("input", (event) => {
    state.query = event.target.value;
    els.clearSearchBtn.hidden = state.query.length === 0;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(render, 120);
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

  els.sortSelect.innerHTML = Object.entries(SORTS)
    .map(([value, { label }]) => `<option value="${value}">⇅ ${label}</option>`)
    .join("");
  els.sortSelect.addEventListener("change", () => {
    state.sort = els.sortSelect.value;
    render();
  });

  els.yearSelect.addEventListener("change", () => {
    state.year = els.yearSelect.value;
    render();
  });

  document.getElementById("reels-btn")?.addEventListener("click", () =>
    dispatchEvent(new CustomEvent("burgers:reels", { detail: { ids: RESTAURANTS.map((r) => r.id) } }))
  );
  addEventListener("burgers:pause-all", () => pauseOthers(null));

  els.citySelect.addEventListener("change", () => {
    state.city = els.citySelect.value;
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

  els.randomBtn.addEventListener("click", openRandomChooser);
  els.rerollBtn.addEventListener("click", pickRandomRestaurant);
  els.modalCloseBtn.addEventListener("click", closeModal);
  els.modal.addEventListener("click", (event) => {
    if (event.target === els.modal) closeModal();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !els.modal.hidden) closeModal();
    if (event.key === "/" && document.activeElement !== els.searchInput && els.modal.hidden) {
      event.preventDefault();
      els.searchInput.focus();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pauseOthers(null);
  });

  window.addEventListener(
    "scroll",
    () => {
      els.backToTopBtn.hidden = window.scrollY < 420;
    },
    { passive: true }
  );

  els.backToTopBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  });
}

function initSeriesCta() {
  const btn = document.getElementById("series-cta");
  const count = RESTAURANTS.filter((r) => r.categories.includes(SERIES_CATEGORY)).length;
  if (!btn || count === 0) return;
  document.getElementById("series-count").textContent = String(count);
  btn.hidden = false;
  btn.addEventListener("click", () => {
    Object.assign(state, { category: SERIES_CATEGORY, region: "all", city: "all", query: "", onlyFavorites: false });
    els.searchInput.value = "";
    els.clearSearchBtn.hidden = true;
    render();
    els.resultsSummary.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
  });
}

document.querySelectorAll("[data-ig-profile]").forEach((a) => {
  a.href = INSTAGRAM_PROFILE;
});

/** "ההמבורגר של היום": one burger place per day, the same for everyone that day. */
function renderBurgerOfTheDay() {
  const host = document.getElementById("burger-of-day");
  if (!host || !RANDOM_POOL.length) return;
  const today = new Date().toISOString().slice(0, 10);
  let hash = 0;
  for (const ch of today) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const pick = RANDOM_POOL[hash % RANDOM_POOL.length];
  host.innerHTML = `
    <button type="button" class="bod-btn">
      <img src="${escapeHtml(pick.reel?.poster || "")}" alt="" loading="lazy" />
      <span class="bod-text">
        <small>🍔 ההמבורגר של היום</small>
        <strong>${escapeHtml(pick.name)}</strong>
        <span>📍 ${escapeHtml(pick.city || pick.regionLabel)}</span>
      </span>
      <span class="bod-play" aria-hidden="true">▶</span>
    </button>`;
  host.querySelector(".bod-btn").addEventListener("click", () => openPlace(pick));
}

/** Live numbers in the About section. */
function fillAboutStats() {
  const views = RESTAURANTS.reduce((sum, r) => sum + (r.reel?.views || 0), 0);
  const cities = new Set(RESTAURANTS.filter((r) => r.city && r.named !== false).map((r) => r.city)).size;
  const values = {
    total: new Intl.NumberFormat("he-IL").format(RESTAURANTS.length),
    views: compactNumber.format(views),
    cities: new Intl.NumberFormat("he-IL").format(cities)
  };
  document.querySelectorAll("[data-stat]").forEach((el) => {
    if (values[el.dataset.stat]) el.textContent = values[el.dataset.stat];
  });
}

initEvents();
renderYearOptions();
initSeriesCta();
fillAboutStats();
readUrl();
initEmberParticles();
render();
booted = true;
renderPopular();
renderBurgerOfTheDay();

const linkedPlace = RESTAURANTS.find((r) => `#${r.id}` === location.hash);
if (linkedPlace) openPlace(linkedPlace);

// Caption/transcript matches become available once the search index loads.
indexReady.then(() => {
  if (state.query.trim()) render();
});

/* Bridge for the chat assistant (chat.js): open a video, or run a search in the grid. */
addEventListener("burgers:open", (event) => {
  openPlace(RESTAURANTS.find((r) => r.id === event.detail));
});
// "חם מהגריל" → "show all new": the list (and the map) filtered to the last two weeks.
addEventListener("burgers:fresh", () => {
  resetFilters();
  state.fresh = true;
  render();
  els.resultsSummary.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
});
document.getElementById("fresh-filter-btn").addEventListener("click", () => {
  state.fresh = !state.fresh;
  render();
});

// Top-city chips on the map / the quick-jump palette → filter the list by that city.
addEventListener("burgers:city", (event) => {
  resetFilters();
  state.city = String(event.detail || "all");
  render();
  els.resultsSummary.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
});

// "מצאו לי המבורגר" (finder.js): an area and a style together.
addEventListener("burgers:find", (event) => {
  resetFilters();
  state.region = event.detail?.region || "all";
  state.category = event.detail?.category || "all";
  render();
  // Straight to the answer: a smooth scroll would run past every section on the way.
  els.resultsSummary.scrollIntoView({ behavior: "instant", block: "start" });
});

addEventListener("burgers:category", (event) => {
  resetFilters();
  state.category = String(event.detail || "all");
  render();
  els.resultsSummary.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
});
addEventListener("burgers:search", (event) => {
  resetFilters();
  state.query = String(event.detail || "");
  els.searchInput.value = state.query;
  els.clearSearchBtn.hidden = !state.query;
  render();
  els.resultsSummary.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
});
