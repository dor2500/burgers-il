#!/usr/bin/env node
/**
 * Put the views, likes and comments collected by scripts/refresh-stats.py on the site.
 * Usage: node scripts/apply-stats.mjs <srcDir>      reads <srcDir>/stats.json, updates data/videos.js
 * Prints how many videos changed. Run it after build-catalog.mjs too: a rebuild starts from the numbers of the
 * day each reel was downloaded.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FILE = join(ROOT, "data", "videos.js");
const statsFile = join(process.argv[2], "stats.json");
const stats = existsSync(statsFile) ? JSON.parse(readFileSync(statsFile, "utf8")) : {};

const text = readFileSync(FILE, "utf8");
const [, head, json, tail] = text.match(/^([\s\S]*export const VIDEOS = )(\[.*\])(;\s*)$/);
const videos = JSON.parse(json);
let changed = 0;
for (const { shortcode, reel } of videos) {
  const s = stats[shortcode];
  if (!s || !reel) continue;
  const before = `${reel.views} ${reel.likes} ${reel.comments}`;
  // Views only grow. Much of the older data came from a wider count Instagram used to show, so a lower number is not news.
  if (Number.isFinite(s.views) && s.views >= (reel.views ?? 0)) reel.views = s.views;
  if (Number.isFinite(s.likes)) reel.likes = s.likes;
  if (Number.isFinite(s.comments)) reel.comments = s.comments;
  if (`${reel.views} ${reel.likes} ${reel.comments}` !== before) changed++;
}
if (changed) writeFileSync(FILE, `${head}${JSON.stringify(videos)}${tail}`);
console.log(changed);
