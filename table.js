/**
 * "למצוא ולהזמין שולחן": the bot's table finder. It understands "שולחן ל-4 בחיפה, סמאש, מחר ב-20:00", or shows a short
 * form for what is missing; picks places the channel visited, asks reviews/worker.js how each takes bookings, and
 * proposes them one at a time. The booking itself is confirmed by the visitor on Tabit, on the place's site or by phone.
 */
import { VIDEOS } from "./data/videos.js";
import { BOOKABLE } from "./data/bookable.js";
import { APPROX_COORDS, EXACT_COORDS } from "./data/place-coords-extra.js";
import { PLACE_COORDS } from "./data/place-coords.js";
import { CITY_COORDS, cityKey, mapPlaces, placeCoords } from "./map-core.js";
import { API } from "./reviews.js";
import { normalize } from "./search-core.js";

const NEAR_KM = 15;
const ASK = 12; // places checked in one request
const DAYS = 21;
export const STYLES = { any: "כל סגנון", smash: "סמאש", classic: "רגיל", kosher: "כשר", vegan: "טבעוני" };
const HERE = "קרוב אליי";

const COMMON = new Set("המבורגר בורגר בורגרים בר גריל דיינר של burger bar".split(" "));
/** The same restaurant under two spellings: one address, and a name or a distinctive word in common. */
function same(a, b) {
  if (a.at.approx || b.at.approx || a.at.lat !== b.at.lat || a.at.lng !== b.at.lng) return false;
  const [x, y] = [a, b].map((p) => normalize(p.name).split(" "));
  return x.join("") === y.join("") || x.some((w) => w.length > 1 && !COMMON.has(w) && y.includes(w));
}

const isBurger = (v) => !v.categories.includes("לא רק המבורגרים");
const ALL = mapPlaces(VIDEOS);
/** A steak video at one Agadir does not make it less of a burger place: another branch's burger video counts. */
const BURGER_NAMES = new Set(ALL.filter((p) => p.videos.some(isBurger)).map((p) => p.name));

const PLACES = ALL
  .filter((p) => !p.abroad)
  .map((p) => {
    const burgers = p.videos.filter(isBurger);
    const videos = burgers.length || !BURGER_NAMES.has(p.name) ? burgers : p.videos;
    const has = (cat, tag) => videos.some((v) => v.categories.includes(cat) || v.reel?.tags?.includes(tag));
    return {
      ...p,
      videos,
      at: placeCoords(p, { PLACE_COORDS, EXACT_COORDS, APPROX_COORDS }),
      smash: has("סמאש בורגר", "smash"),
      kosher: has("כשר", "kosher"),
      vegan: has("טבעוני / צמחוני", "vegan"),
      bookable: BOOKABLE.includes(p.query),
      views: Math.max(0, ...videos.map((v) => v.reel?.views || 0))
    };
  })
  .filter((p) => p.at && p.videos.length)
  .sort((a, b) => b.bookable - a.bookable || b.videos.length - a.videos.length)
  .filter((p, i, all) => !all.slice(0, i).some((o) => same(o, p)));

const inCity = new Map();
for (const p of PLACES) inCity.set(p.city, (inCity.get(p.city) || 0) + 1);
const CITIES = Object.keys(CITY_COORDS)
  .filter((c) => CITY_COORDS[c][0] < 33.4) // Israel only
  .sort((a, b) => (inCity.get(b) || 0) - (inCity.get(a) || 0) || a.localeCompare(b, "he"));

/* ---------- understanding ---------- */

const NUMBERS = { זוג: 2, זוגי: 2, שניים: 2, שנינו: 2, שתיים: 2, שלושה: 3, שלוש: 3, ארבעה: 4, ארבע: 4, חמישה: 5, חמש: 5, שישה: 6, שבעה: 7, שמונה: 8, תשעה: 9, עשרה: 10 };
const WEEK = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayAt = (n, now = new Date()) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);

