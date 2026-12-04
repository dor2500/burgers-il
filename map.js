/**
 * מפת ההמבורגרים — Google Maps (keyless embed): pick a city to see it on the map with the places
 * BURGERS.IL filmed there; pick a place to show it on the map, navigate with Waze / Google Maps, or
 * watch its teaser. Also: search the map, "קרוב אליי" (nearest filmed city, from the browser's location,
 * computed locally — the location is never sent anywhere), and a random place.
 */
import { VIDEOS } from "./data/videos.js";

const ABROAD = new Set(["international", "usa-canada"]);
const NEW_DAYS = 14;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const fmt = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n));

/** Approximate city centres, only to find the filmed city nearest to the visitor. */
const CITY_COORDS = {
  "תל אביב": [32.08, 34.78], "חיפה": [32.79, 34.99], "ראשון לציון": [31.97, 34.79], "חדרה": [32.43, 34.92],
  "אילת": [29.56, 34.95], "קריית שמונה": [33.21, 35.57], "באר שבע": [31.25, 34.79], "איירפורט סיטי": [32.0, 34.88],
  "אשדוד": [31.8, 34.65], "נתניה": [32.33, 34.86], "כפר סבא": [32.18, 34.91], "רמת גן": [32.07, 34.82],
  "נשר": [32.77, 35.04], "גבעתיים": [32.07, 34.81], "פתח תקווה": [32.09, 34.89], "רחובות": [31.89, 34.81],
  "ירושלים": [31.77, 35.21], "אשקלון": [31.67, 34.57], "באקה אל גרביה": [32.42, 35.04], "כפר שמריהו": [32.18, 34.82],
  "רעננה": [32.18, 34.87], "נתב״ג": [32.0, 34.87], "דלית אל כרמל": [32.69, 35.05], "בת ים": [32.02, 34.75],
  "נהריה": [33.01, 35.1], "כפר יונה": [32.32, 34.94], "אור יהודה": [32.03, 34.85], "כנרת": [32.72, 35.56],
  "ראש העין": [32.1, 34.96], "פרדס חנה": [32.47, 34.97], "גוש חלב": [33.02, 35.45], "מודיעין": [31.9, 35.01],
  "רמלה": [31.93, 34.87], "קריית אתא": [32.81, 35.11], "קרית אונו": [32.06, 34.86], "כפר קרע": [32.5, 35.06],
  "מבשרת ציון": [31.8, 35.15], "נס ציונה": [31.93, 34.8], "קיבוץ מגן": [31.3, 34.43], "יהוד": [32.03, 34.89],
  "ע׳ג׳ר": [33.27, 35.62], "בירייה": [32.97, 35.5], "קריית מוצקין": [32.84, 35.08], "נוף הגליל": [32.71, 35.32],
  "עפולה": [32.61, 35.29], "ראש פינה": [32.97, 35.54], "ערד": [31.26, 35.21], "מרום גולן": [33.13, 35.78]
};

/** "סניף חיפה" → "חיפה", "ת״א" → "תל אביב", "שאמוני (צרפת)" → "שאמוני". */
function cityKey(city) {
  let c = String(city || "").replace(/^(?:סניף|ליד)\s+/, "").replace(/\s*\(.*\)\s*$/, "").trim();
  c = c.replace(/ת״א/g, "תל אביב").replace(/^ראשל״צ$/, "ראשון לציון");
  if (c === "באקה אל ארבייה") c = "באקה אל גרביה";
  if (c === "רוטשילד תל אביב") c = "תל אביב";
  return c;
}

