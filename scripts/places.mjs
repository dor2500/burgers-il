/**
 * Best-effort extraction of "which place is this reel about" from its caption and speech transcript.
 * Used for reels that have no hand-curated entry in data/restaurants.js / data/overrides.js.
 */

/** City → region. Hebrew spellings as they appear in captions/transcripts. */
export const CITY_REGIONS = {
  north: [
    "חיפה", "קריית ביאליק", "קרית ביאליק", "קריית מוצקין", "קרית מוצקין", "קריית ים", "קרית ים", "קריית אתא", "קרית אתא",
    "נשר", "טירת כרמל", "עכו", "נהריה", "כרמיאל", "צפת", "טבריה", "עפולה", "נצרת", "נוף הגליל", "יקנעם", "זכרון יעקב",
    "חדרה", "פרדס חנה", "בנימינה", "קיסריה", "אור עקיבא", "עתלית", "מגדל העמק", "בית שאן", "קריית שמונה", "קרית שמונה",
    "מעלות", "שלומי", "באקה אל גרביה", "מרום גולן", "ראש פינה", "כפר קרע", "אום אל פחם", "שפרעם", "טמרה", "סכנין", "דליית אל כרמל", "עספיא", "דלית אל כרמל", "דאלית אל כרמל", "גוש חלב", "ג׳יש", "הר מירון", "רמת ישי",
    "קצרין", "גולן", "בירייה", "ע׳ג׳ר", "הצפון", "כנרת", "כינרת", "מטולה", "חריש", "קריות", "הקריות", "יוקנעם", "מג'דל שמס", "אבו גוש"
  ],
  center: [
    "תל אביב", "ת״א", "ת\"א", "רמת גן", "גבעתיים", "בני ברק", "חולון", "בת ים", "ראשון לציון", "ראשל״צ", "ראשלצ",
    "פתח תקווה", "פתח תקוה", "פ״ת", "הרצליה", "רעננה", "כפר סבא", "הוד השרון", "רמת השרון", "נתניה", "רחובות",
    "נס ציונה", "יבנה", "לוד", "רמלה", "מודיעין", "ראש העין", "אור יהודה", "יהוד", "קריית אונו", "קרית אונו",
    "גבעת שמואל", "רמת גן", "איירפורט סיטי", "נתב״ג", "כפר שמריהו", "אלעד", "שוהם", "כפר יונה", "אבן יהודה", "קדימה", "צורן", "טייבה", "טירה", "כפר קאסם",
    "גני תקווה", "סביון", "אזור", "גדרה", "מזכרת בתיה", "באר יעקב", "יפו", "פלורנטין", "שרונה", "נמל תל אביב", "גבעת שאול"
  ],
  jerusalem: ["ירושלים", "מעלה אדומים", "בית שמש", "מבשרת ציון", "מבשרת", "גבעת זאב", "אפרת", "ביתר עילית"],
  south: [
    "באר שבע", "ב״ש", "אשדוד", "אשקלון", "אילת", "קריית גת", "קרית גת", "שדרות", "נתיבות", "אופקים", "דימונה",
    "ערד", "ירוחם", "מצפה רמון", "קריית מלאכי", "קרית מלאכי", "להבים", "עומר", "רהט", "ים המלח", "גן יבנה"
  ],
  "usa-canada": [
    "ניו יורק", "ניו-יורק", "לוס אנג׳לס", "לוס אנג'לס", "לאס וגאס", "מיאמי", "שיקגו", "סן פרנסיסקו", "בוסטון", "דנבר", "טורונטו",
    "מונטריאול", "ונקובר", "ארה״ב", "ארצות הברית", "אמריקה", "קנדה", "אורלנדו", "וושינגטון", "ניו ג'רזי", "פילדלפיה"
  ],
  international: [
    "לונדון", "פריז", "צרפת", "ברלין", "גרמניה", "אמסטרדם", "רומא", "מילאנו", "פירנצה", "איטליה", "ברצלונה", "מדריד",
    "ספרד", "פראג", "בודפשט", "אתונה", "יוון", "קפריסין", "לרנקה", "לימסול", "דובאי", "אבו דאבי", "תאילנד", "בנגקוק",
    "טוקיו", "יפן", "סינגפור", "וינה", "אוסטריה", "ליסבון", "פורטוגל", "גאורגיה", "טביליסי", "בטומי", "רומניה",
    "בוקרשט", "פולין", "ורשה", "קרקוב", "הונגריה", "טורקיה", "איסטנבול", "מרוקו", "קרואטיה", "סלובניה", "שווייץ", "ציריך", "מונקו", "ניס", "סיציליה", "פלרמו", "נאפולי", "ונציה", "לונדון", "סקוטלנד", "אירלנד", "בלגיה", "בריסל", "דנמרק", "קופנהגן", "שוודיה", "נורווגיה", "פינלנד", "צ׳כיה", "בולגריה", "סופיה", "מקסיקו", "ברזיל", "ארגנטינה", "וייטנאם", "הודו", "סין", "קוריאה", "סיאול"
  ]
};

export const REGION_LABELS = {
  north: "חיפה והצפון",
  center: "ת״א והמרכז",
  jerusalem: "ירושלים והסביבה",
  south: "באר שבע והדרום",
  international: "חו״ל",
  "usa-canada": "ארה״ב וקנדה",
  general: "ארצי / כללי"
};

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Hebrew prefixes (ב/ל/מ/ו/ה/ש) may glue onto a city name: "בחיפה", "מתל אביב". */
const CITY_LIST = Object.entries(CITY_REGIONS)
  .flatMap(([region, cities]) => cities.map((city) => ({ city, region })))
  .sort((a, b) => b.city.length - a.city.length)
  .map((entry) => ({
    ...entry,
    re: new RegExp(`(?:^|[^\\p{L}])(?:ו?[בלמהש]-?)?${escapeRe(entry.city)}(?![\\p{L}])`, "u")
  }));

const CANONICAL_CITY = {
  "ת״א": "תל אביב", 'ת"א': "תל אביב", "ראשל״צ": "ראשון לציון", "ראשלצ": "ראשון לציון", "פ״ת": "פתח תקווה",
  "פתח תקוה": "פתח תקווה", "ב״ש": "באר שבע", "קרית ביאליק": "קריית ביאליק", "קרית מוצקין": "קריית מוצקין",
  "קרית ים": "קריית ים", "קרית אתא": "קריית אתא", "קרית שמונה": "קריית שמונה", "קרית אונו": "קריית אונו",
  "קרית גת": "קריית גת", "קרית מלאכי": "קריית מלאכי", "כינרת": "כנרת", "יוקנעם": "יקנעם", "לוס אנג'לס": "לוס אנג׳לס",
  "מבשרת": "מבשרת ציון", "הקריות": "הקריות", "קריות": "הקריות"
};

export function findCity(text) {
  if (!text) return null;
  for (const { city, region, re } of CITY_LIST) {
    if (re.test(text)) return { city: CANONICAL_CITY[city] || city, region };
  }
  return null;
}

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

  const located = cap.match(/מיקום\s*:\s*([^\n📍]+)/);
  const cityHit = findCity(located?.[1]) || findCity(cap) || findCity(transcript);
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