export const wantsTable = (text) =>
  /(^|\s)[להמ]?שולחן(\s|$|[?.,!])/.test(text) ||
  /(להזמין|תזמין|תזמיני|הזמנת|לשמור|תשמור|תשמרי|לסגור|תסגור|תסגרי)( \S+)? מקום/.test(text) ||
  /(^|\s)(אנחנו|נהיה|נגיע|ל-?)\s*\d{1,2} (אנשים|איש|סועדים)/.test(text);

function readDay(text, now) {
  if (/מחרתיים/.test(text)) return iso(dayAt(2, now));
  if (/(^|\s)[לב]?מחר(\s|$|[,.?!])/.test(text)) return iso(dayAt(1, now));
  if (/היום|הערב|הלילה|עכשיו/.test(text)) return iso(now);
  const date = /(?:^|\s|ב-?)(\d{1,2})[./](\d{1,2})(?![\d:])/.exec(text);
  if (date && date[1] >= 1 && date[1] <= 31 && date[2] >= 1 && date[2] <= 12) {
    const d = new Date(now.getFullYear(), date[2] - 1, date[1]);
    if (d < dayAt(0, now)) d.setFullYear(d.getFullYear() + 1);
    return iso(d);
  }
  const week = WEEK.findIndex((w) => new RegExp(`יום ${w}(\\s|$|[,.?!])|(^|\\s)ב?${w === "שבת" || w === "שישי" ? w : "-"}(\\s|$|[,.?!])`).test(text));
  return week < 0 ? "" : iso(dayAt((week - now.getDay() + 7) % 7, now));
}

function readHour(text) {
  const clock = /(?:^|[^\d.])([01]?\d|2[0-3]):([0-5]\d)/.exec(text);
  if (clock) return `${pad(clock[1])}:${clock[2]}`;
  const plain = /(?:בשעה |(?:^|\s)ב-?\s?)(\d{1,2})(?![\d./:])(?!\s*(?:אנשים|איש|סועדים|₪|שקל))/.exec(text);
  if (!plain || plain[1] > 23) return "";
  const n = Number(plain[1]);
  return `${pad(n >= 1 && n <= 11 && !/בבוקר/.test(text) ? n + 12 : n)}:00`; // "ב-8" for a burger is the evening
}

function readPeople(text) {
  const n = /(\d{1,2})\s*(?:אנשים|איש|סועדים|חברים|חברות)/.exec(text) || /(?:שולחן|מקום|נהיה|אנחנו)\s*(?:ל-?\s?)?(\d{1,2})(?![\d:./])/.exec(text) || /(?:^|\s)ל-\s?(\d{1,2})(?![\d:./])/.exec(text);
  if (n && n[1] >= 1 && n[1] <= 20) return Number(n[1]);
  const word = Object.keys(NUMBERS).find((w) => new RegExp(`(^|\\s)ל?ה?${w}(\\s|$|[,.?!])`).test(text.replace(/יום \S+/g, " ")));
  return word ? NUMBERS[word] : 0;
}

/** city: a place the bot already recognised in the text, or null. */
export function readRequest(text, city, now = new Date()) {
  const near = /קרוב אל|לידי|באזור שלי|בסביבה שלי|איפה שאני/.test(text);
  return {
    where: near ? HERE : city ? cityKey(city) : "",
    people: readPeople(text),
    style: /סמאש|smash/i.test(text) ? "smash" : /כשר/.test(text) ? "kosher" : /טבעונ|צמחונ/.test(text) ? "vegan" : /רגיל|קלאסי/.test(text) ? "classic" : "any",
    day: readDay(text, now),
    hour: readHour(text)
  };
}

export const isWhole = (r) => Boolean(r.where && r.people && r.day && r.hour);
export const isPast = (r) => new Date(`${r.day}T${r.hour}`) < new Date();
export const inIsrael = (r) => r.where === HERE || CITIES.includes(r.where);