/** The place's own name, without "מסעדת" / quotes / the " — episode" suffix, for a map search. */
function placeQuery(v) {
  const name = v.name.split(" — ")[0].replace(/^(?:מסעדת|רשת|הרשת|פודטראק|המבורגר)\s+/, "").replace(/[״"“”]/g, "").trim();
  return `${name} ${cityKey(v.city)}`.trim();
}

const embedSrc = (query, zoom) => `https://maps.google.com/maps?q=${encodeURIComponent(query)}&hl=iw&z=${zoom}&output=embed`;
const mapsLink = (query) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
const wazeLink = (query) => `https://waze.com/ul?q=${encodeURIComponent(query)}&navigate=yes`;

function isNew(v) {
  const d = v.reel?.uploadDate;
  return d && Date.now() - new Date(d).getTime() < NEW_DAYS * 864e5;
}

function distanceKm([lat1, lon1], [lat2, lon2]) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

const section = document.getElementById("burger-map");
if (section) init();

function init() {
  const groups = new Map();
  for (const v of VIDEOS) {
    if (v.named === false || !v.city || v.categories.includes("לא רק המבורגרים")) continue;
    const key = cityKey(v.city);
    if (!key || /^(?:חו״ל|ארה״ב וקנדה|הצפון)$/.test(key)) continue;
    if (!groups.has(key)) groups.set(key, { key, abroad: ABROAD.has(v.regionId), videos: [] });
    groups.get(key).videos.push(v);
  }
  const all = [...groups.values()].sort((a, b) => b.videos.length - a.videos.length);
  const allPlaces = all.flatMap((g) => g.videos);

  const frame = section.querySelector(".gmap-frame");
  const cityList = section.querySelector(".gmap-cities");
  const places = section.querySelector(".gmap-places");
  const filterBtns = section.querySelectorAll("[data-scope]");
  const searchBox = section.querySelector(".gmap-search");
  const status = section.querySelector(".gmap-status");
  let scope = "israel";

  section.querySelector(".map-count").textContent = `${all.length} ערים ומדינות · ${allPlaces.length} מקומות`;

  function show(query, zoom) {
    // Only reload the (heavy) iframe when the query actually changes.
    const src = embedSrc(query, zoom);
    if (frame.dataset.src !== src) {
      frame.dataset.src = src;
      frame.src = src;
      frame.parentElement.classList.remove("is-pinged");
      void frame.offsetWidth;
      frame.parentElement.classList.add("is-pinged");
    }
  }

  function setScope(next) {
    scope = next;
    filterBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.scope === next));
    renderCities();
  }

  function renderCities() {
    const list = all.filter((g) => (scope === "israel" ? !g.abroad : g.abroad));
    cityList.innerHTML = list
      .map(
        (g) =>
          `<button type="button" class="gmap-city" data-city="${esc(g.key)}">${esc(g.key)} <b>${g.videos.length}</b>${
            g.videos.some(isNew) ? '<i class="gmap-new-dot" title="סרטון חדש"></i>' : ""
          }</button>`
      )
      .join("");
  }

  function placeItem(v) {
    const q = placeQuery(v);
    return `<li>
      <button type="button" class="gmap-place" data-query="${esc(q)}">
        ${v.reel?.poster ? `<img src="${esc(v.reel.poster)}" alt="" loading="lazy" />` : "<span>📍</span>"}
        <span class="gmap-place-text"><strong>${esc(v.name)}</strong><small>${esc(cityKey(v.city))}${
          v.reel?.views ? ` · 👁️ ${fmt(v.reel.views)}` : ""
        }</small></span>
        ${isNew(v) ? '<em class="gmap-new">חדש!</em>' : ""}
      </button>
      <span class="gmap-actions">
        <button type="button" data-open="${esc(v.id)}">▶ טיזר</button>
        <a href="${esc(wazeLink(q))}" target="_blank" rel="noopener noreferrer">Waze ↗</a>
        <a href="${esc(mapsLink(q))}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>
      </span>
    </li>`;
  }

  function selectCity(key, note = "") {
    const g = groups.get(key);
    if (!g) return;
    if (g.abroad !== (scope === "abroad")) setScope(g.abroad ? "abroad" : "israel");
    cityList.querySelectorAll(".gmap-city").forEach((b) => b.classList.toggle("is-active", b.dataset.city === key));
    cityList.querySelector(".gmap-city.is-active")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    show(g.abroad ? key : `${key}, ישראל`, g.abroad && /^(?:ארה״ב|קנדה|צרפת|איטליה|אוסטריה|פולין|רומניה|בולגריה|תאילנד)$/.test(key) ? 5 : 12);
    const top = [...g.videos].sort((a, b) => Number(isNew(b)) - Number(isNew(a)) || (b.reel?.views || 0) - (a.reel?.views || 0));
    places.innerHTML = `
      <p class="gmap-places-title"><strong>${esc(key)}</strong> · ${top.length} סרטונים ${note}</p>
      <ul>${top.slice(0, 12).map(placeItem).join("")}</ul>
      ${top.length > 12 ? `<button type="button" class="map-all" data-search="${esc(key)}">לכל ${top.length} הסרטונים ←</button>` : ""}`;
  }

  function focusPlace(v, note) {
    selectCity(cityKey(v.city), note);
    const btn = [...places.querySelectorAll(".gmap-place")].find((b) => b.dataset.query === placeQuery(v));
    if (btn) btn.classList.add("is-active");
    else places.querySelector("ul").insertAdjacentHTML("afterbegin", placeItem(v));
    show(placeQuery(v), 16);
  }

  filterBtns.forEach((btn) =>
    btn.addEventListener("click", () => {
      setScope(btn.dataset.scope);
      show(scope === "israel" ? "ישראל" : "Europe", scope === "israel" ? 7 : 3);
      places.innerHTML = "";
      status.textContent = "";
    })
  );

  cityList.addEventListener("click", (e) => {
    const b = e.target.closest(".gmap-city");
    if (b) selectCity(b.dataset.city);
  });

  places.addEventListener("click", (e) => {
    const place = e.target.closest(".gmap-place");
    if (place) {
      places.querySelectorAll(".gmap-place").forEach((p) => p.classList.toggle("is-active", p === place));
      show(place.dataset.query, 16);
      return;
    }
    const open = e.target.closest("[data-open]");
    if (open) dispatchEvent(new CustomEvent("burgers:open", { detail: open.dataset.open }));
    const more = e.target.closest("[data-search]");
    if (more) dispatchEvent(new CustomEvent("burgers:search", { detail: more.dataset.search }));
  });

  // Search: a city name selects the city; otherwise list the matching places across the map.
  let searchTimer;
  searchBox.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      const q = searchBox.value.trim();
      if (q.length < 2) return;
      const city = all.find((g) => g.key === q || g.key.startsWith(q));
      if (city) {
        selectCity(city.key);
        status.textContent = "";
        return;
      }
      const hits = allPlaces.filter((v) => v.name.includes(q) || v.city.includes(q)).slice(0, 12);
      if (!hits.length) {
        status.textContent = `לא נמצא מקום בשם ״${q}״ במפה`;
        return;
      }
      status.textContent = `${hits.length} מקומות תואמים`;
      places.innerHTML = `<p class="gmap-places-title">תוצאות עבור <strong>${esc(q)}</strong></p><ul>${hits.map(placeItem).join("")}</ul>`;
      show(placeQuery(hits[0]), 15);
    }, 250);
  });

  section.querySelector(".gmap-random").addEventListener("click", () => {
    const pool = allPlaces.filter((v) => (scope === "abroad" ? ABROAD.has(v.regionId) : !ABROAD.has(v.regionId)));
    const v = pool[Math.floor(Math.random() * pool.length)];
    if (v) {
      focusPlace(v, "· 🎲 הוגרל");
      status.textContent = `🎲 יצא: ${v.name}`;
    }
  });

  section.querySelector(".gmap-near").addEventListener("click", () => {
    if (!navigator.geolocation) {
      status.textContent = "הדפדפן לא תומך באיתור מיקום";
      return;
    }
    status.textContent = "מאתר את המיקום שלכם… (המיקום לא נשלח לשום מקום)";
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const me = [coords.latitude, coords.longitude];
        const near = all
          .filter((g) => CITY_COORDS[g.key])
          .map((g) => ({ g, km: distanceKm(me, CITY_COORDS[g.key]) }))
          .sort((a, b) => a.km - b.km);
        if (!near.length) return;
        const [{ g, km }] = near;
        selectCity(g.key, `· 📍 כ-${Math.max(1, Math.round(km))} ק״מ מכם`);
        status.textContent = `הכי קרוב אליכם: ${g.key}${near[1] ? `, ואחריה ${near[1].g.key} (${Math.round(near[1].km)} ק״מ)` : ""}`;
      },
      () => {
        status.textContent = "לא התקבלה הרשאה למיקום. אפשר לבחור עיר מהרשימה 🙂";
      },
      { timeout: 10000, maximumAge: 600000 }
    );
  });

  renderCities();
  // Defer the Google iframe until the section is near the screen.
  new IntersectionObserver(
    (entries, obs) => {
      if (entries.some((en) => en.isIntersecting)) {
        obs.disconnect();
        selectCity(all.find((g) => !g.abroad)?.key);
      }
    },
    { rootMargin: "300px 0px" }
  ).observe(section);
}
