/**
 * מפת ההמבורגרים: every city / country the channel filmed in, sized by number of videos.
 * Leaflet (cdnjs) + CARTO dark tiles, loaded only when the map section scrolls into view.
 */
import { VIDEOS } from "./data/videos.js";

/** Approximate coordinates of every place name used in the catalog. */
const COORDS = {
  "תל אביב": [32.08, 34.78], "חיפה": [32.8, 34.99], "ראשון לציון": [31.97, 34.79], "חדרה": [32.43, 34.92],
  "אילת": [29.56, 34.95], "קריית שמונה": [33.21, 35.57], "באר שבע": [31.25, 34.79], "איירפורט סיטי": [32.0, 34.89],
  "אשדוד": [31.8, 34.65], "כפר סבא": [32.18, 34.91], "נתניה": [32.33, 34.86], "רמת גן": [32.07, 34.82],
  "נשר": [32.77, 35.04], "גבעתיים": [32.07, 34.81], "פתח תקווה": [32.09, 34.88], "ירושלים": [31.77, 35.21],
  "אשקלון": [31.67, 34.57], "באקה אל גרביה": [32.42, 35.04], "כפר שמריהו": [32.18, 34.82], "רעננה": [32.18, 34.87],
  "נתב״ג": [32.0, 34.87], "דלית אל כרמל": [32.69, 35.05], "רחובות": [31.9, 34.81], "בת ים": [32.02, 34.75],
  "נהריה": [33.0, 35.1], "כפר יונה": [32.32, 34.94], "אור יהודה": [32.03, 34.85], "כנרת": [32.8, 35.59],
  "ראש העין": [32.1, 34.96], "פרדס חנה": [32.47, 34.97], "גוש חלב": [33.02, 35.45], "מודיעין": [31.9, 35.01],
  "רמלה": [31.93, 34.87], "קריית אתא": [32.81, 35.11], "קרית אונו": [32.06, 34.86], "כפר קרע": [32.51, 35.05],
  "מבשרת ציון": [31.8, 35.15], "נס ציונה": [31.93, 34.8], "קיבוץ מגן": [31.3, 34.43], "יהוד": [32.03, 34.89],
  "ע׳ג׳ר": [33.27, 35.62], "בירייה": [32.98, 35.5], "הצפון": [32.95, 35.3], "קריית מוצקין": [32.84, 35.08],
  "נוף הגליל": [32.71, 35.33], "עפולה": [32.61, 35.29], "ראש פינה": [32.97, 35.54], "ערד": [31.26, 35.21],
  "מרום גולן": [33.13, 35.78],
  "בודפשט": [47.5, 19.04], "לונדון": [51.51, -0.13], "פראג": [50.08, 14.44], "בוקרשט": [44.43, 26.1],
  "צרפת": [46.6, 2.4], "סיציליה": [37.6, 14.0], "איטליה": [42.5, 12.6], "בטומי": [41.64, 41.64],
  "סינגפור": [1.35, 103.82], "בולגריה": [42.7, 25.3], "וינה": [48.21, 16.37], "ורשה": [52.23, 21.01],
  "מילאנו": [45.46, 9.19], "אוסטריה": [47.6, 14.1], "קרקוב": [50.06, 19.94], "מונקו": [43.74, 7.42],
  "תאילנד": [13.75, 100.5], "איסלנד": [64.15, -21.94], "אדיס אבבה": [9.03, 38.74], "שאמוני": [45.92, 6.87],
  "פולין": [52.0, 19.4], "רומניה": [45.9, 24.9], "חו״ל": [48.0, 12.0],
  "ארה״ב": [39.8, -98.6], "לוס אנג׳לס": [34.05, -118.24], "קנדה": [56.1, -106.3], "לאס וגאס": [36.17, -115.14],
  "ניו יורק": [40.71, -74.0], "טורונטו": [43.65, -79.38], "דנבר": [39.74, -104.99], "ארה״ב וקנדה": [44.0, -100.0]
};

