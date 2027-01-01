/**
 * בורגר-בוט — the site's search assistant. Runs entirely in the browser (no AI model, no keys):
 *  1. Looks for an answer in BURGERS.IL's own catalog: every reel's place, city, caption and
 *     speech transcript. These are "verified" answers — the place was reviewed on the channel.
 *  2. If the channel never covered it, falls back to open web map data (OpenStreetMap via
 *     Nominatim) and labels the result as NOT verified by the Burgerists jury.
 */
import { CITY_REGIONS, findCities, findCity } from "./data/places-data.js";
import { VIDEOS } from "./data/videos.js";
import { EXPLAIN_RE, computeStats, matchChainScore, matchKnowledge } from "./chat-knowledge.js";
import { detectOpinion, findPlaceVideos, summarizeVideo } from "./chat-opinion.js";
import { API } from "./reviews.js";
import { STYLES as BURGER_STYLES, booking, findTables, inIsrael, isPast, isWhole, readRequest, requestForm, summary, wantsTable } from "./table.js";
import { hasPlace, hasWord, normalize, stripPrefix } from "./search-core.js";

const STATS = computeStats(VIDEOS);
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const MAX_LOCAL = 5;
const MAX_WEB = 8;
const MAX_PLACES = 4; // "אשדוד אשקלון": every city named in a question is searched, up to this many

/* ---------------- query understanding ---------------- */

const STOPWORDS = new Set(
  normalize(
    `המבורגר המבורגרים בורגר בורגרים המבורגריה המבורגריות מומלץ מומלצת מומלצים מומלצות המלצה המלצות תמליץ תמליצו
     הכי טוב טובה טובים טובות איפה יש מה את לי אני רוצה מחפש מחפשת באזור באיזור של על עם או גם אפשר כדאי
     תגיד תגידי בבקשה מקום מקומות מסעדה מסעדות לאכול אוכל אכול שווה הטוב ביותר בעיר ב ל ה ו
     היי הי שלום אהלן מישהו מישהי מכיר מכירה מכירים מכירות יודע יודעת יודעים יכול יכולים אזור איזור אזורים סביבה סביבת סביבות ליד קרוב קרובים קרובה חברים חבר׳ה גם
     איזה איזו אילו באיזה באיזו האם אשמח תן תני תנו תביא תביאו תחפש חפש מצא תמצא תראה תציג לראות לצפות למצוא לכם לנו שלו שלה שלהם שלך שלכם כזה כזאת כאלה הזה הזאת האלה ממש באמת אולי כל שיש שבו אשר ישראל בישראל בארץ הארץ רועי אכל טעם ביקר עמוד העמוד ערוץ הערוץ אתר האתר עוד משהו עכשיו היום כרגע אפשר צריך
     סרטון סרטונים ריל רילס פרק פרקים נצפה נצפים נצפית נצפו צפיות פופולרי פופולריים פופולרית ויראלי ויראליים אהוב אהובים חדש חדשים חדשה אחרון אחרונים ביותר
     best burger burgers recommend recommended where in the a good place places restaurant food eat to find popular viral latest newest`
  ).split(" ")
);

