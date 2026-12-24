/**
 * Best-effort extraction of "which place is this reel about" from its caption and speech transcript.
 * Used for reels that have no hand-curated entry in data/restaurants.js / data/overrides.js.
 */

import { CITY_REGIONS, REGION_LABELS, findCity } from "../data/places-data.js";

export { CITY_REGIONS, REGION_LABELS, findCity };

const NOT_A_NAME = /^(המבורגר|המבורגרים|בורגר|בשרים|הבשרים|שלי|הזאת|הזו|הזה|החדשה|החדש|הכי|אחת|אחד|כשרה|כשר|שלהם|שלכם|עם|של|בעיר|בצפון|בדרום|במרכז|ה|ב)$/;

function clean(name) {
  return name
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/[🍔🍟🔥❤️💪🏻🤩😉😍🥩🍗📍!?,.:;()]+/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** "@sowhat.il" → "So What", "@knockout_smashop" → "Knockout Smashop". */
export function prettifyHandle(handle) {
  const words = handle
    .replace(/[._]+/g, " ")
    .split(" ")
    .filter((w) => w && !/^(il|isr|israel|tlv|official|rest|restaurant|the|kosher|ks|co|\d+)$/i.test(w));
  if (!words.length) return handle;
  return words.map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
}

/**
 * @returns {{ name: string|null, handle: string|null, city: string|null, regionId: string|null, source: string }}
 */
export function extractPlace(caption, transcript, handles = []) {
  const cap = (caption || "").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
  let name = null;
  let source = "none";

  const tries = [
    [/מסעד(?:ת|ה)\s*:\s*@([\w.]{2,30})/, "handle"],
    [/(?:מסעדת|המבורגריית|המבורגריה|דיינר|ביסטרו|רשת)\s*[״"“”']([^״"“”'\n]{2,32})[״"“”']/, "quoted"],
    [/מסעד(?:ת|ה)\s*:\s*([^\n@📍]{2,32})/, "label"],
    [/(?:של|ב-?|אצל|ל-?|את)\s*[״"“”]([^״"“”\n]{2,32})[״"“”]/, "quoted"],
    [/^[״"“”]([^״"“”\n]{2,32})[״"“”]/m, "quoted"],
    [/(?:מסעדת|במסעדת|למסעדת|המבורגריית)\s+@([\w.]{2,30})/, "handle"]
  ];
  for (const [re, kind] of tries) {
    const m = cap.match(re);
    if (!m) continue;
    const candidate = clean(m[1]);
    if (!candidate || NOT_A_NAME.test(candidate)) continue;
    name = kind === "handle" ? prettifyHandle(candidate) : candidate;
    source = kind;
    break;
  }

  const placeHandle = handles.find((h) => !/food|foodie|blog|eat|cooper|mako/i.test(h)) || null;
  if (!name && placeHandle) {
    name = prettifyHandle(placeHandle);
    source = "handle";
  }

  if (!name && transcript) {
    const m = transcript.match(/(?:אני נמצא|הגעתי|אני פה|אנחנו נמצאים)\s+(?:עכשיו\s+)?(?:ב|במסעדת|בהמבורגרייה|ל)\s*([^\s,.]{2,20}(?:\s+[^\s,.]{2,20})?)/);
    if (m) {
      const candidate = clean(m[1]);
      if (candidate && !NOT_A_NAME.test(candidate.split(" ")[0])) {
        name = candidate;
        source = "speech";
      }
    }
  }

  const located = cap.match(/(?:מיקום|כתובת)\s*:\s*([^\n📍]+)/);
  // Words of the reviews that contain a town's name: "עבר את מבחן הג׳וס" (בחן), "9 מעלות בחוץ" (מעלות), "באזור".
  const speech = (transcript || "").replace(/\S*(?:מבחן|מעלות|אזור|נבחן|יפות?|יפה)\S*/g, " ");
  const cityHit = findCity(located?.[1]) || findCity(cap) || findCity(speech);
  return {
    name,
    handle: placeHandle,
    city: cityHit?.city || null,
    regionId: cityHit?.region || null,
    source
  };
}

const NON_BURGER = /סופגני|סושי|שווארמה|פיצה|עוגי|גלידה|שניצל|כריך|כריכי|פלאפל|חומוס|קרואסון|דונאט|שוקולד|פתיבר|קינוח|פסטה|ראמן|שיפוד|טאקו|בורקס|מאפ/;
const BURGER = /המבורגר|בורגר|burger|סמאש|קציצ/i;

/** True when the reel is clearly about something other than burgers. */
export function isNonBurger(caption, transcript) {
  const text = `${caption || ""} ${transcript || ""}`;
  return NON_BURGER.test(caption || "") && !BURGER.test(caption || "") && (transcript ? !/המבורגר/.test(text) : true);
}