/** The request as a sentence: the form sends this, so a typed request and the form go the same way. */
const sentence = (r) => {
  const [, m, d] = r.day.split("-").map(Number);
  return `שולחן ל-${r.people} ${r.where === HERE ? HERE : `ב${r.where}`}${r.style === "any" ? "" : `, ${STYLES[r.style]}`}, ${d}.${m} ב-${r.hour}`;
};

const longDay = (day) => new Intl.DateTimeFormat("he-IL", { weekday: "long", day: "numeric", month: "numeric" }).format(new Date(`${day}T12:00`));
export const summary = (r) => `${r.people === 1 ? "סועד אחד" : `${r.people} סועדים`} · ${longDay(r.day)} · ${r.hour}`;

/* ---------- the form ---------- */

const opts = (list, chosen) => list.map(([v, label]) => `<option value="${v}"${String(v) === String(chosen) ? " selected" : ""}>${label}</option>`).join("");

export function requestForm(r, send) {
  const now = new Date();
  const soon = new Date(Math.ceil((now.getTime() + 45 * 60000) / 1800000) * 1800000);
  const late = soon.getDate() !== now.getDate() || soon.getHours() >= 23;
  const first = late ? 1 : 0;
  const day = r.day || iso(dayAt(first));
  const days = Array.from({ length: DAYS }, (_, i) => iso(dayAt(i + first)));
  if (!days.includes(day)) days.push(day);
  const hours = Array.from({ length: 32 }, (_, i) => `${pad(8 + (i >> 1))}:${i % 2 ? "30" : "00"}`);
  const evening = `${pad(soon.getHours())}:${pad(soon.getMinutes())}`;
  const hour = r.hour || (day === iso(now) && evening > "20:00" ? evening : "20:00");
  if (!hours.includes(hour)) hours.push(hour);
  const form = document.createElement("form");
  form.className = "tb-form";
  form.innerHTML = `
    <label><span>איפה</span><select name="where">${opts([[HERE, `📍 ${HERE}`], ...CITIES.map((c) => [c, c])], r.where || HERE)}</select></label>
    <label><span>כמה אנשים</span><select name="people">${opts(Array.from({ length: 20 }, (_, i) => [i + 1, i + 1]), r.people || 2)}</select></label>
    <label><span>איזה המבורגר</span><select name="style">${opts(Object.entries(STYLES), r.style)}</select></label>
    <label><span>מתי</span><select name="day">${opts(days.map((d) => [d, d === iso(now) ? "היום" : d === iso(dayAt(1)) ? "מחר" : longDay(d)]), day)}</select></label>
    <label><span>שעה</span><select name="hour">${opts(hours.sort().map((h) => [h, h]), hour)}</select></label>
    <button class="tb-go">חפשו לי מקום</button>`;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const next = Object.fromEntries(new FormData(form));
    if (isPast(next)) {
      form.elements.hour.setCustomValidity("השעה הזאת כבר עברה");
      form.reportValidity();
      return;
    }
    send(sentence(next));
  });
  form.addEventListener("change", () => form.elements.hour.setCustomValidity(""));
  return form;
}

/* ---------- finding ---------- */

const km = (a, b) => Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 111 * Math.cos((a.lat * Math.PI) / 180));
const locate = () =>
  new Promise((done, fail) =>
    navigator.geolocation
      ? navigator.geolocation.getCurrentPosition((p) => done({ lat: p.coords.latitude, lng: p.coords.longitude }), fail, { timeout: 12000, maximumAge: 600000 })
      : fail(new Error("no location"))
  );