/** Style words → site categories (Hebrew + English). */
const STYLE_WORDS = [
  [/סמאש|smash/i, "סמאש בורגר"],
  [/כשר|kosher/i, "כשר"],
  [/טבעונ|צמחונ|vegan|vegetarian/i, "טבעוני / צמחוני"],
  [/ללא גלוטן|נטול גלוטן|גלוטן|צליאק|gluten[- ]?free/i, "ללא גלוטן"],
  [/דיינר|diner/i, "דיינר"],
  [/קריספי|צ׳יקן|צ'יקן|chicken/i, "קריספי צ׳יקן"],
  [/פודטראק|food ?truck/i, "פודטראק"],
  [/חו["״']?ל|בחו["״']?ל|abroad/i, "חו״ל"],
  [/רשת|רשתות|chain/i, "רשת"]
];

/** English place names users may type → the Hebrew spelling used in the catalog. */
const EN_PLACES = {
  japan: "יפן", tokyo: "טוקיו", osaka: "אוסקה", kyoto: "קיוטו", london: "לונדון", paris: "פריז", france: "צרפת",
  italy: "איטליה", rome: "רומא", milan: "מילאנו", berlin: "ברלין", germany: "גרמניה", prague: "פראג",
  budapest: "בודפשט", hungary: "הונגריה", vienna: "וינה", austria: "אוסטריה", bucharest: "בוקרשט",
  romania: "רומניה", bulgaria: "בולגריה", thailand: "תאילנד", bangkok: "בנגקוק", singapore: "סינגפור",
  "new york": "ניו יורק", "los angeles": "לוס אנג׳לס", "las vegas": "לאס וגאס", usa: "ארה״ב", america: "ארה״ב",
  canada: "קנדה", toronto: "טורונטו", sicily: "סיציליה", palermo: "פלרמו", georgia: "גאורגיה", batumi: "בטומי",
  "tel aviv": "תל אביב", haifa: "חיפה", jerusalem: "ירושלים", eilat: "אילת", "beer sheva": "באר שבע"
};

/** For a whole country, search its food capital: a country-wide name search returns too little. */
const COUNTRY_CITY = {
  יפן: "Tokyo", צרפת: "Paris", איטליה: "Rome", גרמניה: "Berlin", הונגריה: "Budapest", אוסטריה: "Vienna",
  רומניה: "Bucharest", בולגריה: "Sofia", תאילנד: "Bangkok", "ארה״ב": "New York", אמריקה: "New York",
  "ארצות הברית": "New York", קנדה: "Toronto", גאורגיה: "Tbilisi", ספרד: "Madrid", יוון: "Athens", פולין: "Warsaw",
  טורקיה: "Istanbul", פורטוגל: "Lisbon", שווייץ: "Zurich", "צ׳כיה": "Prague", קוריאה: "Seoul", סין: "Shanghai",
  הודו: "Mumbai", מקסיקו: "Mexico City", ברזיל: "São Paulo", ארגנטינה: "Buenos Aires", וייטנאם: "Ho Chi Minh City",
  קפריסין: "Limassol", מרוקו: "Marrakesh", אנגליה: "London", בריטניה: "London", הולנד: "Amsterdam", בלגיה: "Brussels"
};

/** Words that make a question about burgers / food (anything else without a place or video cue is off-topic). */
const FOOD_RE = /המבורגר|בורגר|burger|סמאש|smash|אוכל|לאכול|מסעד|דיינר|צ['׳]יפס|גבינ|צ['׳]דר|בשר|בקר|קציצ|רוטב|רטב|כשר|טבעונ|צמחונ|קריספי|צ['׳]יקן|עוף|נאגטס|כנפיים|בייקון|וואגיו|אנטריקוט|אסאדו|בריסקט|לחמני|בריוש|חלפיניו|כמהין|איולי|מיונז|קטשופ|חרדל|ברביקיו|ריבת בצל|חמוצ|ביצת עין|טבעות בצל|פוטטו|פלנצ['׳]ה|גריל|מידת עשייה|מידות עשייה|מדיום|וול דאן|רייר|תוספ|סניף|תפריט|ארוחה|מנה|טעים|רעב|קלוריות|גלוטן|נטול|צליאק|פודטראק|מק ?רויאל|ביג ?מק|וופר|שווארמה|פיצה|סושי|קינוח|גלידה|סופגני|שייק|מילקשייק|בירה|טאקו|כריך|סנדוויץ|סמבוסק|בורקס|קרואסון|דונאט|עוגי|מתכון|food|restaurant|fries|cheese|beef|chicken|steak|patty|bun|brioche|toppings|sauce|calories|recipe|grill|wagyu|diner/i;

/** Words that make a question about the channel's videos or the site itself. */
const VIDEO_RE = /סרטון|סרטונים|ריל|רילס|פרק|פרקים|ערוץ|עמוד|אתר|טיזר|רועי|בורגריסט|burgers\.?il|סדרת|דירוג|צפיות|לייק|תגובות|ביקורת|סקירה|השוואה|נצפ|ויראל|פופולר|פוסט|אינסטגרם|טיקטוק|יוטיוב|ווא?טסאפ|ווא?צאפ|מפה|הגרלה|קרב|חם מהגריל|שולחן|הזמנ|video|reel|episode|channel|review|teaser|site/i;

const ISRAEL_REGIONS = new Set(["north", "center", "jerusalem", "south"]);

/** Openers of questions that are about something else (not burgers/videos) even when they mention a city name. */
const NON_FOOD_Q = /^\s*(כמה|מתי|למה|מדוע|האם|איך|מי|מהו|מהי|מה זה|מה זאת|מה ההבדל|מה השעה|מה מזג|מה הטמפרטורה|what is|why|how|when|who)(?=\s|$)/i;

/** Questions asking for a definition/recipe/fact about a burger topic rather than a video list. */
const FACT_Q = /^(?:מה (?:זה|זאת|ההבדל)|מהו|מהי|למה|איך|מדוע|האם|הסבר|כמה (?:קלוריות|שומן|חלבון|גרם|זמן)|what is|why|how|explain)(?=\s|$)/i;

/** Every place named in the question, in the order given: "אשדוד אשקלון" → both. */
function findPlaces(text) {
  const lower = text.toLowerCase();
  const found = [];
  for (const [en, he] of Object.entries(EN_PLACES)) {
    if (new RegExp(`\\b${en}\\b`).test(lower)) found.push({ ...(findCity(he) || { city: he, region: "international" }), raw: en });
  }
  const seen = new Set(found.map((p) => p.city));
  for (const hit of findCities(text)) if (!seen.has(hit.city)) found.push({ ...hit, raw: hit.city });
  return found.slice(0, MAX_PLACES);
}

/** "באשדוד ובאשקלון", "בחיפה, בנשר ובכרמיאל". */
const joinHe = (list) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} ו${list.at(-1)}` : list[0] || "");

function understand(text) {
  const places = findPlaces(text);
  const place = places[0] || null;
  const styles = STYLE_WORDS.filter(([re]) => re.test(text)).map(([, cat]) => cat);
  const placeWords = new Set(places.flatMap((p) => normalize(p.raw).split(" ")));
  const keywords = normalize(text)
    .split(" ")
    .filter((w) => w.length > 1 && !STOPWORDS.has(w) && !STOPWORDS.has(stripPrefix(w)))
    .filter((w) => !placeWords.has(w) && !placeWords.has(w.replace(/^ו?[בלמהשכ]/, "")))
    .filter((w) => !STYLE_WORDS.some(([re]) => re.test(w)));
  const wants = {
    popular: /נצפ|פופולר|ויראל|הכי אהוב|popular|viral/i.test(text),
    newest: /חדש|אחרון|latest|newest/i.test(text),
    greeting: /^\s*(היי|הי|שלום|אהלן|hello|hi|hey)[\s!.,]*$/i.test(text),
    help: /^\s*(עזרה|help|\?)\s*$/i.test(text)
  };
  return { text, place, places, styles, keywords, wants };
}

/* ---------------- 1. BURGERS.IL's own catalog ---------------- */

let searchIndex = null;
let rawIndex = {}; // original caption + transcript text, for "what do you think about…" summaries
const indexReady = import("./data/search-index.js")
  .then((m) => {
    searchIndex = {};
    rawIndex = m.SEARCH_INDEX;
    for (const [id, v] of Object.entries(m.SEARCH_INDEX)) {
      searchIndex[id] = { caption: normalize(v.caption), speech: normalize(v.speech) };
    }
  })
  .catch(() => {
    searchIndex = {};
  });

const CATALOG = VIDEOS.map((v) => ({
  v,
  name: normalize(v.name),
  city: normalize(v.city),
  region: v.regionId,
  cats: v.categories,
  tags: v.reel?.tags || [],
  nonBurger: v.categories.includes("לא רק המבורגרים")
}));

function placeScore(entry, place, idx) {
  if (!place) return 1;
  const p = normalize(place.city);
  if (entry.city && (entry.city === p || hasPlace(entry.city, p))) return 100;
  if (hasPlace(entry.name, p)) return 80;
  if (idx && hasPlace(idx.caption, p)) return 40;
  return 0;
}

function searchCatalog(q, { anyKeyword = false } = {}) {
  const results = [];
  for (const entry of CATALOG) {
    const idx = searchIndex?.[entry.v.id];
    let score = placeScore(entry, q.place, idx);
    if (!score) continue;

    for (const style of q.styles) {
      const tagged =
        entry.cats.includes(style) ||
        (style === "סמאש בורגר" && entry.tags.includes("smash")) ||
        (style === "כשר" && entry.tags.includes("kosher")) ||
        (style === "טבעוני / צמחוני" && (entry.tags.includes("vegan") || entry.tags.includes("vegetarian"))) ||
        (style === "ללא גלוטן" && entry.tags.includes("glutenfree"));
      if (!tagged) {
        score = 0;
        break;
      }
      score += 30;
    }
    if (!score) continue;

    let kwHits = 0;
    for (const word of q.keywords) {
      const year = /^202\d$/.test(stripPrefix(word)) ? stripPrefix(word) : "";
      if (year && (entry.v.reel?.uploadDate || "").startsWith(year)) {
        score += 40;
        kwHits++;
      } else if (hasWord(entry.name, word)) {
        score += 60;
        kwHits++;
      } else if (hasWord(entry.city, word)) {
        score += 40;
        kwHits++;
      } else if (idx && hasWord(idx.caption, word)) {
        score += 20;
        kwHits++;
      } else if (idx && hasWord(idx.speech, word)) {
        score += 8;
        kwHits++;
      } else if (!anyKeyword) {
        score = 0;
        break;
      }
    }
    if (!score || (anyKeyword && q.keywords.length && !kwHits)) continue;
    if (anyKeyword) score += kwHits * 25;

    // The question is about burgers: prefer actual place reviews over rankings / desserts.
    if (entry.nonBurger) score -= 45;
    if (!entry.v.named) score -= 20;
    score += Math.log10((entry.v.reel?.views || entry.v.reel?.likes || 1) + 1) * 4;
    results.push({ entry, score });
  }
  results.sort((a, b) => b.score - a.score);
  // One card per place: several reels about the same spot collapse into the best one.
  const seen = new Set();
  return results.filter(({ entry }) => {
    const key = entry.name.split(" — ")[0];
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/* ---------------- 2. Open web map data (unverified) ---------------- */

const webCache = new Map();

async function fetchJson(url, init) {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function geocode(place) {
  const url = `${NOMINATIM}?format=jsonv2&limit=1&addressdetails=1&accept-language=he,en&q=${encodeURIComponent(place)}`;
  const [hit] = await fetchJson(url);
  return hit || null;
}

/** Big chains are still listed (they are real burgers), but after independent places. */
const CHAINS = /mcdonald|burger king|kfc|wendy|five guys|shake shack|mos burger|freshness|lotteria|carl'?s jr|jack in the box|in-n-out|whataburger|subway|hesburger|max burgers|burgeranch|מקדונלד|בורגר קינג|בורגראנץ/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Burger places from OpenStreetMap's Nominatim, inside the place's area (or its whole country). */
async function nominatimBurgers(hit, isCountry) {
  const params = new URLSearchParams({
    format: "jsonv2",
    q: "burger",
    limit: "40",
    addressdetails: "1",
    extratags: "1",
    "accept-language": "he,en"
  });
  const cc = hit.address?.country_code;
  if (isCountry && cc) {
    params.set("countrycodes", cc);
  } else if (hit.boundingbox) {
    const [s, n, w, e] = hit.boundingbox.map(Number);
    params.set("viewbox", `${w},${n},${e},${s}`);
    params.set("bounded", "1");
  }
  return fetchJson(`${NOMINATIM}?${params}`);
}

async function searchWeb(placeName) {
  const key = normalize(placeName);
  if (webCache.has(key)) return webCache.get(key);
  const viaCity = COUNTRY_CITY[placeName.trim()];
  const hit = await geocode(viaCity || placeName);
  if (!hit) return { place: null, items: [] };
  const isCountry = !viaCity && hit.addresstype === "country";
  await sleep(1100); // Nominatim usage policy: at most one request per second.
  const found = await nominatimBurgers(hit, isCountry);
  const items = (found || [])
    .filter((p) => ["fast_food", "restaurant", "cafe", "pub", "bar", "food_court"].includes(p.type) || /burger/i.test(p.name || ""))
    .map((p) => {
      const a = p.address || {};
      const t = p.extratags || {};
      const name = p.name || p.namedetails?.name || "";
      return {
        name,
        nameEn: "",
        city: a.city || a.town || a.village || a.suburb || "",
        street: [a.road, a.house_number].filter(Boolean).join(" "),
        website: t.website || t["contact:website"] || "",
        chain: Boolean(t.brand || t["brand:wikidata"]) || CHAINS.test(name),
        osm: `https://www.openstreetmap.org/${p.osm_type}/${p.osm_id}`,
        maps: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${p.lat},${p.lon}`)}`
      };
    })
    .filter((x) => x.name);
  // Independent places with more details first; chains (McDonald's & co.) last.
  items.sort((a, b) => a.chain - b.chain || Boolean(b.website) - Boolean(a.website) || Boolean(b.street) - Boolean(a.street));
  const unique = [];
  const names = new Set();
  for (const it of items) {
    const k = normalize(it.name);
    if (names.has(k)) continue;
    names.add(k);
    unique.push(it);
  }
  const result = {
    place: hit.display_name?.split(",").slice(0, 2).join(",") || placeName,
    viaCity: viaCity ? hit.name || viaCity : "",
    items: unique.slice(0, MAX_WEB)
  };
  webCache.set(key, result);
  return result;
}

