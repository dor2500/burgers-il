/**
 * Search helpers shared by the grid (app.js) and the chat assistant (chat.js).
 */

/**
 * Hebrew-friendly normalization: drops niqqud, quote/geresh marks and punctuation,
 * folds final letters (ם→מ ...) and case, so "צ׳נטרו", "צ'נטרו" and "צנטרו" all match.
 */
const FINAL_LETTERS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };

export function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[֑-ׇ]/g, "")
    .replace(/[׳״'"`’‘“”]/g, "")
    .replace(/[ךםןףץ]/g, (c) => FINAL_LETTERS[c])
    .replace(/[^\p{L}\p{N}@._]+/gu, " ")
    .trim();
}

/** Hebrew one-letter prefixes (ב/ל/מ/ה/ו/ש/כ) that glue onto words: "בחיפה" → "חיפה". */
export function stripPrefix(word) {
  return word.length > 3 ? word.replace(/^ו?[בלמהשכ]/, "") : word;
}

/** Does `haystack` (normalized) contain `word`, also allowing a Hebrew prefix on the word? */
export function hasWord(haystack, word) {
  if (!word) return false;
  if (haystack.includes(word)) return true;
  const bare = stripPrefix(word);
  return bare !== word && bare.length > 1 && haystack.includes(bare);
}

/**
 * Whole-word (or whole-phrase) match for place names, allowing a Hebrew prefix:
 * "יפן" matches "ביפן" but not "יפני" ("Japanese"); "תל אביב" matches "בתל אביב".
 */
export function hasPlace(haystack, place) {
  if (!place) return false;
  const escaped = place.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^| )(?:ו?[בלמהשכ])?${escaped}(?: |$)`).test(haystack);
}
