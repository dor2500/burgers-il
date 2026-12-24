#!/usr/bin/env node
/**
 * Finds the map position of every place on the burger map with Google Places (Text Search, New API),
 * and stores it in data/place-coords.js so the site needs no lookups at runtime.
 *
 * Usage: node scripts/geocode-places.mjs [--retry]     (only places without a position; --retry also
 *        re-tries the ones Google did not find before)
 * Key:   GOOGLE_MAPS_KEY env var, else data/maps-config.js. The key is referrer-locked to the site,
 *        so requests carry the site's address as Referer.
 * No key (the normal case since 2026-12): OpenStreetMap's Nominatim, first with the address from the
 *        caption ("כתובת: נשר, דרך בר יהודה 147"), then with the place's name. One request a second.
 * A result is kept only if it is in the right city (≤ 25 km from the city centre, when that is known).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CITY_COORDS, mapPlaces } from "../map-core.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "data", "place-coords.js");
const MISS = join(ROOT, "data", "place-coords-missing.json");
const retry = process.argv.includes("--retry");

const { GOOGLE_MAPS_KEY: configKey } = await import(pathToFileURL(join(ROOT, "data", "maps-config.js")).href);
const key = process.env.GOOGLE_MAPS_KEY || configKey;

const { VIDEOS } = await import(pathToFileURL(join(ROOT, "data", "videos.js")).href);
const { SEARCH_INDEX } = await import(pathToFileURL(join(ROOT, "data", "search-index.js")).href);
const { EXACT_COORDS } = await import(pathToFileURL(join(ROOT, "data", "place-coords-extra.js")).href);
const { PLACE_COORDS } = await import(pathToFileURL(OUT).href);
const coords = { ...PLACE_COORDS };
const missing = new Set(existsSync(MISS) ? JSON.parse(readFileSync(MISS, "utf8")) : []);

// A whole country is too vague for a pin ("רייזינג קיינס ארה״ב" would land on an arbitrary branch).
const COUNTRY_ONLY = new Set(["ארה״ב", "קנדה", "צרפת", "איטליה", "תאילנד", "איסלנד", "סיציליה", "יוון", "גרמניה", "ספרד"]);
const pinnable = (place) => !(place.abroad && COUNTRY_ONLY.has(place.city));
/** An abroad place must resolve outside Israel; an Israeli one inside its city (checked in search). */
const plausible = (place, address) => !place.abroad || (address.includes(",") && !/ישראל|רמאללה|Israel/.test(address));

function km([a, b], [c, d]) {
  const r = Math.PI / 180;
  const h = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

async function search(place) {
  const centre = CITY_COORDS[place.city];
  const body = { textQuery: place.abroad ? place.query : `${place.query} ישראל`, languageCode: "iw", maxResultCount: 3 };
  if (centre) body.locationBias = { circle: { center: { latitude: centre[0], longitude: centre[1] }, radius: 20000 } };
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "places.location,places.formattedAddress,places.displayName",
      Referer: "https://dor2500.github.io/burgers-il/"
    },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 300)}`);
  const { places = [] } = await res.json();
  for (const r of places) {
    const at = [r.location.latitude, r.location.longitude];
    if (!plausible(place, r.formattedAddress || "")) continue;
    if (!centre || km(at, centre) <= 25) return [Number(at[0].toFixed(6)), Number(at[1].toFixed(6)), r.formattedAddress || ""];
  }
  return null;
}

async function nominatim(q, abroad) {
  await new Promise((r) => setTimeout(r, 1100)); // their usage policy: at most one request a second
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=3&accept-language=he${abroad ? "" : "&countrycodes=il"}&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { "User-Agent": "burgers-il-map/1.0" }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Nominatim ${res.status}`);
  return res.json();
}

/** The address a caption gives: "כתובת: חיפה, איינשטיין 139 📍" → "חיפה, איינשטיין 139". */
function captionAddress(place) {
  for (const v of place.videos) {
    const m = (SEARCH_INDEX[v.id]?.caption || "").match(/(?:כתובת|מיקום)\s*:\s*([^📍@#*!\n]{4,60})/u);
    if (m && /\d/.test(m[1])) return m[1].trim();
  }
  return null;
}

async function searchOsm(place) {
  const centre = CITY_COORDS[place.city];
  if (!centre) return null; // nothing to check the answer against
  const pick = (list, ok) => {
    for (const r of list) {
      const at = [Number(Number(r.lat).toFixed(6)), Number(Number(r.lon).toFixed(6))];
      if (km(at, centre) <= 10 && ok(r)) return at;
    }
    return null;
  };
  const address = captionAddress(place);
  if (address) {
    // A long road without the house number says little: accept a street only when it is short.
    const short = ({ boundingbox: [s, n, w, e] }) => km([+s, +w], [+n, +e]) < 1;
    const at = pick(await nominatim(address, place.abroad), (r) => r.type === "house" || r.addresstype === "building" || short(r));
    if (at) return [...at, address];
  }
  const at = pick(await nominatim(place.query, place.abroad), (r) => r.category === "amenity" || r.category === "shop");
  return at ? [...at, place.city] : null;
}

// Drop stored positions that no longer pass the rules (or whose place is gone from the map).
const placesNow = new Map(mapPlaces(VIDEOS).map((p) => [p.query, p]));
for (const [q, c] of Object.entries(coords)) {
  const place = placesNow.get(q);
  if (key && (!place || !pinnable(place) || !plausible(place, c[2]))) delete coords[q];
}
const todo = [...placesNow.values()].filter((p) => pinnable(p) && !coords[p.query] && !EXACT_COORDS[p.query] && (retry || !missing.has(p.query)));
console.log(`${todo.length} places to locate`);
let found = 0;
for (const p of todo) {
  try {
    const hit = await (key ? search(p) : searchOsm(p));
    if (hit) {
      coords[p.query] = hit;
      missing.delete(p.query);
      found++;
    } else missing.add(p.query);
    console.log(`  ${hit ? "+" : "-"} ${p.query}${hit ? ` → ${hit.join(", ")}` : ""}`);
  } catch (err) {
    console.error(`! ${p.query}: ${err.message}`);
    if (/40[03]/.test(err.message)) process.exit(1); // bad key / API not enabled — stop, don't burn requests
  }
  await new Promise((r) => setTimeout(r, 120));
}

const sorted = Object.fromEntries(Object.entries(coords).sort(([a], [b]) => a.localeCompare(b, "he")));
writeFileSync(
  OUT,
  `// AUTO-GENERATED by scripts/geocode-places.mjs (Google Places / OpenStreetMap): "<place> <city>" → [lat, lng, address].\nexport const PLACE_COORDS = ${JSON.stringify(sorted, null, 0).replace(/\],"/g, '],\n"')};\n`
);
writeFileSync(MISS, JSON.stringify([...missing].sort(), null, 1));
console.log(`located ${found} new places; ${Object.keys(sorted).length} on the map, ${missing.size} not found`);