/* ---------------- 3. Wikipedia + general web, for any other question (unverified) ---------------- */

const QUESTION_WORDS = /^(מה|זה|זאת|מהו|מהי|למה|איך|האם|הסבר|מי|מתי|כמה|איפה|מדוע|תגיד|תסביר|what|is|why|how|who|when|where)$/;

/** Up to `limit` Hebrew Wikipedia articles that fit the question, each with its summary. */
async function searchWikipedia(question, limit = 3) {
  const words = String(question).replace(/[^\p{L}\p{N} ]+/gu, " ").split(/\s+/).filter(Boolean);
  const content = words.filter((w) => !STOPWORDS.has(normalize(w)) && !QUESTION_WORDS.test(w));
  const bare = words.filter((w) => !QUESTION_WORDS.test(w)).map((w) => stripPrefix(normalize(w)));
  const attempts = [...new Set([content.join(" "), bare.join(" "), words.join(" "), content.slice(0, 2).join(" ")])].filter(Boolean);
  for (const term of attempts) {
    const search = await fetchJson(
      `https://he.wikipedia.org/w/api.php?action=query&list=search&srlimit=${limit}&format=json&origin=*&srsearch=${encodeURIComponent(term)}`
    );
    const titles = (search?.query?.search || []).map((r) => r.title);
    if (!titles.length) continue;
    const pages = await Promise.all(
      titles.map((t) => fetchJson(`https://he.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t)}`).catch(() => null))
    );
    const good = pages
      .filter((p) => p?.extract && p.type !== "disambiguation")
      .map((p) => ({ title: p.title, extract: p.extract, url: p.content_urls?.desktop?.page }));
    if (good.length) return good;
  }
  return [];
}

const shorten = (text, max) => (text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, "")}…` : text);

/**
 * Any question the channel's videos cannot answer: look it up (Wikipedia, and the map when it may be a place's name)
 * and always hand over a ready Google search, so the visitor is never left with "no answer".
 */
async function generalAnswer(text, pin, { keywords = [], explain = false, intro = "", isVideo = false } = {}) {
  const data = await pin("general", async () => {
    const name = keywords.join(" ");
    const asName = !explain && keywords.length > 0 && keywords.length <= 3;
    const [wiki, places] = await Promise.all([
      searchWikipedia(text).catch(() => []),
      asName
        ? searchPlaceByName(name)
            .then((r) => r.items.filter((it) => normalize(it.name).split(" ").some((w) => keywords.some((k) => hasWord(w, k) || hasWord(k, w)))))
            .catch(() => [])
        : []
    ]);
    return { wiki, places };
  });
  const wiki = Array.isArray(data.wiki) ? data.wiki : data.wiki ? [data.wiki] : [];
  const places = data.places || [];
  const google = `https://www.google.com/search?q=${encodeURIComponent(text)}`;
  const sources = [wiki.length && "ויקיפדיה", places.length && "OpenStreetMap"].filter(Boolean).join(" ו");
  const [first, ...rest] = wiki;
  const main = first
    ? `<p>🔎 חיפשתי ברשת. הנה מה שמצאתי בוויקיפדיה (לתשובה מדויקת יותר יש למטה חיפוש בגוגל):</p><p><strong>${esc(first.title)}</strong></p><p>${esc(shorten(first.extract, 480))}</p>${first.url ? `<a class="chat-link" href="${link(first.url)}" target="_blank" rel="noopener noreferrer">לערך המלא ←</a>` : ""}`
    : "";
  const related = rest.length
    ? `<p class="chat-hint">עוד ערכים קשורים:</p><ol class="chat-web">${rest
        .map((w) => `<li class="chat-web-item"><strong>${esc(w.title)}</strong><small>${esc(shorten(w.extract, 140))}</small>${w.url ? `<span class="chat-web-links"><a href="${link(w.url)}" target="_blank" rel="noopener noreferrer">ויקיפדיה</a></span>` : ""}</li>`)
        .join("")}</ol>`
    : "";
  const mapped = places.length
    ? `<p class="chat-hint">מקומות בשם הזה במפה:</p><ol class="chat-web">${webItemsHtml(places.slice(0, 5))}</ol>`
    : "";
  const warning = sources
    ? `<div class="chat-warning" role="note"><strong>⚠️ מידע זה לא אומת על ידי חבר המושבעים של הבורגריסטים</strong><span>מקור: ${sources}. אני בורגר-בוט, אז על המבורגרים אפשר לסמוך עליי יותר 😉</span></div>`
    : "";
  const empty = sources
    ? ""
    : isVideo
      ? `<p>לא מצאתי סרטון שתואם בדיוק לניסוח הזה. אפשר לנסות מילה אחרת מתוך הסרטון, או לחפש בגוגל:</p>`
      : `<p>חיפשתי ברשת על ״${esc(shorten(text, 60))}״ ולא מצאתי תקציר מסודר. הכנתי לכם חיפוש בגוגל, ואפשר גם לנסח את השאלה אחרת.</p>`;
  return `${intro}${main}${empty}${warning}${related}${mapped}<a class="chat-link" href="${google}" target="_blank" rel="noopener noreferrer">חיפוש בגוגל ←</a>`;
}

