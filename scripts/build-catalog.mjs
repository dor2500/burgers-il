#!/usr/bin/env node
/**
 * Builds the full @burgers.il video catalog for the site.
 *
 * Inputs (kept OUTSIDE the repo, produced by scripts/fetch-reels.sh + scripts/transcribe.py):
 *   <srcDir>/views.json             {"<shortcode>": <play count>} — every reel on the profile
 *   <srcDir>/meta/<key>.info.json   yt-dlp metadata (caption, upload date, likes…)
 *   <srcDir>/raw/<key>.mp4          full reel (only used to cut the teaser + poster)
 *   <srcDir>/transcripts/<key>.txt  speech-to-text of the reel
 *   <key> is a curated id from data/restaurants.js (e.g. "north-1") or "ig_<shortcode>".
 *
 * Repo inputs:
 *   data/restaurants.js   hand-curated places (name/city/region/categories) — always win
 *   data/overrides.js     hand corrections for auto-detected reels, keyed by shortcode
 *
 * Outputs (committed):
 *   media/teasers/<id>.mp4   ONLY the opening of the reel (hard-trimmed + re-encoded), cut at a clean
 *                            point from <srcDir>/cuts/<key>.json (scripts/cutpoints.py) with a short fade-out
 *   media/posters/<id>.jpg   first-frame poster
 *   data/videos.js           one entry per reel, newest first
 *   data/search-index.js     caption + transcript per entry, lazy-loaded by the search box
 *
 * Usage: node scripts/build-catalog.mjs <srcDir> [--force] [--jobs=6]
 */
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { canonicalCity } from "../data/places-data.js";
import { REGION_LABELS, extractPlace, findCity, isNonBurger } from "./places.mjs";

const run = promisify(execFile);
const TEASER_SECONDS = 5; // fallback when no cut point was computed
const MAX_TEASER_SECONDS = 10; // cut points: [3.5, 8] s, or up to 10 s to finish an intro line that names the place
const FADE_S = 0.3;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = process.argv[2];
const force = process.argv.includes("--force");
const jobs = Number((process.argv.find((a) => a.startsWith("--jobs=")) || "--jobs=6").split("=")[1]);

if (!srcDir) {
  console.error("usage: node scripts/build-catalog.mjs <srcDir> [--force] [--jobs=6]");
  process.exit(1);
}

const teaserDir = join(ROOT, "media", "teasers");
const posterDir = join(ROOT, "media", "posters");
mkdirSync(teaserDir, { recursive: true });
mkdirSync(posterDir, { recursive: true });

const { RESTAURANTS } = await import(pathToFileURL(join(ROOT, "data", "restaurants.js")).href);
const overridesPath = join(ROOT, "data", "overrides.js");
const { fixTags } = await import(pathToFileURL(join(ROOT, "data/topics.js")).href);
const { OVERRIDES = {}, HIDDEN = {} } = existsSync(overridesPath) ? await import(pathToFileURL(overridesPath).href) : {};

const shortcodeOf = (url) => url.split("?")[0].split("/").filter(Boolean).pop();
const readJson = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null);
const BIDI = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
const cleanText = (t) => (t || "").replace(BIDI, "").replace(/\s+/g, " ").trim();

/* ---------------- caption parsing ---------------- */