/** → { list: [{ ids, name, city, address, far, at, book }] , noStyle }; `ids` is empty for places the channel never visited. */
export async function findTables(r) {
  const near = r.where === HERE;
  let here;
  if (near) {
    here = await locate().catch(() => null);
    if (!here) return { error: "location" };
  } else here = { lat: CITY_COORDS[r.where][0], lng: CITY_COORDS[r.where][1] };
  const fits = (p) => r.style === "any" || (r.style === "classic" ? !p.smash : p[r.style]);
  const around = PLACES.map((p) => ({ p, far: km(here, p.at), local: !near && p.city === r.where })).filter((x) => x.local || x.far <= NEAR_KM);
  const order = (a, b) => b.p.bookable - a.p.bookable || (near ? a.far - b.far : b.local - a.local || (a.local ? b.p.views - a.p.views : a.far - b.far));
  const chosen = around.filter((x) => fits(x.p)).sort(order).slice(0, ASK);
  const res = await fetch(`${API}/tables`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      // Rounded to about 1 km: enough to search around, not where the visitor stands.
      here: near ? { lat: Number(here.lat.toFixed(2)), lng: Number(here.lng.toFixed(2)) } : here,
      places: chosen.map(({ p }) => ({ name: p.name, lat: p.at.lat, lng: p.at.lng, approx: p.at.approx }))
    }),
    signal: AbortSignal.timeout(20000)
  }).catch(() => null);
  const data = res?.ok ? await res.json() : { own: [], more: [] };
  const mine = chosen.map((x, i) => ({
    ids: x.p.videos.map((v) => v.id).slice(0, 3),
    name: x.p.name,
    city: x.p.city,
    address: x.p.at.approx ? "" : x.p.at.address.replace(/, (\d{5,7}|ישראל)(?=,|$)/g, "").replace("תל אביב-יפו", "תל אביב"),
    far: near && !x.p.at.approx ? Math.round(x.far * 10) / 10 : 0,
    local: near || x.local,
    book: data.own[i] || null
  }));
  // Kosher or vegan can only be promised where the channel said so.
  const more = ["kosher", "vegan"].includes(r.style) ? [] : data.more.map((m) => ({ ids: [], name: m.name.split("|")[0].trim(), city: m.city, address: m.address, far: near ? Math.round(km(here, m) * 10) / 10 : 0, local: near || cityKey(m.city) === r.where, book: m.book }));
  const tier = (x) => (x.book ? (x.ids.length ? 0 : 2) + (x.local ? 0 : 1) : x.local && x.ids.length ? 4 : 5);
  const kind = { tabit: 0, url: 1, phone: 2 };
  const list = [...mine, ...more].map((x, i) => ({ x, i })).sort((a, b) => tier(a.x) - tier(b.x) || (kind[a.x.book?.kind] ?? 3) - (kind[b.x.book?.kind] ?? 3) || a.i - b.i);
  return { list: list.map(({ x }) => x).slice(0, 10), offline: !res?.ok };
}

/** What "yes" does for this place: { href, label, note }. The data may come from a saved conversation, so it is checked again. */
export function booking(item, r) {
  const b = item.book;
  if (b?.kind === "tabit" && /^[a-f\d]{24}$/.test(b.org)) {
    // The parameters Tabit's own booking page reads.
    const q = new URLSearchParams({ step: "search", orgId: b.org, timestamp: Math.floor(new Date(`${r.day}T${r.hour}`) / 1000), seats_count: r.people, locale: "he-IL" });
    return { href: `https://tabitisrael.co.il/online-reservations/create-reservation?${q}`, label: "כן, להזמין", note: "ההזמנה נפתחת ב-Tabit. שם בודקים שיש שולחן פנוי, ממלאים שם וטלפון ומאשרים. עד האישור השולחן לא שמור." };
  }
  if (b?.kind === "url" && /^https:\/\//.test(b.url)) return { href: b.url, label: "כן, לדף ההזמנה", note: "ההזמנה נעשית בדף של המסעדה. צריך לבחור שם שוב יום, שעה ומספר סועדים." };
  if (b?.kind === "phone" && /^[*\d][\d\- ]{2,}$/.test(b.phone)) return { href: `tel:${b.phone.replace(/[^\d*]/g, "")}`, label: `כן, להתקשר ${b.phone}`, note: "המקום מקבל הזמנות בטלפון.", call: true };
  return { href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name} ${item.address || item.city}`)}`, label: "לפרטי המקום ב-Google Maps", note: "לא מצאתי איך מזמינים שם שולחן מראש. ב-Google Maps יש בדרך כלל טלפון ושעות פתיחה.", none: true };
}