/* ---------------- UI ---------------- */

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
/** Links may come from a saved conversation, which anyone could have written: web addresses only. */
const link = (url) => (/^https?:\/\//i.test(url) ? esc(url) : "");
const compact = new Intl.NumberFormat("he-IL", { notation: "compact", maximumFractionDigits: 1 });

const SUGGESTIONS = ["🍽️ להזמין שולחן", "מה אפשר לעשות באתר?", "מה אתה חושב על דיקסי?", "המבורגר מומלץ ביפן", "סמאש בחיפה", "מי מאחורי העמוד?", "מה זו סדרת 30 הימים?", "המבורגר כשר בתל אביב", "מה ההבדל בין סמאש לרגיל?", "מה הכי נצפה?", "איזו מידת עשייה?"];

const els = {};

function buildUi() {
  const fab = document.createElement("button");
  fab.type = "button";
  fab.className = "chat-fab";
  fab.setAttribute("aria-haspopup", "dialog");
  fab.setAttribute("aria-controls", "chat-panel");
  fab.setAttribute("aria-expanded", "false");
  fab.innerHTML = `<span class="chat-fab-icon" aria-hidden="true">🍔</span><span class="chat-fab-label">בורגר-בוט</span>`;

  const panel = document.createElement("section");
  panel.id = "chat-panel";
  panel.className = "chat-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "בורגר-בוט — עוזר החיפוש של BURGERS.IL");
  panel.hidden = true;
  panel.innerHTML = `
    <header class="chat-head">
      <div class="chat-avatar" aria-hidden="true">🍔</div>
      <div class="chat-title">
        <strong>בורגר-בוט</strong>
        <small>מחפש קודם אצל BURGERS.IL, ורק אז ברשת</small>
      </div>
      <button type="button" class="chat-close" aria-label="סגירת הצ׳אט">✕</button>
    </header>
    <div class="chat-log" role="log" aria-live="polite" aria-relevant="additions"></div>
    <div class="chat-suggestions" role="group" aria-label="שאלות לדוגמה"></div>
    <form class="chat-form" autocomplete="off">
      <label class="visually-hidden" for="chat-input">השאלה שלך</label>
      <input id="chat-input" class="chat-input" type="text" maxlength="160" dir="auto"
        placeholder="למשל: המבורגר מומלץ ביפן" />
      <button type="submit" class="chat-send" aria-label="שליחה">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 11.5 20 4l-6.8 17-2.6-7.2L3 11.5z" fill="currentColor" transform="scale(-1 1) translate(-24 0)"/></svg>
      </button>
    </form>`;

  document.body.append(fab, panel);
  Object.assign(els, {
    fab,
    panel,
    log: panel.querySelector(".chat-log"),
    form: panel.querySelector(".chat-form"),
    input: panel.querySelector(".chat-input"),
    suggestions: panel.querySelector(".chat-suggestions"),
    close: panel.querySelector(".chat-close")
  });

  els.suggestions.innerHTML = SUGGESTIONS.map((s) => `<button type="button" class="chat-chip">${esc(s)}</button>`).join("");
  els.suggestions.addEventListener("click", (e) => {
    const chip = e.target.closest(".chat-chip");
    if (chip) ask(chip.textContent);
  });
  fab.addEventListener("click", () => toggle(true));
  document.getElementById("ask-bot-btn")?.addEventListener("click", () => toggle(true));
  els.close.addEventListener("click", () => toggle(false));
  els.form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = els.input.value.trim();
    if (text) ask(text);
  });
  panel.addEventListener("keydown", (e) => {
    if (e.key === "Escape") toggle(false);
  });
  els.log.addEventListener("click", (e) => {
    if (e.target.closest('a[href^="#"]')) {
      toggle(false);
      return;
    }
    const open = e.target.closest("[data-open]");
    if (open) {
      dispatchEvent(new CustomEvent("burgers:open", { detail: open.dataset.open }));
      return;
    }
    const category = e.target.closest("[data-category]");
    if (category) {
      toggle(false);
      dispatchEvent(new CustomEvent("burgers:category", { detail: category.dataset.category }));
      return;
    }
    const show = e.target.closest("[data-search]");
    if (show) {
      toggle(false);
      dispatchEvent(new CustomEvent("burgers:search", { detail: show.dataset.search }));
    }
  });

  addMessage(
    "bot",
    `<p>היי! אני <strong>בורגר-בוט</strong> 🍔</p>
     <p>אפשר לשאול אותי על העמוד, על המבורגרים, לבקש שאמצא ואזמין לכם שולחן, או לבקש המלצה בכל מקום בעולם. קודם אבדוק בכל ${VIDEOS.length} הסרטונים של BURGERS.IL (כולל מה שנאמר בהם), ואם הערוץ עוד לא היה שם, אחפש ברשת ואסמן בבירור שזה מידע לא מאומת.</p>`
  );
}

function toggle(open) {
  els.panel.hidden = !open;
  els.fab.setAttribute("aria-expanded", String(open));
  els.fab.classList.toggle("is-open", open);
  if (open) els.input.focus();
  else els.fab.focus();
}

function addMessage(who, html) {
  const msg = document.createElement("div");
  msg.className = `chat-msg chat-msg--${who}`;
  msg.innerHTML = html;
  els.log.appendChild(msg);
  els.log.scrollTop = els.log.scrollHeight;
  return msg;
}

function typing() {
  return addMessage("bot", `<span class="chat-typing" aria-label="מחפש…"><i></i><i></i><i></i></span>`);
}

function videoCard(v) {
  const reel = v.reel || {};
  const metric = reel.views ? `▶ ${compact.format(reel.views)}` : reel.likes ? `❤️ ${compact.format(reel.likes)}` : "";
  const badge = reel.series?.kind === "day" ? `יום ${reel.series.n}${reel.series.of ? `/${reel.series.of}` : ""}` : "";
  return `
    <button type="button" class="chat-card" data-open="${esc(v.id)}">
      <img src="${esc(reel.poster || "")}" alt="" loading="lazy" decoding="async" />
      <span class="chat-card-body">
        <strong>${esc(v.name)}</strong>
        <small>📍 ${esc(v.city || v.regionLabel)}${metric ? ` · ${metric}` : ""}${badge ? ` · ${badge}` : ""}</small>
        <span class="chat-card-cta">▶ צפו בטיזר</span>
      </span>
    </button>`;
}

function verifiedReply(q, videos, total, cities = q.place ? [q.place.city] : []) {
  const where = cities.length ? ` ${joinHe(cities.map((c) => `ב${esc(c)}`))}` : "";
  const top = videos.map(videoCard).join("");
  // "Show all on the site" searches one phrase, so it only makes sense for a single place.
  const more = total > MAX_LOCAL && cities.length < 2 ? `<button type="button" class="chat-link" data-search="${esc(q.text)}">הצג את כל ${total} התוצאות באתר ←</button>` : "";
  return `
    <p class="chat-verified">✅ נבדק ע״י BURGERS.IL</p>
    <p>מצאתי ${total === 1 ? "סרטון אחד" : `${total} סרטונים`} של הערוץ${where}:</p>
    <div class="chat-cards">${top}</div>${more}`;
}

const WEB_WARNING = `
    <div class="chat-warning" role="note">
      <strong>⚠️ מידע זה לא אומת על ידי חבר המושבעים של הבורגריסטים</strong>
      <span>BURGERS.IL עוד לא ביקרו כאן. הרשימה נלקחה מנתוני מפה פתוחים (OpenStreetMap) ויכולה להיות חלקית או לא עדכנית.</span>
    </div>`;

function webItemsHtml(items) {
  return items
    .map(
      (it) => `
      <li class="chat-web-item">
        <strong>${esc(it.name)}</strong>${it.nameEn ? ` <span dir="ltr" class="chat-web-en">${esc(it.nameEn)}</span>` : ""}
        ${it.chain ? `<span class="chat-web-chain">רשת</span>` : ""}
        <small>${esc([it.street, it.city].filter(Boolean).join(", "))}</small>
        <span class="chat-web-links">
          <a href="${link(it.maps)}" target="_blank" rel="noopener noreferrer">מפה</a>
          ${it.website ? `<a href="${link(it.website)}" target="_blank" rel="noopener noreferrer">אתר</a>` : ""}
          ${it.osm ? `<a href="${link(it.osm)}" target="_blank" rel="noopener noreferrer">OSM</a>` : ""}
        </span>
      </li>`
    )
    .join("");
}

/** Several cities asked at once: one list per city under a single warning. `parts`: [{ city, web }]. */
function webMultiReply(parts, hasLocal) {
  const names = parts.map((p) => p.city);
  const google = `https://www.google.com/search?q=${encodeURIComponent(`best burger ${names.join(" ")}`)}`;
  const intro = hasLocal
    ? `${joinHe(names.map((n) => `ב${esc(n)}`))} עוד אין סרטון של BURGERS.IL, אז חיפשתי ברשת:`
    : `BURGERS.IL עוד לא סיקרו ${joinHe(names.map((n) => `את ${esc(n)}`))}, אז חיפשתי ברשת:`;
  const sections = parts
    .map(
      ({ city, web }) => `
      <p class="chat-web-city"><strong>${esc(city)}</strong></p>
      ${web.items?.length ? `<ol class="chat-web">${webItemsHtml(web.items)}</ol>` : `<p class="chat-hint">לא מצאתי ב${esc(city)} המבורגריות בנתוני המפה הפתוחים.</p>`}`
    )
    .join("");
  return `
    <p>${intro}</p>
    ${WEB_WARNING}
    ${sections}
    <a class="chat-link" href="${google}" target="_blank" rel="noopener noreferrer">עוד תוצאות בגוגל ←</a>
    <p class="chat-hint">היו שם? שלחו המלצה ל-<a href="https://www.instagram.com/burgers.il/" target="_blank" rel="noopener noreferrer" dir="ltr">@burgers.il</a> 🍔</p>`;
}

