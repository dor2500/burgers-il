/**
 * מפת ההמבורגרים — a Leaflet map (OpenStreetMap tiles, darkened in CSS; no API key) that mirrors the list.
 *
 * Two-way sync with app.js through window events:
 *   in   burgers:filtered {items}  → one red pin per place among the filtered videos, then fitBounds
 *   in   burgers:hover {id, on}    → the pin of that video's place lifts and bounces
 *   in   burgers:locate {id}       → fly to that video's pin and open its card
 *   out  burgers:reveal {id}       → app.js scrolls to (and highlights) the card in the list
 *   out  burgers:open id           → app.js opens the video in the modal
 * Coordinates: data/place-coords.js (Google Places) → data/place-coords-extra.js → city centre.
 */
import { PLACE_COORDS } from "./data/place-coords.js";
import { VIDEOS } from "./data/videos.js";
import { EXACT_COORDS, APPROX_COORDS } from "./data/place-coords-extra.js";
import { mapPlaces, placeCoords } from "./map-core.js";
import { isVisited, toggleVisited, visitedCount } from "./visited.js";

const NEW_DAYS = 14;
const ISRAEL_BOUNDS = [
  [29.45, 34.2],
  [33.35, 35.9]
];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const compact = new Intl.NumberFormat("he-IL", { notation: "compact", maximumFractionDigits: 1 });
const monthYear = new Intl.DateTimeFormat("he-IL", { month: "numeric", year: "numeric" });
const mapsLink = (p) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.approx ? p.query : `${p.name} ${p.address || p.city}`)}`;
const wazeLink = (p) =>
  p.approx
    ? `https://waze.com/ul?q=${encodeURIComponent(p.query)}&navigate=yes`
    : `https://waze.com/ul?ll=${p.lat},${p.lng}&navigate=yes`;
const isNewVideo = (v) => v.reel?.uploadDate && Date.now() - new Date(v.reel.uploadDate).getTime() < NEW_DAYS * 864e5;
const inIsrael = (p) => p.lat > 29.3 && p.lat < 33.5 && p.lng > 34 && p.lng < 36;

