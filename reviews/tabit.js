/**
 * How each burger place takes table bookings, from Tabit's public restaurant search (an undocumented address of its
 * site: it may change, and the bot then offers places without booking). Nothing is booked here: the visitor confirms
 * on Tabit, on the restaurant's site or by phone.
 */
const SEARCH = "https://bridge.tabit.cloud/organizations/search";
const NEAR = 12000; // metres
const MAX_MORE = 5;

const normalize = (s) =>
  String(s || "").toLowerCase().replace(/[\u0591-\u05c7\u200e\u200f\u202a-\u202e'’׳`"״]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
// Words many places share: they do not make two names the same.
const FILLER = new Set("מסעדת מסעדה המבורגר ההמבורגר המבורגרים בורגר בורגרים סניף כשר בר גריל דיינר של תל אביב חיפה ירושלים the burger burgers bar restaurant grill diner".split(" "));
const words = (s) => normalize(s).split(" ").filter((w) => w.length > 1);

export function sameName(a, b) {
  const x = words(a);
  const y = words(b);
  if (x.join("") === y.join("")) return x.length > 0;
  return x.some((w) => !FILLER.has(w) && y.includes(w));
}

export function meters(a, b) {
  const r = Math.PI / 180;
  return Math.round(Math.hypot((b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r), (b.lat - a.lat) * r) * 6371000);
}

async function find(q, at) {
  const params = new URLSearchParams({ q, lat: at.lat, lng: at.lng });
  const res = await fetch(`${SEARCH}?${params}`, { headers: { "Accept-Language": "he" }, signal: AbortSignal.timeout(7000), cf: { cacheTtl: 3600, cacheEverything: true } });
  if (!res.ok) throw new Error(`tabit ${res.status}`);
  return (await res.json()).organizations || [];
}

export function readPlace(o, here) {
  const at = { lat: o.location?.lat, lng: o.location?.lng };
  if (typeof at.lat !== "number" || typeof at.lng !== "number" || o.softDeleted || o.trainingMode) return null;
  const { method, methodValue } = o.reservation || {};
  const phone = [methodValue, o.phone].find((p) => /^[*\d][\d\- ]{2,}$/.test(p || "")) || "";
  let book = null;
  if (method === "onlineBooking" && /^[a-f\d]{24}$/.test(o._id)) book = { kind: "tabit", org: o._id };
  else if (method === "url" && /^https:\/\//.test(methodValue || "")) book = { kind: "url", url: methodValue };
  else if (method === "phone" && phone) book = { kind: "phone", phone };
  return { id: o._id, name: String(o.name || "").trim(), names: [o.name, ...(o.aliases || [])], city: o.city || "", address: o.address || "", ...at, book, meters: meters(here, at) };
}

/** The place on Tabit, preferring a branch entry that takes bookings; null when it is not there. */
export async function booksAt(p) {
  // The second try has no quote marks: "צ׳נטרו" is not found under every way of writing it.
  for (const q of new Set([p.name, normalize(p.name)])) {
    const found = (await find(q, p)).map((o) => readPlace(o, p)).filter((t) => t && t.meters <= (p.approx ? 6000 : 300) && sameName(p.name, t.name));
    if (found.length) return found.sort((a, b) => Boolean(b.book) - Boolean(a.book) || a.meters - b.meters)[0];
  }
  return null;
}

/** places: [{name, lat, lng, approx}] → for each, its booking or null; and other bookable burger places around. */
export async function tables(places, here) {
  const own = await Promise.all(places.map((p) => booksAt(p).catch(() => null)));
  const known = new Set(own.filter(Boolean).map((t) => t.id));
  const around = (await find("המבורגר", here).catch(() => []))
    .map((o) => readPlace(o, here))
    .filter((t) => t?.book && t.city && t.meters <= NEAR && !known.has(t.id) && t.names.some((n) => /בורגר|burger/i.test(n || "")))
    .filter((t) => !places.some((p) => sameName(p.name, t.name) && meters(p, t) < 1000));
  const rank = { tabit: 0, url: 1, phone: 2 };
  around.sort((a, b) => rank[a.book.kind] - rank[b.book.kind] || a.meters - b.meters);
  return {
    own: own.map((t) => t?.book || null),
    more: around.slice(0, MAX_MORE).map(({ name, city, address, lat, lng, book }) => ({ name, city, address, lat, lng, book }))
  };
}