function webReply(q, placeName, web) {
  const google = `https://www.google.com/search?q=${encodeURIComponent(`best burger ${q.place?.raw || placeName}`)}`;
  const warning = WEB_WARNING;
  if (!web.items.length) {
    return `
      <p>לא מצאתי אצל BURGERS.IL סרטון ${q.place ? `מ${esc(q.place.city)}` : "על זה"}, וגם בנתוני המפה הפתוחים אין המבורגריות מתויגות באזור.</p>
      ${warning}
      <a class="chat-link" href="${google}" target="_blank" rel="noopener noreferrer">חפשו בגוגל ←</a>`;
  }
  const list = web.items
    .map(
      (it) => `
      <li class="chat-web-item">
        <strong>${esc(it.name)}</strong>${it.nameEn ? ` <span dir="ltr" class="chat-web-en">${esc(it.nameEn)}</span>` : ""}
        ${it.chain ? `<span class="chat-web-chain">רשת</span>` : ""}
        <small>${esc([it.street, it.city].filter(Boolean).join(", "))}</small>
        <span class="chat-web-links">
          <a href="${link(it.maps)}" target="_blank" rel="noopener noreferrer">מפה</a>
          ${it.website ? `<a href="${link(it.website)}" target="_blank" rel="noopener noreferrer">אתר</a>` : ""}
          ${it.osm ? `<a href="${link(it.osm)}" target="_blank" rel="noopener noreferrer">OSM</a>` : ""}
        </span>
      </li>`
    )
    .join("");
  return `
    <p>BURGERS.IL עוד לא סיקרו ${q.place ? `את ${esc(q.place.city)}` : "את המקום הזה"}, אז חיפשתי ברשת${web.viaCity ? `, ב${esc(web.viaCity)}` : web.place ? ` (${esc(web.place)})` : ""}:</p>
    ${warning}
    <ol class="chat-web">${list}</ol>
    <a class="chat-link" href="${google}" target="_blank" rel="noopener noreferrer">עוד תוצאות בגוגל ←</a>
    <p class="chat-hint">היו שם? שלחו המלצה ל-<a href="https://www.instagram.com/burgers.il/" target="_blank" rel="noopener noreferrer" dir="ltr">@burgers.il</a> 🍔</p>`;
}

/** Polite "not my field" answer for questions unrelated to burgers, the channel's videos or the site. */
function offTopicReply(text) {
  return `
    <p>🙈 על זה אין לי אפשרות לעזור. אני <strong>בורגר-בוט</strong>, ואני יודע לענות רק על <strong>המבורגרים</strong>, על <strong>הסרטונים של BURGERS.IL</strong> ועל <strong>האתר</strong>.</p>
    <p>אפשר לשאול אותי למשל: <em>״סמאש בחיפה״</em>, <em>״מה אתה חושב על דיקסי?״</em>, <em>״מה ההבדל בין סמאש לרגיל?״</em> או <em>״מה אפשר לעשות באתר?״</em></p>
    <p class="chat-hint">אם ״${esc(text.slice(0, 40))}״ זה שם של מסעדה, שאלו ״מה אתה חושב על …?״ ואבדוק אם יש עליה סרטון.</p>`;
}

const MAX_OPINION_VIDEOS = 3;
/** "Burger-meter": the video's overall impression as 1–5 burgers. */
const BURGER_METER = { great: 5, good: 4, mixed: 3, bad: 2 };

function summaryHtml(video) {
  const s = summarizeVideo(video, rawIndex[video.id]);
  const facts = [
    s.ordered && `<li><strong>מה הוזמן:</strong> ״${esc(s.ordered)}״</li>`,
    s.price && `<li><strong>מחיר הארוחה:</strong> ${s.price} ₪</li>`,
    s.scores.length && `<li><strong>ציונים בסרטון:</strong> ${s.scores.map((n) => `${n}/10`).join(" · ")}</li>`,
    ...s.quotes.map((q) => `<li class="chat-quote">״${esc(q)}״</li>`)
  ].filter(Boolean);
  const date = video.reel?.uploadDate ? new Intl.DateTimeFormat("he-IL", { month: "long", year: "numeric" }).format(new Date(video.reel.uploadDate)) : "";
  return `
    <div class="chat-opinion">
      ${videoCard(video)}
      <p class="chat-meter" aria-label="מד בורגרים: ${BURGER_METER[s.verdict.cls]} מתוך 5">${"🍔".repeat(BURGER_METER[s.verdict.cls])}<span>${"🍔".repeat(5 - BURGER_METER[s.verdict.cls])}</span></p>
      <p class="chat-verdict chat-verdict--${s.verdict.cls}">${s.verdict.icon} הרושם בסרטון: <strong>${s.verdict.label}</strong>${date ? ` <small>(${date})</small>` : ""}</p>
      ${s.bottom ? `<p class="chat-bottom-line"><strong>השורה התחתונה:</strong> ״${esc(s.bottom)}״</p>` : ""}
      ${facts.length ? `<ul class="chat-facts">${facts.join("")}</ul>` : ""}
      ${s.hasSpeech ? "" : `<p class="chat-hint">בסרטון הזה כמעט אין דיבור, אז הסיכום מבוסס בעיקר על הכיתוב.</p>`}
    </div>`;
}

