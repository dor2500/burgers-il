/**
 * מפת ההמבורגרים — a Google map with a burger pin for every place BURGERS.IL filmed.
 *  - With a Maps JavaScript API key (data/maps-config.js) and coordinates (data/place-coords.js, from
 *    scripts/geocode-places.mjs): a real interactive map, one pin per place, info card per pin.
 *  - Without a key: the keyless Google embed, which shows one place at a time.
 * Side panel: cities, places, search, "קרוב אליי" (location is used in the browser only), random place.
 */
import { VIDEOS } from "./data/videos.js";
import { GOOGLE_MAPS_KEY, GOOGLE_MAP_ID } from "./data/maps-config.js";
import { PLACE_COORDS } from "./data/place-coords.js";
import { CITY_COORDS, mapPlaces } from "./map-core.js";

const NEW_DAYS = 14;
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const fmt = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n));
const embedSrc = (query, zoom) => `https://maps.google.com/maps?q=${encodeURIComponent(query)}&hl=iw&z=${zoom}&output=embed`;
const mapsLink = (query) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
const wazeLink = (p) =>
  p.pos ? `https://waze.com/ul?ll=${p.pos.lat},${p.pos.lng}&navigate=yes` : `https://waze.com/ul?q=${encodeURIComponent(p.query)}&navigate=yes`;
const isNewVideo = (v) => v.reel?.uploadDate && Date.now() - new Date(v.reel.uploadDate).getTime() < NEW_DAYS * 864e5;

function distanceKm([lat1, lon1], [lat2, lon2]) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

