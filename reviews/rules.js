/** What a review may contain. Reviews go up with no approval, so this runs on the server before saving. */
export const MAX_TEXT = 300;
export const MAX_NAME = 24;
export const TAGS = ["worth", "patty", "fries", "bun", "service", "pricey", "slow", "dry"];

// Whole words, with an optional one-letter prefix (ה/ו/ב/ל/מ/ש/כ). Harsh food criticism is allowed; abuse of people is not.
const ABUSE =
  "זונה|זונות|שרמוטה|שרמוטות|שרמוטא|קוקסינל|מניאק|מניאקים|מזדיין|מזדיינים|תזדיין|תזדיינו|זדיין|כוסאמק|כוסעמק|כוסאומו|ערבוש|ערבושים|כושי|כושים|נאצי|נאצים|היטלר|מפגר|מפגרים|מפגרת|fuck|fucking|bitch|nigger|faggot|cunt";
const RE_ABUSE = new RegExp(`(^|[^\\p{L}])[הובלמשכ]{0,2}(${ABUSE})(?![\\p{L}])`, "iu");
const RE_PHRASE = /כוס\s*(אמא?ק|אמכ|אמא|אוחת|אחות)|בני?\s*זונ|ימח\s*שמ|מוות\s*ל(ערב|יהוד|ציונ|שמאלנ|ימנ|הומו)/u;
const RE_LINK = /https?:|www\.|\b[\w-]+\.(com|net|org|co|il|me|io|ly|info|biz|shop|xyz|ru|app|link|site)\b/i;
const RE_CONTACT = /[\w.+-]+@[\w-]+\.\w+|(?:\+?\d[\s().-]*){9,}/;

/** One line per paragraph at most, without control or text-direction characters. */
export const clean = (s, max) =>
  [...String(s ?? "").normalize("NFC").replace(/[\p{Cc}\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]+/gu, " ").replace(/\s+/g, " ").trim()]
    .slice(0, max)
    .join("");

/** The reason a text is refused, or null. */
export function problem(text) {
  const bare = text.replace(/[\u0591-\u05c7]/g, "");
  if (RE_LINK.test(bare)) return "link";
  if (RE_CONTACT.test(bare)) return "contact";
  if (RE_ABUSE.test(bare) || RE_PHRASE.test(bare)) return "abuse";
  return null;
}