async function opinionReply(subject, pin) {
  const videos = byIds(await pin("videos", () => findPlaceVideos(VIDEOS, subject).map((v) => v.id)));
  if (videos.length) {
    const shown = videos.slice(0, MAX_OPINION_VIDEOS);
    const name = esc(videos[0].name.split(" — ")[0]);
    return `
      <p class="chat-verified">✅ נבדק ע״י BURGERS.IL</p>
      <p>🎬 צפיתי ב${videos.length === 1 ? "סרטון" : `-${videos.length} הסרטונים`} של BURGERS.IL על <strong>${name}</strong>${videos.length > shown.length ? ` (הנה ${shown.length} האחרונים)` : ""}. זה מה שנאמר שם:</p>
      ${shown.map(summaryHtml).join("")}
      ${videos.length > shown.length ? `<button type="button" class="chat-link" data-search="${esc(subject)}">לכל ${videos.length} הסרטונים ←</button>` : ""}
      <p class="chat-hint">הסיכום נבנה ממה שנאמר ונכתב בסרטון עצמו. הדעה המלאה, עם הטעם והצליל, בסרטון באינסטגרם 😉</p>`;
  }
  // Never covered by the channel: say so plainly, then look the place up on the web (unverified).
  let web = { items: [] };
  try {
    web = await pin("place", () => searchPlaceByName(subject));
  } catch {
    // offline / rate-limited: the Google link below still helps
  }
  const google = `https://www.google.com/search?q=${encodeURIComponent(`${subject} המבורגר ביקורות`)}`;
  const list = web.items
    .map(
      (it) => `<li class="chat-web-item"><strong>${esc(it.name)}</strong><small>${esc([it.street, it.city].filter(Boolean).join(", "))}</small>
        <span class="chat-web-links"><a href="${link(it.maps)}" target="_blank" rel="noopener noreferrer">מפה</a>${it.website ? `<a href="${link(it.website)}" target="_blank" rel="noopener noreferrer">אתר</a>` : ""}</span></li>`
    )
    .join("");
  if (!web.items.length && !FOOD_RE.test(subject) && !VIDEO_RE.test(subject)) {
    // Not a place the channel or the map knows, and not about burgers/videos: stay in scope.
    return `<p>לא מצאתי סרטון של BURGERS.IL על <strong>${esc(subject)}</strong>, וגם לא מסעדה בשם הזה.</p>
      <p>🙈 אני יודע לענות רק על <strong>המבורגרים</strong>, על <strong>הסרטונים של BURGERS.IL</strong> ועל <strong>האתר</strong>.</p>`;
  }
  if (!web.items.length) {
    const known = matchKnowledge(subject);
    if (known) return typeof known.entry.answer === "function" ? known.entry.answer(STATS) : known.entry.answer;
    const words = normalize(subject).split(" ").filter((w) => w.length > 1 && !STOPWORDS.has(w));
    const matches = words.length ? searchCatalog({ place: null, styles: [], keywords: words }).slice(0, MAX_LOCAL) : [];
    if (matches.length) {
      return `<p class="chat-verified">✅ נבדק ע״י BURGERS.IL</p><p>לא מצאתי סקירה ייעודית על <strong>${esc(subject)}</strong>, אבל הנה סרטונים שמזכירים את הנושא:</p><div class="chat-cards">${matches.map(({ entry }) => videoCard(entry.v)).join("")}</div>`;
    }
    return generalAnswer(subject, pin, {
      keywords: words,
      isVideo: VIDEO_RE.test(subject),
      intro: `<p>לא מצאתי סרטון של BURGERS.IL על <strong>${esc(subject)}</strong>, אז חיפשתי ברשת:</p>`
    });
  }
  return `
    <p>לא מצאתי סרטון של BURGERS.IL על <strong>${esc(subject)}</strong>, אז אין לי דעה מבוססת עליו 🤷‍♂️</p>
    <div class="chat-warning" role="note">
      <strong>⚠️ מידע זה לא אומת על ידי חבר המושבעים של הבורגריסטים</strong>
      <span>${list ? "מצאתי ברשת מקומות בשם הזה (OpenStreetMap). זה רק מיקום, לא ביקורת." : "גם בנתוני המפה הפתוחים לא מצאתי מקום בשם הזה."}</span>
    </div>
    ${list ? `<ol class="chat-web">${list}</ol>` : ""}
    <a class="chat-link" href="${google}" target="_blank" rel="noopener noreferrer">ביקורות בגוגל ←</a>
    <p class="chat-hint">רוצים שרועי יבדוק אותו? שלחו המלצה ל-<a href="https://www.instagram.com/burgers.il/" target="_blank" rel="noopener noreferrer" dir="ltr">@burgers.il</a> 🍔</p>`;
}

/** A specific place by name (for opinions about places the channel never visited). */
async function searchPlaceByName(name) {
  const params = new URLSearchParams({ format: "jsonv2", q: name, limit: "5", addressdetails: "1", extratags: "1", "accept-language": "he,en" });
  const found = await fetchJson(`${NOMINATIM}?${params}`);
  return {
    items: (found || [])
      .filter((p) => ["fast_food", "restaurant", "cafe", "pub", "bar", "food_court"].includes(p.type))
      .map((p) => {
        const a = p.address || {};
        return {
          name: p.name,
          city: a.city || a.town || a.village || "",
          street: [a.road, a.house_number].filter(Boolean).join(" "),
          website: p.extratags?.website || "",
          maps: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name} ${p.lat},${p.lon}`)}`
        };
      })
  };
}

/* ---------- finding and booking a table (table.js) ---------- */

function askDetails(msg, request, intro) {
  msg.innerHTML = `<p>${intro}</p>`;
  msg.appendChild(requestForm(request, (text) => ask(text)));
}

/** One proposal at a time: "shall I book there?", yes, or the next place. */
function proposeTables(msg, found, request) {
  const { list } = found;
  const style = request.style === "any" ? "" : ` (${BURGER_STYLES[request.style]})`;
  let at = 0;
  const box = document.createElement("div");
  msg.innerHTML = `<p>🍽️ ${esc(summary(request))}${style}</p>`;
  msg.appendChild(box);
  function paint(focus) {
    const item = list[at];
    const videos = byIds(item.ids);
    const act = booking(item, request);
    const where = [item.address || item.city, item.far ? `${item.far} ק״מ ממך` : item.local ? "" : `לא ב${request.where}, אבל קרוב`].filter(Boolean).join(" · ");
    const verdict = videos[0] && summarizeVideo(videos[0], rawIndex[videos[0].id]).verdict;
    const unsure = request.style === "smash" && !videos.length ? " אני גם לא יודע אם יש שם סמאש." : "";
    box.innerHTML = `
      ${videos.length ? `<p class="chat-verified">✅ נבדק ע״י BURGERS.IL</p>` : `<div class="chat-warning" role="note"><strong>⚠️ מידע זה לא אומת על ידי חבר המושבעים של הבורגריסטים</strong><span>BURGERS.IL עוד לא ביקרו כאן. המקום נמצא ב-Tabit.${unsure}</span></div>`}
      <p class="tb-ask" tabindex="-1">${act.none ? `מה דעתכם על <strong><bdi>${esc(item.name)}</bdi></strong>?` : `להזמין לכם שולחן ב<strong>״<bdi>${esc(item.name)}</bdi>״</strong>?`}</p>
      <p class="tb-where">📍 ${esc(where)}</p>
      ${verdict ? `<p>${verdict.icon} הרושם בסרטון: <strong>${verdict.label}</strong></p>` : ""}
      ${videos.length ? `<div class="chat-cards">${videoCard(videos[0])}</div>` : ""}
      <div class="tb-acts">
        <a class="tb-yes" href="${esc(act.href)}"${act.call ? "" : ` target="_blank" rel="noopener noreferrer"`}>${esc(act.label)}</a>
        ${list.length > 1 ? `<button type="button" class="tb-next">${at + 1 < list.length ? "מקום אחר" : "חזרה לראשון"}</button>` : ""}
        <button type="button" class="tb-edit">שינוי פרטים</button>
      </div>
      <p class="chat-hint">${act.note}${list.length > 1 ? ` (הצעה ${at + 1} מתוך ${list.length})` : ""}</p>`;
    box.querySelector(".tb-next")?.addEventListener("click", () => {
      at = (at + 1) % list.length;
      paint(true);
    });
    box.querySelector(".tb-edit").addEventListener("click", () => {
      askDetails(addMessage("bot", ""), request, "מה לשנות?");
      els.log.scrollTop = els.log.scrollHeight;
    });
    if (focus) box.querySelector(".tb-ask").focus({ preventScroll: true });
  }
  paint(false);
}

/** → true when the answer can be copied (a form or an error cannot). */
async function tableReply(msg, text, city, pin) {
  const request = await pin("request", () => readRequest(text, city));
  if (request.where && !inIsrael(request)) {
    askDetails(msg, { ...request, where: "" }, `אני יודע להזמין שולחן רק בישראל, ולא ב${esc(request.where)}. איפה בארץ?`);
    return false;
  }
  if (!isWhole(request)) {
    askDetails(msg, request, "בשמחה! כמה פרטים ואני מחפש לכם שולחן:");
    return false;
  }
  if (!Object.hasOwn(BURGER_STYLES, request.style)) throw new Error("style");
  const found = await pin("table", async () => {
    if (isPast(request)) return { error: "past" };
    const result = await findTables(request);
    if (result.offline) throw new Error("offline");
    return result;
  });
  if (found.error || !found.list.length) {
    const why = {
      past: "השעה הזאת כבר עברה. מתי נוח לכם?",
      location: "לא קיבלתי גישה למיקום. אפשר לאשר אותו בדפדפן, או לבחור עיר:"
    }[found.error];
    askDetails(msg, { ...request, where: found.error === "location" ? "תל אביב" : request.where, ...(found.error === "past" && { day: "", hour: "" }) }, why || `לא מצאתי באזור מקום שמתאים${request.style === "any" ? "" : ` לסגנון ״${BURGER_STYLES[request.style]}״`}. אפשר לשנות עיר או סגנון:`);
    return false;
  }
  await indexReady;
  proposeTables(msg, found, request);
  return true;
}

