/**
 * "מה אתה חושב על X?" — find BURGERS.IL's videos about a place and summarize what was actually said
 * in them (speech transcript + caption): verdict, scores, price, what was ordered, key quotes and the
 * host's bottom line. Everything shown is extracted from the video; nothing is invented.
 */
import { findCity } from "./data/places-data.js";
import { normalize } from "./search-core.js";

const OPINION_RE = [
  /(?:מה\s+(?:אתה|את|אתם)\s+חושב(?:ת|ים)?\s+על|מה\s+דעתך\s+על|מה\s+הדעה\s+(?:שלך|שלכם)\s+על|ביקורת\s+(?:על|של)|סקירה\s+(?:על|של)|איך\s+היה\s+(?:ב|אצל)|שווה\s+(?:ללכת|לנסות|לאכול)\s+(?:ל|ב|אצל)|כדאי\s+(?:ללכת|לנסות|לאכול)\s+(?:ל|ב|אצל)|ממליץ\s+על|what do you think (?:of|about))\s*(.+?)\s*\??$/i,
  /^(.+?)\s+(?:טוב|טובה|שווה|מומלץ|מומלצת|טעים|טעימה|שווה את זה)\s*\??$/
];

/** Generic words are a request for recommendations, not a question about one place. */
const GENERIC = /^(?:ה?המבורגר(?:ים)?|בורגר(?:ים)?|סמאש(?:בורגר)?|ה?צ['׳]יפס|האוכל|האתר|העמוד|הערוץ|זה|זאת|ההמבורגר הזה|burgers?)$/i;

/** "איזו מידת עשייה הכי טובה?" is a question about burgers, not about a place called "איזו…". */
const QUESTION_WORD = /^(?:איזו|איזה|אילו|מה|מי|איך|כמה|למה|האם|הכי|which|what|how)\s/i;

/** The place a "what do you think about…" question is about, or null. */
export function detectOpinion(text) {
  for (const re of OPINION_RE) {
    const m = text.trim().match(re);
    if (m?.[1]) {
      // Keep geresh/quotes ("צ׳נטרו") and a leading ה ("האדסון"): normalize() and matching handle them.
      const subject = m[1]
        .replace(/^(?:מסעדת|מסעדה|המבורגריית|המבורגריה|הרשת|רשת)\s+/u, "")
        .replace(/[?!.]+/g, " ")
        .trim();
      if (subject.length >= 2 && !GENERIC.test(subject) && !QUESTION_WORD.test(subject)) return subject;
    }
  }
  return null;
}

/** Name without the " — dish / episode" suffix and without "מסעדת", for matching. */
function baseName(name) {
  return normalize(name.split(" — ")[0].replace(/^(?:מסעדת|מסעדה|רשת|הרשת|המבורגר|פודטראק)\s+/, ""));
}

/** Every catalog video about the subject, newest first. */
export function findPlaceVideos(videos, subject) {
  // "בורגר סאלון תל אביב" → "בורגר סאלון": the city narrows nothing in the channel's own titles.
  const city = findCity(subject);
  const withoutCity = city ? subject.replace(new RegExp(`\s*(?:ב|ב-)?${city.city}\s*$`), "").trim() : subject;
  const s = normalize(withoutCity || subject);
  const sBare = s.replace(/^ה(?=\S{3,})/, "");
  if (sBare.length < 2) return [];
  return videos
    .filter((v) => {
      if (v.named === false) return false;
      const base = baseName(v.name);
      const full = normalize(v.name);
      if (!base) return false;
      return base === s || base === sBare || full.includes(sBare) || (base.length >= 3 && s.includes(base));
    })
    .sort((a, b) => (b.reel?.uploadDate || "").localeCompare(a.reel?.uploadDate || ""));
}

const POSITIVE = /מעולה|מעולים|מטורף|מטורפת|מצוין|מצוינת|מושלם|מושלמת|ג['׳]וסי|טעים|טעימה|חובה|ממליץ|מומלץ|אגדי|וואו|הכי טוב|פגז|נהניתי|מדהים|אהבתי|שווה|מפתיע לטובה|ברמות|ענק/g;
const NEGATIVE = /מאכזב|אכזב|יבש|לצערי|חבל|חסר לי|פשוטה|פשוט מדי|לא שווה|לא הייתי|יקר מדי|קטן מדי|אנמי|רגיל|בינוני|סביר|לא עמד|התאכזבתי|לא טעים|ציפיתי ליותר|התפקשש/g;
/** Formula lines every series episode opens with: not an opinion. */
const INTRO = /מחפש את ההמבורגר|מה לדעתך ההמבורגר|ממשיך לחפש|והפעם/;
const CTA = /עוקב|עוקף|לייק|תשימו|תשתפו|תגובות|הפרק הבא|בפרק|הסרטון הבא|תודה רבה לכל/;
/** Caption footnotes ("*שימו לב…") are details, not the verdict. */
const NOTE = /^\*|שימו לב/;
const BOTTOM_LINE = /לסיכום|בסך הכל|בסך הכול|בשורה התחתונה|ולסיכום|מדובר ב(?:המבורגר|אחד)|זה המבורגר|המלצה חמה|ממליץ בחום|חובה/;

function sentences(text) {
  return (text || "")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length > 6);
}

function count(re, text) {
  return (text.match(re) || []).length;
}

/** Summary of one video, from its transcript and caption. */
export function summarizeVideo(video, raw) {
  const speech = raw?.speech || "";
  const caption = (raw?.caption || "").replace(/#\S+/g, "");
  const all = `${speech} ${caption}`;
  const said = sentences(speech);
  const written = sentences(caption);

  const scores = [...all.matchAll(/(\d{1,2}(?:\.\d)?)\s*(?:מ-?|מתוך\s*)10\b/g)]
    .map((m) => Number(m[1]))
    .filter((n) => n > 0 && n <= 10);
  const priceMatch = all.match(/(?:עלות|מחיר)[^.]{0,30}?(\d{2,3})\s*(?:שקל|₪)/);
  const ordered = said.find((s) => /הזמנתי|לקחתי|לקחנו|הזמנו/.test(s) && !CTA.test(s));
  const bottom = [...said, ...written].reverse().find((s) => BOTTOM_LINE.test(s) && !CTA.test(s) && !NOTE.test(s));

  const pos = count(POSITIVE, all);
  const neg = count(NEGATIVE, all);
  const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
  let tone = pos - neg * 1.4;
  if (avg != null) tone += (avg - 7.5) * 2;
  if (/מדובר בהמבורגר רגיל|ציפיתי ליותר|לא עמד בהן/.test(all)) tone -= 3;
  if (/המבורגר חובה|ממליץ בחום|המלצה חמה|המבורגר מעולה/.test(all)) tone += 3;
  const verdict =
    tone >= 5 ? { label: "חיובית מאוד", icon: "🔥", cls: "great" }
    : tone >= 1.5 ? { label: "חיובית", icon: "👍", cls: "good" }
    : tone > -2 ? { label: "מעורבת", icon: "🤔", cls: "mixed" }
    : { label: "מאכזבת", icon: "😕", cls: "bad" };

  const quotes = said
    .filter((s) => !CTA.test(s) && !INTRO.test(s) && !s.endsWith("?") && s !== bottom && s.length <= 150)
    .map((s) => ({ s, w: count(POSITIVE, s) + count(NEGATIVE, s) * 1.2 }))
    .filter((q) => q.w > 0)
    .sort((a, b) => b.w - a.w)
    .slice(0, 2)
    .map((q) => q.s);

  return {
    verdict,
    scores,
    avg,
    price: priceMatch ? Number(priceMatch[1]) : null,
    ordered: ordered && ordered.length <= 160 ? ordered : null,
    bottom: bottom && bottom.length <= 180 ? bottom : null,
    quotes,
    hasSpeech: speech.length > 40
  };
}