function loadGoogleMaps(key) {
  if (window.google?.maps?.importLibrary) return Promise.resolve();
  return new Promise((resolve, reject) => {
    window.__burgerMapReady = resolve;
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&language=iw&region=IL&loading=async&callback=__burgerMapReady`;
    s.async = true;
    s.onerror = reject;
    window.gm_authFailure = () => reject(new Error("Google Maps rejected the key"));
    document.head.appendChild(s);
  });
}

const section = document.getElementById("burger-map");
if (section) init();

function init() {
  // One place per "<name> <city>", with its videos (most viewed first) and coordinates when known.
  const places = mapPlaces(VIDEOS).map((p) => {
    p.videos.sort((a, b) => (b.reel?.views || 0) - (a.reel?.views || 0));
    const c = PLACE_COORDS[p.query];
    return Object.assign(p, {
      pos: c ? { lat: c[0], lng: c[1] } : null,
      address: c?.[2] || "",
      views: p.videos.reduce((s, v) => s + (v.reel?.views || 0), 0),
      isNew: p.videos.some(isNewVideo),
      lead: p.videos[0]
    });
  });
  const groups = new Map();
  for (const p of places) {
    if (!groups.has(p.city)) groups.set(p.city, { key: p.city, abroad: p.abroad, places: [] });
    groups.get(p.city).places.push(p);
  }
  const all = [...groups.values()].sort((a, b) => b.places.length - a.places.length);
  const pinned = places.filter((p) => p.pos).length;

  const frame = section.querySelector(".gmap-frame");
  const cityList = section.querySelector(".gmap-cities");
  const list = section.querySelector(".gmap-places");
  const filterBtns = section.querySelectorAll("[data-scope]");
  const searchBox = section.querySelector(".gmap-search");
  const status = section.querySelector(".gmap-status");
  let scope = "israel";
  let gmap = null; // the interactive map, once loaded

  section.querySelector(".map-count").textContent = `${all.length} ערים ומדינות · ${places.length} מקומות`;

  /* ---------- the map itself: interactive (key) or embed (no key) ---------- */

  const interactive = Boolean(GOOGLE_MAPS_KEY) && pinned > 0;
  const markers = new Map(); // place → marker
  let info = null;

  function embedShow(query, zoom) {
    const src = embedSrc(query, zoom);
    if (frame.dataset.src !== src) {
      frame.dataset.src = src;
      frame.src = src;
    }
  }

  async function startInteractive() {
    await loadGoogleMaps(GOOGLE_MAPS_KEY);
    const { Map: GMap, InfoWindow } = await google.maps.importLibrary("maps");
    const { AdvancedMarkerElement } = await google.maps.importLibrary("marker");
    const canvas = document.createElement("div");
    canvas.className = "gmap-frame gmap-canvas";
    frame.replaceWith(canvas);
    // A key that Google refuses (wrong site, API not enabled…) → back to the embed instead of an error box.
    window.gm_authFailure = () => {
      console.warn("Burger map: Google rejected the API key, using the embed");
      canvas.replaceWith(frame);
      gmap = null;
      markers.clear();
      selectCity(cityList.querySelector(".gmap-city.is-active")?.dataset.city || all.find((g) => !g.abroad)?.key);
    };
    gmap = new GMap(canvas, {
      center: { lat: 31.9, lng: 34.9 },
      zoom: 8,
      mapId: GOOGLE_MAP_ID,
      gestureHandling: "cooperative",
      streetViewControl: false,
      mapTypeControl: false,
      fullscreenControl: true
    });
    info = new InfoWindow({ maxWidth: 300 });
    for (const p of places) {
      if (!p.pos) continue;
      const pin = document.createElement("button");
      pin.type = "button";
      pin.className = `gpin${p.isNew ? " is-new" : ""}`;
      pin.innerHTML = `<span class="gpin-face">🍔</span>${p.videos.length > 1 ? `<b>${p.videos.length}</b>` : ""}<span class="gpin-label">${esc(p.name)}</span>`;
      const marker = new AdvancedMarkerElement({ map: gmap, position: p.pos, content: pin, title: p.name, zIndex: Math.round(Math.log10(p.views + 10) * 10) });
      pin.addEventListener("click", (e) => {
        e.stopPropagation();
        openInfo(p);
      });
      markers.set(p, marker);
    }
    applyScope();
  }

  function infoCard(p) {
    const el = document.createElement("div");
    el.className = "gmap-info";
    el.dir = "rtl";
    el.innerHTML = `
      ${p.lead.reel?.poster ? `<img src="${esc(p.lead.reel.poster)}" alt="" />` : ""}
      <strong>${esc(p.name)}</strong>
      <small>${esc(p.address || p.city)}${p.views ? ` · 👁️ ${fmt(p.views)}` : ""}${p.isNew ? ' · <em class="gmap-new">חדש!</em>' : ""}</small>
      <ul>${p.videos
        .slice(0, 4)
        .map((v) => `<li><button type="button" data-open="${esc(v.id)}">▶ ${esc(v.name)}</button></li>`)
        .join("")}</ul>
      <span class="gmap-info-actions">
        <a href="${esc(wazeLink(p))}" target="_blank" rel="noopener noreferrer">Waze ↗</a>
        <a href="${esc(mapsLink(p.address ? `${p.name} ${p.address}` : p.query))}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>
      </span>`;
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-open]");
      if (b) dispatchEvent(new CustomEvent("burgers:open", { detail: b.dataset.open }));
    });
    return el;
  }

  function openInfo(p) {
    const marker = markers.get(p);
    if (!marker) return;
    info.setContent(infoCard(p));
    info.open({ map: gmap, anchor: marker });
    list.querySelectorAll(".gmap-place").forEach((b) => b.classList.toggle("is-active", b.dataset.query === p.query));
  }

  function fit(points, maxZoom = 15) {
    if (!points.length) return;
    const b = new google.maps.LatLngBounds();
    points.forEach((pt) => b.extend(pt));
    gmap.fitBounds(b, 50);
    google.maps.event.addListenerOnce(gmap, "idle", () => {
      if (gmap.getZoom() > maxZoom) gmap.setZoom(maxZoom);
    });
  }

  function applyScope() {
    if (!gmap) return;
    for (const [p, m] of markers) m.map = p.abroad === (scope === "abroad") ? gmap : null;
  }

  function showCity(g) {
    if (gmap) {
      for (const [p, m] of markers) m.content.classList.toggle("is-city", p.city === g.key);
      const pts = g.places.filter((p) => p.pos).map((p) => p.pos);
      if (pts.length) fit(pts, 14);
      else if (CITY_COORDS[g.key]) {
        gmap.setCenter({ lat: CITY_COORDS[g.key][0], lng: CITY_COORDS[g.key][1] });
        gmap.setZoom(12);
      }
      info?.close();
    } else {
      embedShow(g.abroad ? g.key : `${g.key}, ישראל`, g.abroad && /^(?:ארה״ב|קנדה|צרפת|איטליה|אוסטריה|פולין|רומניה|בולגריה|תאילנד)$/.test(g.key) ? 5 : 12);
    }
  }

  function showPlace(p) {
    if (gmap && p.pos) {
      gmap.panTo(p.pos);
      if (gmap.getZoom() < 15) gmap.setZoom(15);
      openInfo(p);
    } else if (gmap) {
      info?.close();
      status.innerHTML = `ל״${esc(p.name)}״ אין נקודה מדויקת במפה · <a href="${esc(mapsLink(p.query))}" target="_blank" rel="noopener noreferrer">חיפוש ב-Google Maps ↗</a>`;
    } else {
      embedShow(p.query, 16);
    }
    list.querySelectorAll(".gmap-place").forEach((b) => b.classList.toggle("is-active", b.dataset.query === p.query));
  }

  function showScopeOverview() {
    if (gmap) {
      info?.close();
      const pts = places.filter((p) => p.pos && p.abroad === (scope === "abroad")).map((p) => p.pos);
      fit(pts, 12);
    } else {
      embedShow(scope === "israel" ? "ישראל" : "Europe", scope === "israel" ? 7 : 3);
    }
  }

  /* ---------- side panel ---------- */

  const byQuery = new Map(places.map((p) => [p.query, p]));

  function setScope(next) {
    scope = next;
    filterBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.scope === next));
    renderCities();
    applyScope();
  }

  function renderCities() {
    cityList.innerHTML = all
      .filter((g) => (scope === "israel" ? !g.abroad : g.abroad))
      .map(
        (g) =>
          `<button type="button" class="gmap-city" data-city="${esc(g.key)}">${esc(g.key)} <b>${g.places.length}</b>${
            g.places.some((p) => p.isNew) ? '<i class="gmap-new-dot" title="סרטון חדש"></i>' : ""
          }</button>`
      )
      .join("");
  }

  function placeItem(p) {
    return `<li>
      <button type="button" class="gmap-place" data-query="${esc(p.query)}">
        ${p.lead.reel?.poster ? `<img src="${esc(p.lead.reel.poster)}" alt="" loading="lazy" />` : "<span>📍</span>"}
        <span class="gmap-place-text"><strong>${esc(p.name)}</strong><small>${esc(p.city)}${p.views ? ` · 👁️ ${fmt(p.views)}` : ""}${
          p.videos.length > 1 ? ` · ${p.videos.length} סרטונים` : ""
        }</small></span>
        ${p.isNew ? '<em class="gmap-new">חדש!</em>' : ""}
      </button>
      <span class="gmap-actions">
        <button type="button" data-open="${esc(p.lead.id)}">▶ טיזר</button>
        <a href="${esc(wazeLink(p))}" target="_blank" rel="noopener noreferrer">Waze ↗</a>
        <a href="${esc(mapsLink(p.query))}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>
      </span>
    </li>`;
  }

  function selectCity(key, note = "") {
    const g = groups.get(key);
    if (!g) return;
    if (g.abroad !== (scope === "abroad")) setScope(g.abroad ? "abroad" : "israel");
    cityList.querySelectorAll(".gmap-city").forEach((b) => b.classList.toggle("is-active", b.dataset.city === key));
    showCity(g);
    const top = [...g.places].sort((a, b) => Number(b.isNew) - Number(a.isNew) || b.views - a.views);
    list.innerHTML = `
      <p class="gmap-places-title"><strong>${esc(key)}</strong> · ${top.length} מקומות ${note}</p>
      <ul>${top.slice(0, 30).map(placeItem).join("")}</ul>
      ${top.length > 30 ? `<button type="button" class="map-all" data-search="${esc(key)}">לכל הסרטונים ב${esc(key)} ←</button>` : ""}`;
  }

  function focusPlace(p, note) {
    selectCity(p.city, note);
    showPlace(p);
  }

  filterBtns.forEach((btn) =>
    btn.addEventListener("click", () => {
      setScope(btn.dataset.scope);
      showScopeOverview();
      list.innerHTML = "";
      status.textContent = "";
    })
  );

  cityList.addEventListener("click", (e) => {
    const b = e.target.closest(".gmap-city");
    if (b) selectCity(b.dataset.city);
  });

  list.addEventListener("click", (e) => {
    const place = e.target.closest(".gmap-place");
    if (place) {
      const p = byQuery.get(place.dataset.query);
      if (p) showPlace(p);
      return;
    }
    const open = e.target.closest("[data-open]");
    if (open) dispatchEvent(new CustomEvent("burgers:open", { detail: open.dataset.open }));
    const more = e.target.closest("[data-search]");
    if (more) dispatchEvent(new CustomEvent("burgers:search", { detail: more.dataset.search }));
  });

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
      const hits = places.filter((p) => p.name.includes(q) || p.videos.some((v) => v.name.includes(q))).slice(0, 20);
      if (!hits.length) {
        status.textContent = `לא נמצא מקום בשם ״${q}״ במפה`;
        return;
      }
      status.textContent = `${hits.length} מקומות תואמים`;
      list.innerHTML = `<p class="gmap-places-title">תוצאות עבור <strong>${esc(q)}</strong></p><ul>${hits.map(placeItem).join("")}</ul>`;
      if (gmap && hits.filter((p) => p.pos).length > 1) fit(hits.filter((p) => p.pos).map((p) => p.pos), 15);
      else showPlace(hits[0]);
    }, 250);
  });

  section.querySelector(".gmap-random").addEventListener("click", () => {
    const pool = places.filter((p) => p.abroad === (scope === "abroad"));
    const p = pool[Math.floor(Math.random() * pool.length)];
    if (p) {
      focusPlace(p, "· 🎲 הוגרל");
      status.textContent = `🎲 יצא: ${p.name}`;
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
        const near = places
          .map((p) => ({ p, at: p.pos ? [p.pos.lat, p.pos.lng] : CITY_COORDS[p.city] }))
          .filter((x) => x.at)
          .map((x) => ({ ...x, km: distanceKm(me, x.at) }))
          .sort((a, b) => a.km - b.km);
        if (!near.length) return;
        const [{ p, km }] = near;
        if (gmap) {
          setScope(p.abroad ? "abroad" : "israel");
          const close = near.slice(0, 6).filter((x) => x.p.pos);
          fit([{ lat: me[0], lng: me[1] }, ...close.map((x) => x.p.pos)], 15);
          list.innerHTML = `<p class="gmap-places-title">📍 הכי קרובים אליכם</p><ul>${near
            .slice(0, 8)
            .map((x) => placeItem(x.p).replace("</small>", ` · ${x.km < 1 ? "פחות מק״מ" : `${Math.round(x.km)} ק״מ`}</small>`))
            .join("")}</ul>`;
        } else {
          selectCity(p.city, `· 📍 כ-${Math.max(1, Math.round(km))} ק״מ מכם`);
        }
        status.textContent = `הכי קרוב אליכם: ${p.name}, ${p.city} (${Math.max(1, Math.round(km))} ק״מ)`;
      },
      () => {
        status.textContent = "לא התקבלה הרשאה למיקום. אפשר לבחור עיר מהרשימה 🙂";
      },
      { timeout: 10000, maximumAge: 600000 }
    );
  });

  renderCities();
  // Load Google only when the section comes near the screen.
  new IntersectionObserver(
    async (entries, obs) => {
      if (!entries.some((en) => en.isIntersecting)) return;
      obs.disconnect();
      if (interactive) {
        try {
          await startInteractive();
        } catch (err) {
          console.warn("Burger map: falling back to the embed —", err.message);
          gmap = null;
        }
      }
      selectCity(all.find((g) => !g.abroad)?.key);
    },
    { rootMargin: "300px 0px" }
  ).observe(section);
}