/* ---------- copying an answer: its beginning, and a link to this very conversation ---------- */

/**
 * The conversation so far: { q, pins, done }. `pins` holds what was looked up for an answer (video ids, web results),
 * so a saved conversation shows the same answers later, without searching again.
 */
const turns = [];
const MAX_TURNS = 20;
const VIDEO_BY_ID = new Map(VIDEOS.map((v) => [v.id, v]));
const byIds = (ids) => ids.map((id) => VIDEO_BY_ID.get(id)).filter(Boolean);

const COPY_ITEMS = 3;
const line = (el) => (el?.innerText || "").replace(/\s+/g, " ").trim();

/** Saves the conversation up to this answer on the server (reviews/worker.js); its address opens it again. */
async function chatLink(turn) {
  const upTo = turns.slice(0, turns.indexOf(turn) + 1).filter((t) => t.done).slice(-MAX_TURNS);
  const res = await fetch(`${API}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ turns: upTo.map(({ q, pins }) => ({ q, pins })) }),
    signal: AbortSignal.timeout(4000) // the browser only lets us copy for a few seconds after the click
  });
  if (!res.ok) throw new Error(`chat: ${res.status}`);
  return `${location.origin}${location.pathname}#chat=${(await res.json()).id}`;
}

/** Safari only allows copying something that is still on its way when it is handed over as a promise. */
async function copyLater(promise) {
  if (window.ClipboardItem && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": promise.then((t) => new Blob([t], { type: "text/plain" })) })]);
      return;
    } catch {
      /* older browsers: the plain way below */
    }
  }
  await navigator.clipboard.writeText(await promise);
}

function copyTextOf(msg, question) {
  const items = [...msg.querySelectorAll(".chat-web-item, .chat-card")].map((el) => {
    const where = line(el.querySelector("small")).split(" · ")[0].replace("📍", "").trim();
    return [line(el.querySelector("strong")), where].filter(Boolean).join(" · ");
  });
  const parts = [`🍔 שאלתי את בורגר-בוט של BURGERS.IL: ״${question}״`];
  const proposal = msg.querySelector(".tb-ask strong");
  if (proposal) parts.push([line(msg.querySelector("p")), `${line(proposal)} · ${line(msg.querySelector(".tb-where")).replace("📍", "").trim()}`].join("\n"));
  else if (items.length) {
    parts.push(items.slice(0, COPY_ITEMS).map((t, i) => (items.length > 1 ? `${i + 1}. ${t}` : t)).join("\n"));
    const verdict = line(msg.querySelector(".chat-verdict"));
    if (verdict) parts.push(verdict);
  } else {
    const text = [...msg.querySelectorAll("p, li")].filter((el) => !el.closest(".chat-warning")).map(line).filter(Boolean).join(" ");
    parts.push(text.length > 160 ? `${text.slice(0, 160).replace(/\s+\S*$/, "")}…` : text);
  }
  if (msg.querySelector(".chat-warning")) parts.push("⚠️ לא אומת על ידי חבר המושבעים של הבורגריסטים");
  parts.push("השיחה המלאה באתר:");
  return parts.join("\n\n");
}

