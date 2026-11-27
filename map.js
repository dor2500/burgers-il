/**
 * מפת ההמבורגרים — Google Maps (keyless embed): pick a city to see it on the map with the places
 * BURGERS.IL filmed there; pick a place to show it on the map, open it in Google Maps, or watch its teaser.
 */
import { VIDEOS } from "./data/videos.js";

const ABROAD = new Set(["international", "usa-canada"]);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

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

function embedSrc(query, zoom) {
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&hl=iw&z=${zoom}&output=embed`;
}

function mapsLink(query) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

const section = document.getElementById("burger-map");
if (section) init();

function init() {
  const groups = new Map();
  for (const v of VIDEOS) {
    if (v.named === false || !v.city) continue;
    const key = cityKey(v.city);
    if (!key || /^(?:חו״ל|ארה״ב וקנדה)$/.test(key)) continue;
    if (!groups.has(key)) groups.set(key, { key, abroad: ABROAD.has(v.regionId), videos: [] });
    groups.get(key).videos.push(v);
  }
  const all = [...groups.values()].sort((a, b) => b.videos.length - a.videos.length);

  const frame = section.querySelector(".gmap-frame");
  const cityList = section.querySelector(".gmap-cities");
  const places = section.querySelector(".gmap-places");
  const filterBtns = section.querySelectorAll("[data-scope]");
  let scope = "israel";

  section.querySelector(".map-count").textContent = `${all.length} ערים ומדינות`;

  function show(query, zoom) {
    // Load the iframe only when needed (it's heavy), and only change it when the query changes.
    const src = embedSrc(query, zoom);
    if (frame.dataset.src !== src) {
      frame.dataset.src = src;
      frame.src = src;
    }
  }

  function renderCities() {
    const list = all.filter((g) => (scope === "israel" ? !g.abroad : g.abroad));
    cityList.innerHTML = list
      .map((g) => `<button type="button" class="gmap-city" data-city="${esc(g.key)}">${esc(g.key)} <b>${g.videos.length}</b></button>`)
      .join("");
  }

  function selectCity(key) {
    const g = groups.get(key);
    if (!g) return;
    cityList.querySelectorAll(".gmap-city").forEach((b) => b.classList.toggle("is-active", b.dataset.city === key));
    show(g.abroad ? key : `${key}, ישראל`, g.abroad && /^(?:ארה״ב|קנדה|צרפת|איטליה|אוסטריה|פולין|רומניה|בולגריה|תאילנד)$/.test(key) ? 5 : 12);
    const top = [...g.videos].sort((a, b) => (b.reel?.views || 0) - (a.reel?.views || 0));
    places.innerHTML = `
      <p class="gmap-places-title"><strong>${esc(key)}</strong> · ${top.length} סרטונים</p>
      <ul>${top
        .slice(0, 12)
        .map(
          (v) => `<li>
            <button type="button" class="gmap-place" data-query="${esc(placeQuery(v))}">📍 ${esc(v.name)}</button>
            <span class="gmap-actions">
              <button type="button" data-open="${esc(v.id)}">▶ טיזר</button>
              <a href="${esc(mapsLink(placeQuery(v)))}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>
            </span>
          </li>`
        )
        .join("")}</ul>
      ${top.length > 12 ? `<button type="button" class="map-all" data-search="${esc(key)}">לכל ${top.length} הסרטונים ←</button>` : ""}`;
  }

  filterBtns.forEach((btn) =>
    btn.addEventListener("click", () => {
      scope = btn.dataset.scope;
      filterBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      renderCities();
      show(scope === "israel" ? "ישראל" : "Europe", scope === "israel" ? 7 : 3);
      places.innerHTML = "";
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
    const all = e.target.closest("[data-search]");
    if (all) dispatchEvent(new CustomEvent("burgers:search", { detail: all.dataset.search }));
  });

  renderCities();
  // Defer the Google iframe until the section is near the screen.
  new IntersectionObserver((entries, obs) => {
    if (entries.some((en) => en.isIntersecting)) {
      obs.disconnect();
      selectCity(all.find((g) => !g.abroad)?.key);
    }
  }, { rootMargin: "300px 0px" }).observe(section);
}
