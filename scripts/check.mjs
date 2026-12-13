#!/usr/bin/env node
/**
 * Zero-dependency project check (run with `npm run check`):
 *  - every JS file parses (node --check)
 *  - curated data integrity: unique ids, valid regions, Instagram reel URLs, known categories
 *  - generated catalog integrity: unique ids, every teaser/poster file exists, search index complete
 *  - teasers really are trimmed: never longer than MAX_TEASER_SECONDS and matching their recorded cut
 *    point (scripts/cutpoints.py), via ffprobe when available
 *  - every #id that app.js looks up exists in index.html
 */
import { execFile, execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const warnings = [];
const fail = (msg) => errors.push(msg);

// 1. Syntax
const jsFiles = [
  ...readdirSync(ROOT).filter((f) => f.endsWith(".js")),
  ...readdirSync(join(ROOT, "games")).filter((f) => f.endsWith(".js")).map((f) => `games/${f}`),
  ...readdirSync(join(ROOT, "data")).filter((f) => f.endsWith(".js")).map((f) => `data/${f}`),
  ...readdirSync(join(ROOT, "scripts")).filter((f) => f.endsWith(".mjs")).map((f) => `scripts/${f}`)
];
for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ["--check", join(ROOT, file)], { stdio: "pipe" });
  } catch (e) {
    fail(`syntax error in ${file}: ${e.stderr?.toString().trim()}`);
  }
}