function addCopy(msg, turn) {
  const text = copyTextOf(msg, turn.q);
  const name = "העתקת השיחה";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "chat-copy";
  btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5" stroke="currentColor" stroke-width="2"/><path d="M5 15H4.5C3.12 15 2 13.88 2 12.5V4.5C2 3.12 3.12 2 4.5 2H12.5C13.88 2 15 3.12 15 4.5V5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span role="status">${name}</span>`;
  const label = btn.querySelector("span");
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    label.textContent = "מכין קישור…";
    const saved = chatLink(turn);
    try {
      await copyLater(saved.then((url) => `${text}\n${url}`));
      label.textContent = "הועתק ✓ כל מי שיקבל את הקישור יראה את השיחה";
    } catch {
      label.textContent = await saved.then(
        () => "ההעתקה נחסמה בדפדפן",
        () => "לא הצלחנו ליצור קישור. נסו שוב בעוד רגע"
      );
    }
    btn.disabled = false;
    setTimeout(() => (label.textContent = name), 4000);
  });
  msg.appendChild(btn);
}

let lastPlaces = [];

/** `saved`: the pins of a turn from a copied conversation; the view then starts at the question, not at the answer's end. */
async function ask(text, saved = null) {
  const shared = Boolean(saved);
  const turn = { q: text, pins: {}, done: false };
  turns.push(turn);
  const pin = async (key, find) => (turn.pins[key] = saved?.[key] ?? (await find()) ?? null);
  els.input.value = "";
  const mine = addMessage("user", `<p dir="auto">${esc(text)}</p>`);
  const q = understand(text);
  let failed = false;
  const isBurgerOrVideo = Boolean(q.styles.length || FOOD_RE.test(text) || VIDEO_RE.test(text));
  const nonFoodQuestion = !isBurgerOrVideo && NON_FOOD_Q.test(text.trim());
  const isFollowUp =
    /^\s*(ו|ומה|ואם|ויש|ומה עם|מה עם|גם|שם|ו?ב?אזור|and)\b/.test(text) ||
    (q.styles.length && !q.keywords.length && text.trim().split(/\s+/).length <= 2 && !q.styles.includes("חו״ל"));
  // Follow-ups like "ומה עם כשר?" or "וכשר?" keep the place from the previous on-topic question.
  if (!q.place && lastPlaces.length && isFollowUp) {
    q.places = lastPlaces;
    q.place = lastPlaces[0];
  }
  if (q.places.length && !nonFoodQuestion) lastPlaces = q.places;
  const wait = typing();
  const explain = EXPLAIN_RE.test(text.trim());
  try {
    if (saved?.request || wantsTable(text)) {
      failed = !(await tableReply(wait, text, q.place?.city, pin));
      return;
    }
    const subject = detectOpinion(text);
    if (subject) {
      await indexReady;
      wait.innerHTML = await opinionReply(subject, pin);
      return;
    }

    const known = matchKnowledge(text);
    const isAboutPage = known && (known.entry.weight ?? 1) >= 1;
    if (known && (explain || (isAboutPage && !q.place) || (!q.place && !q.keywords.length && !q.styles.length))) {
      wait.innerHTML = typeof known.entry.answer === "function" ? known.entry.answer(STATS) : known.entry.answer;
      return;
    }
    const chainHit = matchChainScore(text);
    if (chainHit) {
      const { chain, rank, scoredCount } = chainHit;
      const ep = chain.episode ? VIDEO_BY_ID.get(chain.episode) : null;
      const older = ep ? [] : VIDEOS.filter((v) => v.reel?.teaser && chain.match.test(v.name)).slice(0, 3);
      const cards = ep ? [ep] : older;
      const status =
        chain.score != null
          ? `<p class="chat-verified">✅ נבדק ע״י BURGERS.IL</p><p>🍔 בדירוג הרשתות: <strong>${esc(chain.name)}</strong> קיבלה ציון <strong>${chain.score}/10</strong> (מקום ${rank} מתוך ${scoredCount} שנבדקו עד עכשיו).</p>`
          : `<p>🍔 <strong>${esc(chain.name)}</strong> היא אחת מ-13 הרשתות באתגר ״דירוג הרשתות״, והפרק שלה עוד לא עלה (או שעוד לא הוזן לו ציון).</p>`;
      wait.innerHTML = `${status}${cards.length ? `<div class="chat-cards">${cards.map(videoCard).join("")}</div>` : ""}<p><a class="chat-link" href="#chains">לטבלת דירוג הרשתות ←</a></p>`;
      return;
    }
    if (q.wants.greeting || q.wants.help) {
      wait.innerHTML = `<p>אפשר לשאול אותי <strong>על העמוד</strong> (״מי מאחורי העמוד?״, ״כמה סרטונים יש?״, ״מה זו סדרת 30 הימים?״), <strong>על המבורגרים</strong> (״מה ההבדל בין סמאש לרגיל?״, ״איזו מידת עשייה?״) או <strong>לבקש המלצה</strong>. למשל: <em>״סמאש בחיפה״</em>, <em>״שולחן ל-4 בתל אביב מחר ב-20:00״</em>, <em>״המבורגר כשר בירושלים״</em> או <em>״המבורגר מומלץ ביפן״</em>. אפשר גם לשאול על שם של מקום.</p>`;
      return;
    }
    const wantsOldest =
      VIDEO_RE.test(text) &&
      /הראשון|הכי ישן|ישנים|התחלה|oldest|first/i.test(text) &&
      q.keywords.every((w) => /^(?:ה?ראשונ|ה?ישנ|ה?התחל|oldest|first)/.test(w));
    if ((wantsOldest || ((q.wants.popular || q.wants.newest) && !q.keywords.length)) && !q.place && !q.styles.length) {
      const list = byIds(await pin("top", () => [...VIDEOS]
        .filter((v) => !v.categories.includes("לא רק המבורגרים") && v.named)
        .sort((a, b) =>
          q.wants.popular
            ? (b.reel?.views || 0) - (a.reel?.views || 0)
            : wantsOldest
              ? (a.reel?.uploadDate || "").localeCompare(b.reel?.uploadDate || "")
              : (b.reel?.uploadDate || "").localeCompare(a.reel?.uploadDate || "")
        )
        .slice(0, MAX_LOCAL)
        .map((v) => v.id)));
      const heading = q.wants.popular ? "הסרטונים הכי נצפים בערוץ" : wantsOldest ? "הסרטונים הראשונים בערוץ" : "הסרטונים החדשים בערוץ";
      wait.innerHTML = `<p class="chat-verified">✅ נבדק ע״י BURGERS.IL</p><p>${heading}:</p><div class="chat-cards">${list.map(videoCard).join("")}</div>`;
      return;
    }

    await indexReady;
    const onTopic = Boolean(q.place || isBurgerOrVideo);
    if (isBurgerOrVideo && FACT_Q.test(text.trim()) && !q.place && !VIDEO_RE.test(text)) {
      wait.innerHTML = await generalAnswer(text, pin, { keywords: q.keywords, explain: true });
      return;
    }
    const many = q.places.length > 1; // "אשדוד אשקלון": look in each city, not just the first
    const found = await pin("hits", () => {
      const allowByTopic = isBurgerOrVideo || (Boolean(q.place) && !nonFoodQuestion);
      const keep = ({ entry }) => allowByTopic || (q.keywords.length && q.keywords.every((w) => hasWord(entry.name, w)));
      const groups = many ? q.places : [q.place];
      let perPlace = groups.map((p) => searchCatalog({ ...q, place: p }).filter(keep));
      // If multi-word search is too strict, relax to matching any keyword while keeping the place & style.
      if (perPlace.every((l) => !l.length) && q.keywords.length > 1 && allowByTopic && !FACT_Q.test(text.trim())) {
        perPlace = groups.map((p) => searchCatalog({ ...q, place: p }, { anyKeyword: true }).filter(keep));
      }
      // Take turns between the cities, so one big city does not push the other out of the answer.
      const merged = [];
      const seen = new Set();
      for (let i = 0; perPlace.some((l) => i < l.length); i++) {
        for (const l of perPlace) {
          if (l[i] && !seen.has(l[i].entry.v.id)) {
            seen.add(l[i].entry.v.id);
            merged.push(l[i]);
          }
        }
      }
      return {
        ids: merged.slice(0, many ? MAX_LOCAL + 3 : MAX_LOCAL).map(({ entry }) => entry.v.id),
        total: merged.length,
        ...(many && {
          cities: groups.filter((_, i) => perPlace[i].length).map((p) => p.city),
          missing: groups.filter((_, i) => !perPlace[i].length).map((p) => p.city)
        })
      };
    });
    const missing = found.missing || [];
    const local = found.total ? verifiedReply(q, byIds(found.ids), Number(found.total), found.cities || (q.place ? [q.place.city] : [])) : "";
    // Off-topic words can still appear somewhere in 900 transcripts; without a food/place cue,
    // only trust matches on a place's own name ("ויטרינה", "דיקסי").
    if (found.total && !missing.length) {
      wait.innerHTML = local;
      return;
    }

    if (!onTopic || nonFoodQuestion) {
      wait.innerHTML = offTopicReply(text);
      return;
    }

    if (!q.place) {
      // Burger or video question with no matching video: look it up in Wikipedia / OpenStreetMap + Google.
      wait.innerHTML = await generalAnswer(text, pin, { keywords: q.keywords, explain, isVideo: VIDEO_RE.test(text) });
      return;
    }

    if (many) {
      // Cities the channel never visited (or all of them) are looked up on the web, one by one.
      const names = missing.length ? missing : q.places.map((p) => p.city);
      wait.innerHTML = `${local}<p>בודק ברשת ${joinHe(names.map((n) => `ב${esc(n)}`))}…</p>`;
      wait.appendChild(typing());
      const web = await pin("web", async () => {
        const parts = [];
        for (const city of names) parts.push({ city, web: await searchWeb(city).catch(() => null) });
        if (parts.every((p) => !p.web)) throw new Error("offline");
        return { parts: parts.map(({ city, web }) => ({ city, web: web || { items: [] } })) };
      });
      wait.innerHTML = local + webMultiReply(web.parts, Boolean(found.total));
      return;
    }

    const placeName = q.place.city;
    if (q.place && ISRAEL_REGIONS.has(q.place.region) && q.styles.length) {
      // Israel is the channel's home turf: say so before going to the web.
      wait.innerHTML = `<p>אין אצל BURGERS.IL סרטון ${esc(q.styles.join(" + "))} ב${esc(q.place.city)}, בודק ברשת…</p>`;
      wait.appendChild(typing());
    }
    const web = await pin("web", () => searchWeb(placeName));
    wait.innerHTML = webReply(q, placeName, web);
  } catch {
    failed = true;
    wait.innerHTML = `<p>החיפוש ברשת לא הצליח כרגע (אולי אין חיבור). נסו שוב בעוד רגע, או <a href="https://www.google.com/search?q=${encodeURIComponent(`best burger ${text}`)}" target="_blank" rel="noopener noreferrer">חפשו בגוגל</a>.</p>`;
  } finally {
    turn.done = !failed;
    if (turn.done) addCopy(wait, turn);
    if (shared) els.log.scrollTop += mine.getBoundingClientRect().top - els.log.getBoundingClientRect().top - 12;
    else els.log.scrollTop = els.log.scrollHeight;
  }
}

buildUi();

/** #chat=<id>: a copied conversation. #ask=<question>: links copied before conversations were saved. */
async function fromLink() {
  const [, kind, value] = /^#(chat|ask)=(.+)$/.exec(location.hash) || [];
  if (!kind) return;
  history.replaceState(null, "", `${location.pathname}${location.search}`);
  toggle(true);
  if (kind === "ask") {
    try {
      ask(decodeURIComponent(value).trim().slice(0, 200), {});
    } catch {
      /* a cut link */
    }
    return;
  }
  const wait = typing();
  try {
    const res = await fetch(`${API}/chat?id=${encodeURIComponent(value)}`, { signal: AbortSignal.timeout(12000) });
    if (res.status === 404) {
      wait.innerHTML = "<p>השיחה הזאת כבר לא שמורה. אפשר לשאול אותי מחדש 🍔</p>";
      return;
    }
    const data = await res.json();
    wait.innerHTML = "<p>💬 זאת שיחה ששיתפו איתכם. אפשר להמשיך אותה מכאן.</p>";
    for (const t of data.turns) await ask(String(t.q), t.pins || {});
  } catch {
    wait.innerHTML = "<p>לא הצלחנו לטעון את השיחה. בדקו את החיבור ופתחו את הקישור שוב.</p>";
  }
}
fromLink();
addEventListener("hashchange", fromLink);

// Exposed for console checks / tests.
window.__burgerBot = { understand, searchCatalog: (t) => indexReady.then(() => searchCatalog(understand(t))), searchWeb };
