#!/usr/bin/env node
/**
 * Zero-dependency project check (run with `npm run check`):
 *  - every JS file parses (node --check)
 *  - data integrity: unique ids, valid regions, Instagram reel URLs, known categories
 *  - every teaser/poster referenced in data/reels.js exists
 *  - teasers really are trimmed (duration <= TEASER_SECONDS + tolerance), via ffprobe when available
 *  - every #id that app.js looks up exists in index.html
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const warnings = [];
const fail = (msg) => errors.push(msg);

// 1. Syntax
const jsFiles = ["app.js", "data/restaurants.js", "data/reels.js", ...readdirSync(join(ROOT, "scripts")).filter((f) => f.endsWith(".mjs")).map((f) => `scripts/${f}`)];
for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ["--check", join(ROOT, file)], { stdio: "pipe" });
  } catch (e) {
    fail(`syntax error in ${file}: ${e.stderr?.toString().trim()}`);
  }
}

// 2. Data
const { RESTAURANTS, REGIONS } = await import(pathToFileURL(join(ROOT, "data", "restaurants.js")).href);
const { REELS, TEASER_SECONDS, EPISODE_TOTAL } = await import(pathToFileURL(join(ROOT, "data", "reels.js")).href);
const regionIds = new Set(REGIONS.map((r) => r.id));
const appSource = readFileSync(join(ROOT, "app.js"), "utf8");
const knownCategories = new Set([...appSource.matchAll(/^\s{2}"([^"]+)": \{ icon:/gm)].map((m) => m[1]));
const ids = new Set();

for (const r of RESTAURANTS) {
  if (ids.has(r.id)) fail(`duplicate id ${r.id}`);
  ids.add(r.id);
  for (const key of ["id", "name", "city", "regionId", "regionLabel", "reelUrl"]) {
    if (!r[key]) fail(`${r.id}: missing ${key}`);
  }
  if (!regionIds.has(r.regionId)) fail(`${r.id}: unknown regionId ${r.regionId}`);
  if (!/^https:\/\/www\.instagram\.com\/(reel|p)\/[\w-]+/.test(r.reelUrl)) fail(`${r.id}: bad reelUrl ${r.reelUrl}`);
  for (const c of r.categories || []) {
    if (!knownCategories.has(c)) fail(`${r.id}: category "${c}" has no CATEGORY_META entry in app.js`);
  }
  if (!REELS[r.id]) warnings.push(`${r.id}: no Instagram metadata/teaser (card falls back to a photo)`);
}

// 3. Media
let ffprobe = true;
try {
  execFileSync("ffprobe", ["-version"], { stdio: "pipe" });
} catch {
  ffprobe = false;
  warnings.push("ffprobe not found — skipping teaser duration check");
}

let totalBytes = 0;
for (const [id, reel] of Object.entries(REELS)) {
  if (!ids.has(id)) fail(`reels.js has unknown id ${id}`);
  if (reel.episode && (reel.episode < 1 || reel.episode > EPISODE_TOTAL)) fail(`${id}: episode out of range`);
  for (const key of ["teaser", "poster"]) {
    if (!reel[key]) continue;
    const file = join(ROOT, reel[key]);
    if (!existsSync(file)) {
      fail(`${id}: missing ${reel[key]}`);
      continue;
    }
    totalBytes += statSync(file).size;
  }
  if (ffprobe && reel.teaser && existsSync(join(ROOT, reel.teaser))) {
    const d = Number.parseFloat(
      execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", join(ROOT, reel.teaser)], {
        encoding: "utf8"
      })
    );
    if (!(d <= TEASER_SECONDS + 0.25)) fail(`${id}: teaser is ${d}s, expected <= ${TEASER_SECONDS}s`);
  }
}

// 4. DOM ids used by app.js exist in index.html
const html = readFileSync(join(ROOT, "index.html"), "utf8");
for (const [, id] of appSource.matchAll(/getElementById\("([\w-]+)"\)/g)) {
  const createdByApp = appSource.includes(`id="${id}"`);
  if (!createdByApp && !html.includes(`id="${id}"`)) fail(`app.js expects #${id} but index.html has none`);
}
if (!/<html[^>]+dir="rtl"/.test(html)) fail("index.html must declare dir=\"rtl\"");

for (const w of warnings) console.warn(`warn  ${w}`);
for (const e of errors) console.error(`error ${e}`);
console.log(
  `\n${RESTAURANTS.length} restaurants · ${Object.keys(REELS).length} reels · media ${(totalBytes / 1048576).toFixed(1)} MB · ${errors.length} errors · ${warnings.length} warnings`
);
process.exit(errors.length ? 1 : 0);