const load = (file) => import(pathToFileURL(join(ROOT, "data", file)).href);
const { RESTAURANTS, REGIONS } = await load("restaurants.js");
const { VIDEOS, MAX_TEASER_SECONDS = 8, EPISODE_TOTAL } = await load("videos.js");
const DURATION_OF = new Map(VIDEOS.map((v) => [v.id, v.reel.teaserDuration]));
const { SEARCH_INDEX } = await load("search-index.js");
const { canonicalCity } = await load("places-data.js");
const { OVERRIDES, HIDDEN = {} } = await load("overrides.js");
const appSource = readFileSync(join(ROOT, "app.js"), "utf8");
const regionIds = new Set(REGIONS.map((r) => r.id));
const knownCategories = new Set([...appSource.matchAll(/^\s{2}(?:"([^"]+)"|\[(SERIES_CATEGORY)\]): \{ icon:/gm)].map((m) => m[1] || m[2]));

// 2. Curated places
const curatedIds = new Set();
for (const r of RESTAURANTS) {
  if (curatedIds.has(r.id)) fail(`restaurants.js: duplicate id ${r.id}`);
  curatedIds.add(r.id);
  for (const key of ["id", "name", "city", "regionId", "regionLabel", "reelUrl"]) {
    if (!r[key]) fail(`${r.id}: missing ${key}`);
  }
  if (!regionIds.has(r.regionId)) fail(`${r.id}: unknown regionId ${r.regionId}`);
  if (!/^https:\/\/www\.instagram\.com\/(reel|p)\/[\w-]+/.test(r.reelUrl)) fail(`${r.id}: bad reelUrl ${r.reelUrl}`);
}

// 3. Generated catalog
const ids = new Set();
const codes = new Set();
for (const v of VIDEOS) {
  if (ids.has(v.id)) fail(`videos.js: duplicate id ${v.id}`);
  if (codes.has(v.shortcode)) fail(`videos.js: duplicate reel ${v.shortcode}`);
  ids.add(v.id);
  codes.add(v.shortcode);
  if (!v.name) fail(`${v.id}: empty name`);
  if (!regionIds.has(v.regionId)) fail(`${v.id}: unknown regionId ${v.regionId}`);
  for (const c of v.categories) {
    if (!knownCategories.has(c)) fail(`${v.id}: category "${c}" has no CATEGORY_META entry in app.js`);
  }
  if (!SEARCH_INDEX[v.id]) fail(`${v.id}: missing from search index`);
  if (v.reel.episode && (v.reel.episode < 1 || v.reel.episode > EPISODE_TOTAL)) fail(`${v.id}: episode out of range`);
  if (!v.reel.teaser) warnings.push(`${v.id}: no teaser (Instagram did not serve the video)`);
}
for (const [dup, original] of Object.entries(HIDDEN)) {
  if (!codes.has(original)) fail(`HIDDEN ${dup}: its original ${original} is not in the catalog`);
  if (codes.has(dup)) fail(`HIDDEN ${dup} still appears in videos.js`);
}
for (const v of VIDEOS) {
  if (v.city !== canonicalCity(v.city)) fail(`${v.id}: city "${v.city}" should be "${canonicalCity(v.city)}"`);
}
for (const r of RESTAURANTS) {
  if (!ids.has(r.id)) fail(`curated ${r.id} is missing from videos.js`);
}
for (const [code, value] of Object.entries(OVERRIDES)) {
  if (!codes.has(code) && !HIDDEN[code]) fail(`overrides.js: ${code} is not a known reel`);
  if (!Array.isArray(value) || typeof value[0] !== "string" || !value[0]) fail(`overrides.js: ${code} needs [name, city, flags]`);
}

// 4. Media files exist and teasers are really trimmed
let ffprobe = true;
try {
  execFileSync("ffprobe", ["-version"], { stdio: "pipe" });
} catch {
  ffprobe = false;
  warnings.push("ffprobe not found — skipping teaser duration check");
}

let totalBytes = 0;
const silentTeasers = [];
const teasers = [];
for (const v of VIDEOS) {
  for (const key of ["teaser", "poster"]) {
    const rel = v.reel[key];
    if (!rel) continue;
    const file = join(ROOT, rel);
    if (!existsSync(file)) {
      fail(`${v.id}: missing ${rel}`);
      continue;
    }
    totalBytes += statSync(file).size;
    if (key === "poster") {
      const head = readFileSync(file).subarray(0, 3);
      if (statSync(file).size < 2000 || head[0] !== 0xff || head[1] !== 0xd8) fail(`${v.id}: poster is not a valid JPEG`);
    }
    if (key === "teaser") teasers.push([v.id, file]);
  }
}
if (ffprobe) {
  let i = 0;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (i < teasers.length) {
        const [id, file] = teasers[i++];
        const { stdout } = await run("ffprobe", [
          "-v", "error", "-show_entries", "stream=codec_type:format=duration", "-of", "json", file
        ]);
        const probe = JSON.parse(stdout);
        const d = Number.parseFloat(probe.format?.duration);
        const types = (probe.streams || []).map((st) => st.codec_type);
        if (!types.includes("video")) fail(`${id}: teaser has no video stream`);
        if (!types.includes("audio")) silentTeasers.push(id);
        if (!(d > 0.5)) fail(`${id}: teaser is empty (${d}s)`);
        if (!(d <= MAX_TEASER_SECONDS + 0.25)) fail(`${id}: teaser is ${d}s, longer than ${MAX_TEASER_SECONDS}s`);
        const expected = DURATION_OF.get(id);
        if (expected && Math.abs(d - expected) > 0.3) fail(`${id}: teaser is ${d}s but its cut point is ${expected}s (rebuild with --force)`);
      }
    })
  );
}

// 5. DOM ids used by app.js exist in index.html
const html = readFileSync(join(ROOT, "index.html"), "utf8");
for (const [, id] of appSource.matchAll(/getElementById\("([\w-]+)"\)/g)) {
  const createdByApp = appSource.includes(`id="${id}"`);
  if (!createdByApp && !html.includes(`id="${id}"`)) fail(`app.js expects #${id} but index.html has none`);
}
if (!/<html[^>]+dir="rtl"/.test(html)) fail('index.html must declare dir="rtl"');

if (silentTeasers.length) warnings.push(`${silentTeasers.length} teasers have no sound track (their original reels are silent): ${silentTeasers.slice(0, 8).join(", ")}…`);
const shownWarnings = warnings.slice(0, 15);
for (const w of shownWarnings) console.warn(`warn  ${w}`);
if (warnings.length > shownWarnings.length) console.warn(`warn  … and ${warnings.length - shownWarnings.length} more`);
for (const e of errors) console.error(`error ${e}`);
console.log(
  `\n${VIDEOS.length} videos (${RESTAURANTS.length} curated) · ${teasers.length} teasers · media ${(totalBytes / 1048576).toFixed(1)} MB · ${errors.length} errors · ${warnings.length} warnings`
);
process.exit(errors.length ? 1 : 0);
