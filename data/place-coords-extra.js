/**
 * Hand-kept coordinates for places that Google Places could not pin (data/place-coords-missing.json).
 *  - EXACT_COORDS: a real address found by hand (OpenStreetMap), same shape as PLACE_COORDS.
 *  - APPROX_COORDS: city / country centres, used for topic videos ("the best chains in the USA") and
 *    places without a known address. The map draws these as hollow "approximate location" pins.
 */
export const EXACT_COORDS = {
  "2guys באיסלנד איסלנד": [64.130512, -21.861165, "Gnoðarvogur 46, Reykjavík, Iceland"],
  // Address from the reel's caption, located with OpenStreetMap
  "ווסט בורגר אור יהודה": [32.021737, 34.865365, "חטיבת אלכסנדרוני 1, אור יהודה"],
  // 2026-12-24: OpenStreetMap, for places Google was never asked about (no key any more)
  "אגאדיר תל אביב": [32.06949, 34.77021, "נחלת בנימין 2, תל אביב"],
  "בורגר סאלון קדימה": [32.287464, 34.898083, "כביש חיפה-רעננה, קדימה"],
  "רובן קריית אתא": [32.808489, 35.074801, "ביג קריות, קריית אתא"],
  "השווארמה של אמיל חיפה": [32.818719, 34.994012, "כיכר אמיל חביבי, חיפה"],
  "סאטיריקון חיפה": [32.816682, 34.999509, "כטיב 8, חיפה"],
  "שווארמה דונר יהוד": [32.027034, 34.89577, "אברהם גירון 15, יהוד"]
};

/** cityKey(city) → [lat, lng, label] */
export const APPROX_COORDS = {
  "חיפה": [32.794, 34.9896, "חיפה"],
  "ניו יורק": [40.7128, -74.006, "ניו יורק, ארה״ב"],
  "לאס וגאס": [36.1147, -115.1728, "לאס וגאס, ארה״ב"],
  "לוס אנג׳לס": [34.0522, -118.2437, "לוס אנג׳לס, ארה״ב"],
  "ארה״ב": [39.8283, -98.5795, "ארה״ב"],
  "קנדה": [43.6532, -79.3832, "טורונטו, קנדה"],
  "צרפת": [45.9237, 6.8694, "שאמוני, צרפת"],
  "שאמוני": [45.9237, 6.8694, "שאמוני, צרפת"],
  "סיציליה": [38.1157, 13.3615, "פלרמו, סיציליה"],
  "לונדון": [51.5072, -0.1276, "לונדון, אנגליה"],
  "פולין": [52.2297, 21.0122, "ורשה, פולין"],
  "תאילנד": [13.7563, 100.5018, "בנגקוק, תאילנד"],
  "איסלנד": [64.1466, -21.9426, "רייקיאוויק, איסלנד"]
};
