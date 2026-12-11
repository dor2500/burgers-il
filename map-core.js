/**
 * Shared by the map (map.js) and the geocoding script (scripts/geocode-places.mjs): which places go on
 * the map, and the Google search text used to locate each one.
 */
export const ABROAD = new Set(["international", "usa-canada"]);

/** Approximate city centres: the fallback "near me" and a sanity check for geocoding results. */
export const CITY_COORDS = {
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
  "עפולה": [32.61, 35.29], "ראש פינה": [32.97, 35.54], "ערד": [31.26, 35.21], "מרום גולן": [33.13, 35.78],
  "קריית ביאליק": [32.83, 35.09], "בחן": [32.36, 35.0], "חולון": [32.02, 34.78]
};

/** "סניף חיפה" → "חיפה", "ת״א" → "תל אביב", "שאמוני (צרפת)" → "שאמוני". */
export function cityKey(city) {
  let c = String(city || "").replace(/^(?:סניף|ליד)\s+/, "").replace(/\s*\(.*\)\s*$/, "").trim();
  c = c.replace(/ת״א/g, "תל אביב").replace(/^ראשל״צ$/, "ראשון לציון");
  if (c === "באקה אל ארבייה") c = "באקה אל גרביה";
  if (c === "רוטשילד תל אביב") c = "תל אביב";
  return c;
}

/** The place's own name, without "מסעדת" / quotes / the " — episode" suffix. */
export function placeName(v) {
  return v.name.split(" — ")[0].replace(/^(?:מסעדת|רשת|הרשת|פודטראק|המבורגר)\s+/, "").replace(/[״"“”]/g, "").trim();
}

/** Search text for Google: "<place> <city>". Also the key of a place in data/place-coords.js. */
export function placeQuery(v) {
  return `${placeName(v)} ${cityKey(v.city)}`.trim();
}

/** Videos that belong on the map, grouped into one place per search text. */
export function mapPlaces(videos) {
  const places = new Map();
  for (const v of videos) {
    if (v.named === false || !v.city || v.categories.includes("לא רק המבורגרים")) continue;
    const city = cityKey(v.city);
    if (!city || /^(?:חו״ל|ארה״ב וקנדה|הצפון)$/.test(city)) continue;
    const q = placeQuery(v);
    if (!places.has(q)) places.set(q, { query: q, name: placeName(v), city, abroad: ABROAD.has(v.regionId), videos: [] });
    places.get(q).videos.push(v);
  }
  return [...places.values()];
}

/**
 * Where to put a place's pin: the geocoded address when there is one (exact), otherwise the centre of
 * its city / country (approx). Returns { lat, lng, address, approx } or null.
 */
export function placeCoords(place, { PLACE_COORDS = {}, EXACT_COORDS = {}, APPROX_COORDS = {} } = {}) {
  const exact = PLACE_COORDS[place.query] || EXACT_COORDS[place.query];
  if (exact) return { lat: exact[0], lng: exact[1], address: exact[2] || "", approx: false };
  const approx = APPROX_COORDS[place.city];
  if (approx) return { lat: approx[0], lng: approx[1], address: approx[2] || place.city, approx: true };
  const centre = CITY_COORDS[place.city];
  if (centre) return { lat: centre[0], lng: centre[1], address: place.city, approx: true };
  return null;
}