function distanceKm(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

const section = document.getElementById("burger-map");
if (section && window.L) init();
else if (section) section.querySelector(".xmap-status").textContent = "המפה לא נטענה. נסו לרענן את הדף.";

function init() {
  const L = window.L;
  const el = section.querySelector(".xmap");
  const countEl = section.querySelector(".xmap-count");
  const status = section.querySelector(".xmap-status");

  const map = L.map(el, {
    zoomControl: false,
    attributionControl: true,
    scrollWheelZoom: true,
    worldCopyJump: true,
    minZoom: 2,
    tap: false
  });
  if (el.offsetWidth) map.fitBounds(ISRAEL_BOUNDS);
  else map.setView([31.6, 34.95], 7);
  L.control.zoom({ position: "topleft", zoomInTitle: "התקרב", zoomOutTitle: "התרחק" }).addTo(map);
  // OpenStreetMap tiles (Hebrew labels in Israel, no key), turned dark by a CSS filter on .xmap-tiles.
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    className: "xmap-tiles",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  }).addTo(map);
  map.attributionControl.setPrefix(false);

  const layer = L.layerGroup().addTo(map);
  let places = [];
  const placeOfVideo = new Map(); // video id → place
  const markerOf = new Map(); // place query → marker
  let meMarker = null;

  /* ---------- pins ---------- */

  function pinIcon(p) {
    const n = p.videos.length;
    return L.divIcon({
      className: "xpin-wrap",
      iconSize: [34, 44],
      iconAnchor: [17, 42],
      popupAnchor: [0, -38],
      html: `<span class="xpin${p.approx ? " is-approx" : ""}${p.isNew ? " is-new" : ""}${isVisited(p.query) ? " is-visited" : ""}" data-q="${esc(p.query)}">
        <svg viewBox="0 0 34 44" aria-hidden="true"><path class="xpin-body" d="M17 1.5C8.4 1.5 1.5 8.3 1.5 16.8c0 11.3 13 24.3 14.2 25.5a1.8 1.8 0 0 0 2.6 0C19.5 41.1 32.5 28.1 32.5 16.8 32.5 8.3 25.6 1.5 17 1.5Z"/><circle class="xpin-dot" cx="17" cy="16.5" r="6"/></svg>
        ${n > 1 ? `<b class="xpin-n">${n}</b>` : ""}
      </span>`
    });
  }

  function buildPlaces(items) {
    const found = mapPlaces(items).map((p) => {
      const at = placeCoords(p, { PLACE_COORDS, EXACT_COORDS, APPROX_COORDS });
      if (!at) return null;
      p.videos.sort((a, b) => (b.reel?.uploadDate || "").localeCompare(a.reel?.uploadDate || "")); // newest first
      const cats = new Map();
      p.videos.forEach((v) => (v.categories || []).forEach((c) => cats.set(c, (cats.get(c) || 0) + 1)));
      return Object.assign(p, at, {
        views: p.videos.reduce((s, v) => s + (v.reel?.views || 0), 0),
        isNew: p.videos.some(isNewVideo),
        lead: p.videos[0],
        region: p.videos[0].regionLabel,
        tags: [...cats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c]) => c)
      });
    });
    const list = found.filter(Boolean);
    // Approximate pins share a city centre: fan them out on a small spiral so each stays clickable.
    const seen = new Map();
    for (const p of list) {
      const k = `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`;
      const i = seen.get(k) || 0;
      seen.set(k, i + 1);
      if (i) {
        const r = 0.012 * Math.sqrt(i) * (p.approx && !inIsrael(p) ? 12 : 1);
        p.lat += r * Math.cos(i * 2.4);
        p.lng += r * Math.sin(i * 2.4);
      }
    }
    return list;
  }

  function popupHtml(p) {
    const v = p.lead;
    return `<article class="xpop-card" dir="rtl">
      <div class="xpop-media">
        ${v.reel?.poster ? `<img src="${esc(v.reel.poster)}" alt="" loading="lazy" />` : '<span class="xpop-ph">🍔</span>'}
        ${p.isNew ? '<span class="xpop-new">חדש</span>' : ""}
      </div>
      <div class="xpop-body">
        <h3 class="xpop-title">${esc(p.name)}</h3>
        <p class="xpop-addr">${p.approx ? "📍 מיקום משוער · " : "📍 "}${esc(p.address || p.city)}</p>
        <div class="xpop-pills">
          <span class="pill pill--city">${esc(p.city)}</span>
          ${p.region ? `<span class="pill">${esc(p.region)}</span>` : ""}
          ${p.tags.map((t) => `<span class="pill pill--tag">${esc(t)}</span>`).join("")}
        </div>
        <p class="xpop-meta">${p.videos.length > 1 ? `${p.videos.length} סרטונים` : "סרטון אחד"}${
          p.views ? ` · ▶ ${compact.format(p.views)} צפיות` : ""
        }</p>
        <div class="xpop-actions">
          <button type="button" class="xbtn xbtn--primary" data-open="${esc(v.id)}">▶ ${p.videos.length > 1 ? "הסרטון החדש" : "צפו בטיזר"}</button>
          <button type="button" class="xbtn" data-reveal="${esc(v.id)}">☰ הצג ברשימה</button>
          <button type="button" class="xbtn xbtn--visit${isVisited(p.query) ? " is-on" : ""}" data-visit="${esc(p.query)}" aria-pressed="${isVisited(p.query)}">${
            isVisited(p.query) ? "✓ אכלתי שם" : "＋ אכלתי שם"
          }</button>
        </div>
        ${
          p.videos.length > 1
            ? `<div class="xpop-more"><b>כל הסרטונים מכאן</b>${p.videos
                .map((x) => `<button type="button" data-open="${esc(x.id)}"><span>${esc(x.name.split(" — ")[1] || x.name)}</span><time>${x.reel?.uploadDate ? monthYear.format(new Date(x.reel.uploadDate)) : ""}</time></button>`)
                .join("")}</div>`
            : ""
        }
        <div class="xpop-links">
          <a href="${esc(wazeLink(p))}" target="_blank" rel="noopener noreferrer">Waze ↗</a>
          <a href="${esc(mapsLink(p))}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>
        </div>
      </div>
    </article>`;
  }

  function draw(items, filtersActive) {
    map.closePopup();
    layer.clearLayers();
    markerOf.clear();
    placeOfVideo.clear();
    places = buildPlaces(items);
    for (const p of places) {
      p.videos.forEach((v) => placeOfVideo.set(v.id, p));
      const m = L.marker([p.lat, p.lng], {
        icon: pinIcon(p),
        title: p.name,
        alt: p.name,
        riseOnHover: true,
        zIndexOffset: Math.round(Math.log10(p.views + 10) * 10) - (p.approx ? 200 : 0)
      });
      m.bindPopup(() => popupHtml(p), { className: "xpop", maxWidth: 300, minWidth: 260, autoPanPadding: [24, 24], closeButton: true });
      m.on("click", () => highlightCard(p));
      m.addTo(layer);
      markerOf.set(p.query, m);
    }
    dropPins();
    const pinned = items.filter((v) => placeOfVideo.has(v.id)).length;
    const approx = places.filter((p) => p.approx).length;
    countEl.textContent = places.length
      ? `${places.length} מקומות על המפה · ${pinned} מתוך ${items.length} סרטונים`
      : "אין מקומות על המפה לסינון הזה";
    status.textContent = approx ? `${approx} נעצים חלולים מסמנים מיקום משוער (עיר או מדינה)` : "";
    drawCities(items);
    frame(filtersActive);
  }

  /** Pins rain onto the map after a filter change, north to south, a few milliseconds apart. */
  function dropPins() {
    if (reducedMotion) return;
    const order = [...places].sort((a, b) => b.lat - a.lat);
    order.forEach((p, i) => {
      const pin = pinEl(p);
      if (!pin) return;
      pin.style.setProperty("--d", `${Math.min(i * 14, 700)}ms`);
      pin.classList.remove("is-in");
      void pin.offsetWidth;
      pin.classList.add("is-in");
      // Clear it afterwards, or it would override the hover bounce (both set \`animation\`).
      const done = (e) => {
        if (e.animationName !== "pin-in") return;
        pin.classList.remove("is-in");
        pin.removeEventListener("animationend", done);
      };
      pin.addEventListener("animationend", done);
    });
  }

  /** Frame the pins: everything when a filter is on, otherwise Israel (most places are here). */
  let lastFiltersActive = false;
  let frameWhenVisible = false;
  function frame(filtersActive) {
    lastFiltersActive = filtersActive;
    // Hidden (the phone list view): Leaflet cannot measure a 0×0 map, so frame it once it shows.
    if (!el.offsetWidth || !el.offsetHeight) {
      frameWhenVisible = true;
      return;
    }
    if (!places.length) return;
    map.invalidateSize({ pan: false });
    const local = places.filter(inIsrael);
    const pts = (filtersActive || !local.length ? places : local).map((p) => [p.lat, p.lng]);
    const opts = { padding: [36, 36], maxZoom: 15, animate: !reducedMotion, duration: 0.6 };
    if (pts.length === 1) map.flyTo(pts[0], 15, { animate: !reducedMotion, duration: 0.6 });
    else map.flyToBounds(L.latLngBounds(pts), opts);
  }

  function pinEl(p) {
    return markerOf.get(p.query)?.getElement()?.querySelector(".xpin");
  }

  function highlightCard(p) {
    dispatchEvent(new CustomEvent("burgers:pin", { detail: { ids: p.videos.map((v) => v.id) } }));
  }

  /* ---------- top cities + burger passport ---------- */

  const citiesEl = section.querySelector(".xmap-cities");
  function drawCities(items) {
    const counts = new Map();
    for (const v of items) if (v.city && v.named !== false) counts.set(v.city, (counts.get(v.city) || 0) + 1);
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
    citiesEl.hidden = top.length < 2;
    citiesEl.innerHTML = top
      .map(([c, n], i) => `<button type="button" class="xcity" style="--i:${i}" data-city="${esc(c)}">${esc(c)} <b>${n}</b></button>`)
      .join("");
  }
  citiesEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-city]");
    if (b) dispatchEvent(new CustomEvent("burgers:city", { detail: b.dataset.city }));
  });

  const passport = section.querySelector(".xmap-passport");
  const totalPlaces = mapPlaces(VIDEOS).length;
  function drawPassport() {
    const n = visitedCount();
    const total = totalPlaces || places.length;
    passport.querySelector(".xmap-passport-count").textContent = `${n} / ${total}`;
    passport.querySelector(".xmap-passport-bar span").style.transform = `scaleX(${total ? Math.min(1, n / total) : 0})`;
    passport.classList.toggle("is-empty", n === 0);
  }
  addEventListener("burgers:visited", (e) => {
    const m = markerOf.get(e.detail.key);
    const pin = m?.getElement()?.querySelector(".xpin");
    if (pin) {
      pin.classList.toggle("is-visited", e.detail.on);
      if (e.detail.on) {
        pin.classList.remove("is-bounce");
        void pin.offsetWidth;
        pin.classList.add("is-bounce");
      }
    }
    drawPassport();
    passport.classList.remove("is-bump");
    void passport.offsetWidth;
    passport.classList.add("is-bump");
  });
  drawPassport();

  /* ---------- events from the list ---------- */

  addEventListener("burgers:filtered", (e) => draw(e.detail.items, e.detail.filtersActive));
  if (window.__burgersFiltered) draw(window.__burgersFiltered.items, window.__burgersFiltered.filtersActive);

  addEventListener("burgers:hover", (e) => {
    const p = placeOfVideo.get(e.detail.id);
    const pin = p && pinEl(p);
    if (!pin) return;
    pin.classList.toggle("is-hot", e.detail.on);
    markerOf.get(p.query).setZIndexOffset(e.detail.on ? 10000 : 0);
  });

  addEventListener("burgers:locate", (e) => {
    const p = placeOfVideo.get(e.detail.id);
    if (!p) {
      status.textContent = "לסרטון הזה אין מקום מזוהה על המפה";
      return;
    }
    map.invalidateSize({ pan: false }); // the map may have just been revealed (phone view toggle)
    const m = markerOf.get(p.query);
    const land = () => {
      m.openPopup();
      const pin = pinEl(p);
      if (pin) {
        pin.classList.remove("is-bounce");
        void pin.offsetWidth;
        pin.classList.add("is-bounce");
      }
    };
    const zoom = Math.max(map.getZoom(), p.approx ? 6 : 15);
    if (map.getZoom() === zoom && map.getBounds().pad(-0.2).contains([p.lat, p.lng])) return land();
    map.once("moveend", land);
    map.flyTo([p.lat, p.lng], zoom, { animate: !reducedMotion, duration: 0.7 });
  });

  // When the map's container changes size (mobile toggle, layout switch) Leaflet must re-measure.
  new ResizeObserver(() => {
    if (!el.offsetWidth || !el.offsetHeight) return;
    map.invalidateSize({ pan: false });
    if (frameWhenVisible) {
      frameWhenVisible = false;
      frame(lastFiltersActive);
    }
  }).observe(el);

  /* ---------- popup actions ---------- */

  el.addEventListener("click", (e) => {
    const open = e.target.closest("[data-open]");
    if (open) dispatchEvent(new CustomEvent("burgers:open", { detail: open.dataset.open }));
    const visit = e.target.closest("[data-visit]");
    if (visit) {
      const on = toggleVisited(visit.dataset.visit);
      visit.classList.toggle("is-on", on);
      visit.setAttribute("aria-pressed", String(on));
      visit.textContent = on ? "✓ אכלתי שם" : "＋ אכלתי שם";
      if (on) window.__burgerSfx?.("pop");
    }
    const reveal = e.target.closest("[data-reveal]");
    if (reveal) {
      map.closePopup();
      dispatchEvent(new CustomEvent("burgers:reveal", { detail: { id: reveal.dataset.reveal } }));
    }
  });

  /* ---------- tools ---------- */

  section.querySelector(".xmap-fit").addEventListener("click", () => frame(true));

  section.querySelector(".xmap-random").addEventListener("click", () => {
    if (!places.length) return;
    const p = places[Math.floor(Math.random() * places.length)];
    status.textContent = `🎲 יצא: ${p.name}, ${p.city}`;
    dispatchEvent(new CustomEvent("burgers:locate", { detail: { id: p.lead.id } }));
  });

  section.querySelector(".xmap-near").addEventListener("click", () => {
    if (!navigator.geolocation) {
      status.textContent = "הדפדפן לא תומך באיתור מיקום";
      return;
    }
    status.textContent = "מאתר את המיקום שלכם… (המיקום נשאר בדפדפן)";
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const near = places
          .filter((p) => !p.approx)
          .map((p) => ({ p, km: distanceKm(coords.latitude, coords.longitude, p.lat, p.lng) }))
          .sort((a, b) => a.km - b.km);
        if (!near.length) {
          status.textContent = "אין מקומות מדויקים על המפה לסינון הזה";
          return;
        }
        meMarker?.remove();
        meMarker = L.circleMarker([coords.latitude, coords.longitude], {
          radius: 8,
          color: "#fff",
          weight: 3,
          fillColor: "#3b82f6",
          fillOpacity: 1
        }).addTo(map);
        const close = near.slice(0, 5);
        map.flyToBounds(L.latLngBounds([[coords.latitude, coords.longitude], ...close.map((x) => [x.p.lat, x.p.lng])]), {
          padding: [40, 40],
          maxZoom: 15,
          animate: !reducedMotion
        });
        const { p, km } = near[0];
        status.textContent = `הכי קרוב אליכם: ${p.name}, ${p.city} (${km < 1 ? "פחות מק״מ" : `${Math.round(km)} ק״מ`})`;
      },
      () => {
        status.textContent = "לא התקבלה הרשאה למיקום. אפשר לבחור אזור או עיר בסינון 🙂";
      },
      { timeout: 10000, maximumAge: 600000 }
    );
  });
}