function parseSeries(caption) {
  const text = caption || "";
  const dayOf = text.match(/(?:יום|פרק|day)\s*#?(\d{1,3})\s*(?:מתוך|of|\/)\s*(\d{1,3})/i);
  if (dayOf) return { kind: "day", n: Number(dayOf[1]), of: Number(dayOf[2]) };
  // Only a title-style "<name> - חלק 1" counts; "תעקבו לחלק 2" (follow for part 2) does not.
  const part = text.match(/(?:^|[-–|]\s*)(?:חלק|part)\s*#?(\d{1,2})/im);
  if (part) return { kind: "part", n: Number(part[1]) };
  return null;
}

function parseHandles(caption) {
  const handles = new Set();
  for (const m of (caption || "").matchAll(/@([A-Za-z0-9._]{2,30})/g)) {
    const h = m[1].replace(/\.$/, "");
    if (h.toLowerCase() !== "burgers.il") handles.add(h);
  }
  return [...handles];
}

function parseTags(caption) {
  const t = caption || "";
  const tags = [];
  if (/סמאש|smash/i.test(t)) tags.push("smash");
  if (/(?<!לא[ -])כשר|kosher/i.test(t)) tags.push("kosher");
  // A vegan *bun* is not a vegan burger: the word must describe a burger / dish / option.
  if (/(?:בורגר|המבורגר|אופציה|אפשרות|מנה|תפריט)\s+טבעונ|vegan\s+burger/i.test(t)) tags.push("vegan");
  if (/(?:בורגר|המבורגר|אופציה|אפשרות|מנה|תפריט)\s+צמחונ|vegetarian/i.test(t)) tags.push("vegetarian");
  if (/קצב|אטליז|butcher/i.test(t)) tags.push("butcher");
  if (/דיינר|diner/i.test(t)) tags.push("diner");
  if (/קריספי צ׳יקן|קריספי צ'יקן|crispy chicken/i.test(t)) tags.push("chicken");
  if (/פודטראק|פוד טראק|food ?truck/i.test(t)) tags.push("truck");
  if (/מדרג|דירוג|השוואה|מי יותר|למי יש|טועם ומדרג/.test(t)) tags.push("ranking");
  return tags;
}

function captionHook(caption) {
  const lines = (caption || "")
    .replace(BIDI, "")
    .split(/\n+/)
    .map((l) => l.replace(/#\S+/g, "").replace(/\s+/g, " ").trim())
    .filter((l) => l && !/^[#@]/.test(l));
  const first = lines[0] || "";
  return first.length > 110 ? `${first.slice(0, 107).trimEnd()}…` : first;
}

/* ---------------- media ---------------- */

async function probeSeconds(file) {
  try {
    const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file]);
    const n = Number.parseFloat(stdout.trim());
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

async function probeDuration(file) {
  try {
    const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file]);
    const n = Number.parseFloat(stdout.trim());
    return Number.isFinite(n) ? Math.round(n) : null;
  } catch {
    return null;
  }
}

async function makeMedia(raw, teaser, poster, cut) {
  const ff = (args) => run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args]);
  if (force || !existsSync(teaser)) {
    // Hard-trim at a clean break (end of a sentence / phrase / pause), then fade sound and picture out
    // over the last FADE_S seconds so the teaser ends gently instead of stopping abruptly.
    const fadeAt = Math.max(0, cut - FADE_S).toFixed(2);
    await ff([
      "-i", raw, "-t", cut.toFixed(2),
      "-vf", `scale=-2:560:flags=lanczos,fps=30,fade=t=out:st=${fadeAt}:d=${FADE_S}`,
      "-af", `afade=t=out:st=${fadeAt}:d=${FADE_S}`,
      "-c:v", "libx264", "-preset", "slow", "-crf", "31", "-profile:v", "high", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "56k", "-ac", "2", "-movflags", "+faststart", teaser
    ]);
  }
  if (force || !existsSync(poster)) {
    await ff(["-ss", "0.3", "-i", raw, "-frames:v", "1", "-vf", "scale=-2:560", "-q:v", "6", poster]);
  }
}

async function pool(items, limit, fn) {
  let i = 0;
  const workers = Array.from({ length: limit }, async () => {
    while (i < items.length) {
      const item = items[i++];
      await fn(item);
    }
  });
  await Promise.all(workers);
}

/* ---------------- catalog ---------------- */

const views = readJson(join(srcDir, "views.json")) || {};
const curatedByCode = new Map(RESTAURANTS.map((r) => [shortcodeOf(r.reelUrl), r]));
const allCodes = new Set([...Object.keys(views), ...curatedByCode.keys()]);
for (const code of Object.keys(HIDDEN)) allCodes.delete(code);

// The catalog currently on the site: kept for videos this run has no source data for (see below), and
// used to spot "trial" re-posts — a NEW reel whose speech is the same as a video already on the site.
const videosPath = join(ROOT, "data", "videos.js");
const indexPath = join(ROOT, "data", "search-index.js");
const { VIDEOS: previous = [] } = existsSync(videosPath) ? await import(pathToFileURL(videosPath).href) : {};
const { SEARCH_INDEX: previousIndex = {} } = existsSync(indexPath) ? await import(pathToFileURL(indexPath).href) : {};
const previousCodes = new Set(previous.map((v) => v.shortcode));
// Speech-to-text differs slightly between runs, so compare the opening words as a set (≥ 75% overlap).
const speechWords = (t) => (t.length >= 80 ? new Set(t.split(/\s+/).slice(0, 60)) : null);
const previousSpeech = previous
  .map((v) => [v.shortcode, speechWords(previousIndex[v.id]?.speech || "")])
  .filter(([, w]) => w);
function speechTwin(text, code) {
  const words = speechWords(text);
  if (!words) return null;
  for (const [owner, other] of previousSpeech) {
    if (owner === code) continue;
    let common = 0;
    for (const w of words) if (other.has(w)) common++;
    if (common / (words.size + other.size - common) >= 0.75) return owner;
  }
  return null;
}

// A new reel that tags a place already labelled on the site gets that place's name (and city), so it joins
// the same pin on the map instead of showing up as "Tagosmeat".
const knownHandles = new Map(); // handle → { names, cities }
for (const v of previous) {
  if (!["override", "curated"].includes(v.nameSource) || v.categories.includes("דירוגים והשוואות") || v.reel.handles.length !== 1) continue;
  const h = v.reel.handles[0].toLowerCase();
  if (!knownHandles.has(h)) knownHandles.set(h, { names: new Set(), cities: new Set() });
  knownHandles.get(h).names.add(v.name.split(" — ")[0]);
  if (v.city) knownHandles.get(h).cities.add(v.city);
}
function knownPlace(handles, city) {
  const hits = handles.map((h) => knownHandles.get(h.toLowerCase())).filter((k) => k?.names.size === 1);
  if (hits.length !== 1) return null;
  const [k] = hits;
  return { name: [...k.names][0], city: k.cities.size === 1 ? [...k.cities][0] : k.cities.has(canonicalCity(city)) ? city : null };
}

const entries = [];
const missing = [];
const duplicates = [];
await pool([...allCodes], jobs, async (code) => {
  const curated = curatedByCode.get(code);
  const key = curated ? curated.id : `ig_${code}`;
  const info = readJson(join(srcDir, "meta", `${key}.info.json`));
  // No metadata here: a curated place already on the site is carried over below with all its data.
  if (!info && (!curated || previousCodes.has(code))) {
    missing.push(code);
    return;
  }
  if (!curated && !previousCodes.has(code) && !OVERRIDES[code]) {
    const tf = join(srcDir, "transcripts", `${key}.txt`);
    const owner = existsSync(tf) ? speechTwin(cleanText(readFileSync(tf, "utf8")), code) : null;
    if (owner) {
      duplicates.push(`${code}=${owner}`);
      return;
    }
  }
  const id = curated ? curated.id : code;
  const raw = join(srcDir, "raw", `${key}.mp4`);
  const teaser = join(teaserDir, `${id}.mp4`);
  const poster = join(posterDir, `${id}.jpg`);
  const cutInfo = readJson(join(srcDir, "cuts", `${key}.json`));
  // Never past the end of a very short clip, so the fade-out lands on its real last frames.
  const rawLength = existsSync(raw) ? await probeSeconds(raw) : null;
  const cut = Math.min(MAX_TEASER_SECONDS, cutInfo?.cut || TEASER_SECONDS, rawLength ? rawLength - 0.05 : Infinity);
  if (existsSync(raw)) {
    try {
      await makeMedia(raw, teaser, poster, cut);
    } catch (err) {
      console.warn(`! media failed for ${id}: ${err.message.split("\n")[0]}`);
    }
  }

  const caption = info?.description || "";
  const transcriptFile = join(srcDir, "transcripts", `${key}.txt`);
  const transcript = existsSync(transcriptFile) ? cleanText(readFileSync(transcriptFile, "utf8")) : "";
  const handles = parseHandles(caption);
  let tags = parseTags(caption);
  const auto = extractPlace(caption, transcript, handles);
  // Episodes of the 13-part chain ranking ("פרק 2/13") are about Israeli chains: a passing "אמריקה" in the speech is not a location.
  if (!OVERRIDES[code] && !curated && parseSeries(caption)?.of === 13) {
    Object.assign(auto, { city: null, regionId: null });
    if (!tags.includes("ranking")) tags.push("ranking");
  }
  const known = !OVERRIDES[code] && !curated ? knownPlace(handles, auto.city) : null;
  if (known) {
    Object.assign(auto, { name: known.name, source: "handle" });
    // The caption's own city wins; the known one fills a blank or a vague "הצפון".
    if (known.city && (!auto.city || auto.city === "הצפון")) Object.assign(auto, { city: known.city, regionId: findCity(known.city)?.region || auto.regionId });
  }
  const [oName, oCity, oFlags = ""] = OVERRIDES[code] || [];
  const override = OVERRIDES[code]
    ? { name: oName || null, city: oCity || null, regionId: oCity ? findCity(oCity)?.region || null : null }
    : {};
  if (oFlags.includes("k") && !tags.includes("kosher")) tags.push("kosher");
  if (oFlags.includes("s") && !tags.includes("smash")) tags.push("smash");
  if (oFlags.includes("r") && !tags.includes("ranking")) tags.push("ranking");
  tags = fixTags(id, code, tags); // hand-checked kosher / vegan / gluten-free (data/topics.js)
  const nonBurger = oFlags.includes("n") || (!OVERRIDES[code] && isNonBurger(caption, transcript));

  const labeled = Boolean(OVERRIDES[code]);
  // A hand label is authoritative: a blank city there means "unknown", not "use the automatic guess".
  const regionId = curated?.regionId || (labeled ? override.regionId : auto.regionId) || "general";
  const categories = new Set(curated?.categories || []);
  if (!curated) {
    if (nonBurger) categories.add("לא רק המבורגרים");
    if (tags.includes("ranking")) categories.add("דירוגים והשוואות");
    if (tags.includes("diner")) categories.add("דיינר");
    if (tags.includes("chicken")) categories.add("קריספי צ׳יקן");
    if (tags.includes("truck")) categories.add("פודטראק");
    if (regionId === "international" || regionId === "usa-canada") categories.add("חו״ל");
  }

  const name = override.name || curated?.name || auto.name || null;
  entries.push({
    id,
    shortcode: code,
    name: name || captionHook(caption) || "סרטון של BURGERS.IL",
    named: Boolean(name),
    nameSource: override.name ? "override" : curated ? "curated" : auto.source,
    city: curated?.city || (labeled ? override.city : auto.city) || "",
    regionId,
    regionLabel: REGION_LABELS[regionId],
    subCategory: curated?.subCategory,
    // Older feed videos / carousels live under /p/ (they never appear in the Reels tab).
    reelUrl:
      curated?.reelUrl?.split("?")[0] ||
      (info?.webpage_url?.includes("/p/") ? `https://www.instagram.com/p/${code}/` : `https://www.instagram.com/reel/${code}/`),
    categories: [...categories],
    reel: {
      uploadDate: info?.upload_date
        ? `${info.upload_date.slice(0, 4)}-${info.upload_date.slice(4, 6)}-${info.upload_date.slice(6, 8)}`
        : null,
      views: Number.isFinite(views[code]) ? views[code] : null,
      likes: Number.isFinite(info?.like_count) ? info.like_count : null,
      comments: Number.isFinite(info?.comment_count) ? info.comment_count : null,
      fullDuration: (existsSync(raw) && (await probeDuration(raw))) || (info?.duration ? Math.round(info.duration) : null),
      hook: captionHook(caption),
      handles,
      tags,
      // Labels may pin a series day ("d12") when only the speech says which day it is.
      series: /d(\d{1,2})/.test(oFlags) ? { kind: "day", n: Number(oFlags.match(/d(\d{1,2})/)[1]), of: 30 } : parseSeries(caption),
      teaser: existsSync(teaser) ? `media/teasers/${id}.mp4` : null,
      teaserDuration: existsSync(teaser) ? Math.round(((await probeSeconds(teaser)) ?? cut) * 10) / 10 : null,
      cutReason: cutInfo?.reason || "default",
      poster: existsSync(poster) ? `media/posters/${id}.jpg` : null
    },
    _search: { caption: cleanText(caption), speech: transcript }
  });
});

// Keep videos already on the site that this run has no source data for (e.g. the scheduled workflow only
// downloads the NEW reels): carry them over from the current data/videos.js, with fresh views / labels.
if (duplicates.length) console.log(`skipped ${duplicates.length} re-posts of videos already on the site (new=original): ${duplicates.join(" ")}`);
{
  const built = new Set(entries.map((e) => e.shortcode));
  let carried = 0;
  for (const old of previous) {
    if (built.has(old.shortcode) || HIDDEN[old.shortcode]) continue;
    const e = structuredClone(old);
    if (Number.isFinite(views[e.shortcode])) e.reel.views = views[e.shortcode];
    const curated = curatedByCode.get(e.shortcode);
    if (curated) Object.assign(e, { city: curated.city, regionId: curated.regionId, regionLabel: REGION_LABELS[curated.regionId] });
    const [oName, oCity] = OVERRIDES[e.shortcode] || [];
    if (oName) Object.assign(e, { name: oName, named: true, nameSource: "override" });
    if (oCity) {
      const region = findCity(oCity)?.region || e.regionId;
      Object.assign(e, { city: oCity, regionId: region, regionLabel: REGION_LABELS[region] });
    }
    e.reel.tags = fixTags(e.id, e.shortcode, e.reel.tags || []);
    e._search = previousIndex[e.id] || { caption: "", speech: "" };
    entries.push(e);
    carried++;
  }
  if (carried) console.log(`kept ${carried} existing videos without local source data`);
}

// Hand-written labels use several spellings ("ת״א", "סניף חיפה"); the site lists each city once.
for (const e of entries) e.city = canonicalCity(e.city);

entries.sort((a, b) => (b.reel.uploadDate || "").localeCompare(a.reel.uploadDate || "") || a.id.localeCompare(b.id));
const chronological = entries.filter((e) => e.reel.uploadDate).reverse();
chronological.forEach((e, i) => {
  e.reel.episode = i + 1;
});

const searchIndex = {};
for (const e of entries) {
  searchIndex[e.id] = e._search;
  delete e._search;
  if (!e.subCategory) delete e.subCategory;
}

const banner = "// AUTO-GENERATED by scripts/build-catalog.mjs from @burgers.il Instagram data — do not edit by hand.\n";
writeFileSync(
  join(ROOT, "data", "videos.js"),
  `${banner}export const TEASER_SECONDS = ${TEASER_SECONDS};
export const MAX_TEASER_SECONDS = ${MAX_TEASER_SECONDS};\nexport const EPISODE_TOTAL = ${chronological.length};\nexport const VIDEOS = ${JSON.stringify(entries)};\n`
);
// A tiny file for "new reel" notifications: the Android app polls it, and the site's sw.js reads `recent`.
const byDate = [...entries].sort((x, y) => (y.reel?.uploadDate || "").localeCompare(x.reel?.uploadDate || ""));
const newest = byDate[0];
const recent = byDate.slice(0, 12).map((e) => ({ id: e.id, name: e.name, city: e.city, date: e.reel.uploadDate, poster: e.reel.poster }));
writeFileSync(
  join(ROOT, "data", "latest.json"),
  JSON.stringify({ count: chronological.length, id: newest?.id || "", name: newest?.name || "", city: newest?.city || "", date: newest?.reel?.uploadDate || "", recent }) + "\n"
);
writeFileSync(join(ROOT, "data", "search-index.js"), `${banner}export const SEARCH_INDEX = ${JSON.stringify(searchIndex)};\n`);

// Place names per raw-file key, for scripts/cutpoints.py ("the teaser must include the place's name").
writeFileSync(
  join(srcDir, "names.json"),
  JSON.stringify(Object.fromEntries(entries.filter((e) => e.named).map((e) => [curatedByCode.has(e.shortcode) ? e.id : `ig_${e.shortcode}`, e.name])))
);

const unnamed = entries.filter((e) => !e.named).length;
const noCity = entries.filter((e) => !e.city).length;
console.log(
  `wrote ${entries.length} videos (${entries.filter((e) => e.reel.teaser).length} teasers, ${unnamed} without a detected place name, ${noCity} without a city); ${missing.length} reels not downloaded yet`
);
if (missing.length) writeFileSync(join(srcDir, "missing.txt"), missing.join("\n"));