/** "סניף חיפה" → "חיפה", "ת״א" → "תל אביב", "שאמוני (צרפת)" → "שאמוני". */
function placeKey(city) {
  let c = String(city || "").replace(/^סניף\s+/, "").replace(/^ליד\s+/, "").replace(/\s*\(.*\)\s*$/, "").trim();
  c = c.replace(/ת״א/g, "תל אביב").replace(/^ראשל״צ$/, "ראשון לציון").replace(/^רוטשילד תל אביב$/, "תל אביב");
  if (c === "באקה אל ארבייה") c = "באקה אל גרביה";
  return c.split(" ").length > 3 ? c.split(" ").slice(-2).join(" ") : c;
}

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

const section = document.getElementById("burger-map");
if (section) {
  new IntersectionObserver((entries, obs) => {
    if (entries.some((e) => e.isIntersecting)) {
      obs.disconnect();
      load().catch(() => {
        section.querySelector(".map-canvas").innerHTML = `<p class="bb-hint">לא הצלחנו לטעון את המפה כרגע.</p>`;
      });
    }
  }, { rootMargin: "400px 0px" }).observe(section);
}

function loadAsset(tag, attrs) {
  return new Promise((resolve, reject) => {
    const el = document.createElement(tag);
    Object.assign(el, attrs);
    el.onload = resolve;
    el.onerror = reject;
    document.head.appendChild(el);
  });
}

async function load() {
  await Promise.all([
    loadAsset("link", { rel: "stylesheet", href: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" }),
    loadAsset("script", { src: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js" })
  ]);
  const L = window.L;
  const groups = new Map();
  let unplaced = 0;
  for (const v of VIDEOS) {
    if (!v.named || !v.city) continue;
    const key = placeKey(v.city);
    if (!COORDS[key]) {
      unplaced += 1;
      continue;
    }
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(v);
  }

  const map = L.map(section.querySelector(".map-canvas"), { scrollWheelZoom: false, worldCopyJump: true }).setView([32.1, 34.95], 7);
  L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>',
    maxZoom: 18
  }).addTo(map);

  for (const [key, videos] of groups) {
    const n = videos.length;
    const marker = L.marker(COORDS[key], {
      icon: L.divIcon({
        className: "map-pin",
        html: `<span style="--s:${Math.min(56, 26 + Math.sqrt(n) * 6)}px">🍔<b>${n}</b></span>`,
        iconSize: [40, 40]
      }),
      title: `${key}: ${n} סרטונים`
    }).addTo(map);
    const top = [...videos].sort((a, b) => (b.reel?.views || 0) - (a.reel?.views || 0)).slice(0, 6);
    marker.bindPopup(`
      <div class="map-pop" dir="rtl">
        <strong>${esc(key)}</strong> <small>${n} סרטונים</small>
        <ul>${top.map((v) => `<li><button type="button" data-open="${esc(v.id)}">${esc(v.name)}</button></li>`).join("")}</ul>
        ${n > top.length ? `<button type="button" class="map-all" data-city="${esc(key)}">לכל ${n} הסרטונים ←</button>` : ""}
      </div>`);
  }

  section.querySelector(".map-canvas").addEventListener("click", (e) => {
    const open = e.target.closest("[data-open]");
    if (open) dispatchEvent(new CustomEvent("burgers:open", { detail: open.dataset.open }));
    const all = e.target.closest("[data-city]");
    if (all) dispatchEvent(new CustomEvent("burgers:search", { detail: all.dataset.city }));
  });

  section.querySelectorAll("[data-zoom]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const [lat, lon, z] = btn.dataset.zoom.split(",").map(Number);
      map.flyTo([lat, lon], z);
    })
  );
  section.querySelector(".map-count").textContent = `${groups.size} מקומות על המפה`;
}
