/**
 * Shared by the map (map.js) and the geocoding script (scripts/geocode-places.mjs): which places go on
 * the map, and the Google search text used to locate each one.
 */
import { canonicalCity } from "./data/places-data.js";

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
  "רמלה": [31.93, 34.87], "קריית אתא": [32.81, 35.11], "קריית אונו": [32.06, 34.86], "כפר קרע": [32.5, 35.06],
  "מבשרת ציון": [31.8, 35.15], "נס ציונה": [31.93, 34.8], "קיבוץ מגן": [31.3, 34.43], "יהוד": [32.03, 34.89],
  "ע׳ג׳ר": [33.27, 35.62], "בירייה": [32.97, 35.5], "קריית מוצקין": [32.84, 35.08], "נוף הגליל": [32.71, 35.32],
  "עפולה": [32.61, 35.29], "ראש פינה": [32.97, 35.54], "ערד": [31.26, 35.21], "מרום גולן": [33.13, 35.78],
  "קריית ביאליק": [32.83, 35.09], "בחן": [32.36, 35.0], "חולון": [32.02, 34.78], "הרצליה": [32.166, 34.844],
  "קדימה": [32.277, 34.913], "מעלות": [33.017, 35.271], "טייבה": [32.266, 35.009], "זכרון יעקב": [32.571, 34.953],
  "עכו": [32.928, 35.076], "טבריה": [32.794, 35.533], "כרמיאל": [32.915, 35.296], "יקנעם": [32.659, 35.109],
  "צפת": [32.965, 35.496], "הוד השרון": [32.15, 34.888], "רמת השרון": [32.146, 34.839], "בני ברק": [32.084, 34.834],
  "לוד": [31.951, 34.888], "יבנה": [31.877, 34.739], "גדרה": [31.812, 34.778], "שוהם": [31.999, 34.946],
  "קריית גת": [31.61, 34.764], "קריית ים": [32.85, 35.07], "נצרת": [32.7, 35.297], "בית שמש": [31.747, 34.988],
  "עספיא": [32.718, 35.065], "דימונה": [31.069, 35.033], "מונקו": [43.7384, 7.4246]
};

/** "סניף חיפה" → "חיפה", "ת״א" → "תל אביב", "שאמוני (צרפת)" → "שאמוני". */
export function cityKey(city) {
  return canonicalCity(canonicalCity(city).replace(/^ליד\s+/, "").replace(/\s*\(.*\)\s*$/, "").trim());
}

/** The place's own name, without "מסעדת" / quotes / the " — episode" suffix. */
export function placeName(v) {
  return v.name.split(" — ")[0].replace(/^(?:מסעדת|רשת|הרשת|פודטראק|המבורגר)\s+/, "").replace(/[״"“”]/g, "").trim();
}

/** Search text for Google: "<place> <city>". Also the key of a place in data/place-coords.js. */
export function placeQuery(v) {
  return `${placeName(v)} ${cityKey(v.city)}`.trim();
}

/** Trips and round-ups that name a city without being about one venue there. */
const NOT_A_VENUE = /סובב כינרת|קינוחי הפירות|הכי טוב/;
/** A shawarma or pizza place in Israel is still a place he visited; doughnut rankings and food abroad are not pins. */
const skipNonBurger = (v) =>
  v.categories.includes("לא רק המבורגרים") &&
  (ABROAD.has(v.regionId) || v.categories.includes("דירוגים והשוואות") || NOT_A_VENUE.test(v.name));

/** Videos that belong on the map, grouped into one place per search text. */
export function mapPlaces(videos) {
  const places = new Map();
  for (const v of videos) {
    if (v.named === false || !v.city || skipNonBurger(v)) continue;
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
  if (exact) return { lat: exact[0], lng: exact[1], address: exact[2] || "", approx: Boolean(exact[3]) };
  const approx = APPROX_COORDS[place.city];
  if (approx) return { lat: approx[0], lng: approx[1], address: approx[2] || place.city, approx: true };
  const centre = CITY_COORDS[place.city];
  if (centre) return { lat: centre[0], lng: centre[1], address: place.city, approx: true };
  return null;
}
