#!/usr/bin/env node
/**
 * Builds the short Instagram teasers + metadata used by the site.
 *
 * Input (produced by scripts/fetch-reels.sh, kept OUTSIDE the repo):
 *   <srcDir>/raw/<id>.mp4          full reel downloaded with yt-dlp
 *   <srcDir>/meta/<id>.info.json   yt-dlp metadata (caption, date, likes...)
 *
 * Output (committed):
 *   media/teasers/<id>.mp4   ONLY the first TEASER_SECONDS of the reel, re-encoded
 *                            (the rest of the clip is not shipped — it lives on Instagram)
 *   media/posters/<id>.jpg   first-frame poster for fast, lazy first paint
 *   data/reels.js            normalized metadata keyed by restaurant id
 *
 * Usage: node scripts/build-teasers.mjs <srcDir> [--force]
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const TEASER_SECONDS = 5;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = process.argv[2];
const force = process.argv.includes("--force");

if (!srcDir) {
  console.error("usage: node scripts/build-teasers.mjs <srcDir> [--force]");
  process.exit(1);
}

const teaserDir = join(ROOT, "media", "teasers");
const posterDir = join(ROOT, "media", "posters");
mkdirSync(teaserDir, { recursive: true });
mkdirSync(posterDir, { recursive: true });

const { RESTAURANTS } = await import(pathToFileURL(join(ROOT, "data", "restaurants.js")).href);

function ffmpeg(args) {
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
}

function probeDuration(file) {
  try {
    const out = execFileSync(
      "ffprobe",
      ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file],
      { encoding: "utf8" }
    );
    const n = Number.parseFloat(out.trim());
    return Number.isFinite(n) ? Math.round(n) : null;
  } catch {
    return null;
  }
}

/** "Day 1 of 30" / "יום 1 מתוך 30" / "חלק 2" style series labels written in the caption. */
function parseSeries(caption) {
  const text = caption || "";
  const dayOf = text.match(/(?:יום|day)\s*#?(\d{1,3})\s*(?:מתוך|of|\/)\s*(\d{1,3})/i);
  if (dayOf) return { kind: "day", n: Number(dayOf[1]), of: Number(dayOf[2]) };
  // Only a title-style "<name> - חלק 1" counts; "תעקבו לחלק 2" (follow for part 2) does not.
  const part = text.match(/(?:^|[-–|]\s*)(?:חלק|part)\s*#?(\d{1,2})/im);
  if (part) return { kind: "part", n: Number(part[1]) };
  return null;
}

/** Instagram @handles mentioned in the caption, excluding the channel itself. */
function parseHandles(caption, channel) {
  const handles = new Set();
  for (const m of (caption || "").matchAll(/@([A-Za-z0-9._]{2,30})/g)) {
    const h = m[1].replace(/\.$/, "");
    const lower = h.toLowerCase();
    if (lower !== "burgers.il" && lower !== String(channel || "").toLowerCase()) handles.add(h);
  }
  return [...handles];
}

/** Tags inferred from words actually present in the caption. */
function parseTags(caption) {
  const t = caption || "";
  const tags = [];
  if (/סמאש|smash/i.test(t)) tags.push("smash");
  if (/(?<!לא[ -])כשר|kosher/i.test(t)) tags.push("kosher");
  // A vegan *bun* is not a vegan burger: the word must describe a burger / dish / option.
  if (/(?:בורגר|המבורגר|אופציה|אפשרות|מנה|תפריט)\s+טבעונ|vegan\s+burger/i.test(t)) tags.push("vegan");
  if (/(?:בורגר|המבורגר|אופציה|אפשרות|מנה|תפריט)\s+צמחונ|vegetarian/i.test(t)) tags.push("vegetarian");
  if (/קצב|אטליז|butcher/i.test(t)) tags.push("butcher");
  if (/דאבל|כפול|double/i.test(t)) tags.push("double");
  return tags;
}

/** First caption line that is not just a hashtag / handle, trimmed to a short hook. */
function captionHook(caption) {
  const lines = (caption || "")
    .replace(/[‎‏‪-‮⁦-⁩]/g, "")
    .split(/\n+/)
    .map((l) => l.replace(/#\S+/g, "").replace(/\s+/g, " ").trim())
    .filter((l) => l && !/^[#@]/.test(l));
  const first = lines[0] || "";
  return first.length > 110 ? `${first.slice(0, 107).trimEnd()}…` : first;
}

const metaDir = join(srcDir, "meta");
const rawDir = join(srcDir, "raw");
const metaFiles = new Set(existsSync(metaDir) ? readdirSync(metaDir) : []);

const reels = {};
for (const r of RESTAURANTS) {
  const metaName = `${r.id}.info.json`;
  if (!metaFiles.has(metaName)) {
    console.warn(`! no metadata for ${r.id}`);
    continue;
  }
  const info = JSON.parse(readFileSync(join(metaDir, metaName), "utf8"));
  const raw = join(rawDir, `${r.id}.mp4`);
  const teaser = join(teaserDir, `${r.id}.mp4`);
  const poster = join(posterDir, `${r.id}.jpg`);
  const hasRaw = existsSync(raw);

  if (hasRaw && (force || !existsSync(teaser))) {
    // Hard-trim: only the opening seconds are encoded into the shipped file.
    ffmpeg([
      "-i", raw,
      "-t", String(TEASER_SECONDS),
      "-vf", "scale=-2:640:flags=lanczos,fps=30",
      "-c:v", "libx264", "-preset", "slow", "-crf", "30", "-profile:v", "high", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "64k", "-ac", "2",
      "-movflags", "+faststart",
      teaser
    ]);
  }
  if (hasRaw && (force || !existsSync(poster))) {
    ffmpeg(["-ss", "0.3", "-i", raw, "-frames:v", "1", "-vf", "scale=-2:640", "-q:v", "5", poster]);
  }

  const caption = info.description || "";
  reels[r.id] = {
    shortcode: info.id || info.display_id || null,
    uploadDate: info.upload_date
      ? `${info.upload_date.slice(0, 4)}-${info.upload_date.slice(4, 6)}-${info.upload_date.slice(6, 8)}`
      : null,
    likes: Number.isFinite(info.like_count) ? info.like_count : null,
    comments: Number.isFinite(info.comment_count) ? info.comment_count : null,
    fullDuration: (hasRaw && probeDuration(raw)) || (info.duration ? Math.round(info.duration) : null),
    hook: captionHook(caption),
    handles: parseHandles(caption, info.channel),
    tags: parseTags(caption),
    series: parseSeries(caption),
    teaser: existsSync(teaser) ? `media/teasers/${r.id}.mp4` : null,
    poster: existsSync(poster) ? `media/posters/${r.id}.jpg` : null
  };
}

// Chronological episode numbers, based on real Instagram upload dates.
const dated = Object.entries(reels)
  .filter(([, v]) => v.uploadDate)
  .sort(([, a], [, b]) => a.uploadDate.localeCompare(b.uploadDate));
dated.forEach(([id], i) => {
  reels[id].episode = i + 1;
});
const episodeTotal = dated.length;

const banner = `// AUTO-GENERATED by scripts/build-teasers.mjs from @burgers.il Instagram metadata.
// Do not edit by hand — re-run the script instead.
`;
writeFileSync(
  join(ROOT, "data", "reels.js"),
  `${banner}export const TEASER_SECONDS = ${TEASER_SECONDS};\nexport const EPISODE_TOTAL = ${episodeTotal};\nexport const REELS = ${JSON.stringify(reels, null, 2)};\n`
);
console.log(`wrote ${Object.keys(reels).length} reels (${episodeTotal} dated) → data/reels.js`);
