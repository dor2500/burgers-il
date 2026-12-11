#!/bin/bash
# Add specific reels by shortcode — for uploads the scheduled scan cannot see (Reels-tab-only and trial
# reels never appear in the profile grid that discover.py reads). Does not commit.
# usage: scripts/add-reels.sh DgnmM3TR_fW Dgme473xC2U …
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
WORK="${BURGERS_WORK:-$HOME/burgers-work}"
[ $# -gt 0 ] || { echo "usage: $0 <shortcode>…" >&2; exit 2; }
RUN="$WORK/runs/$(date +%Y%m%d-%H%M%S)-manual"
mkdir -p "$RUN"
: > "$RUN/todo.tsv"
for code in "$@"; do
  grep -q "\"shortcode\":\"$code\"" "$REPO/data/videos.js" && { echo "skip $code (already on the site)"; continue; }
  printf 'ig_%s\thttps://www.instagram.com/reel/%s/\n' "$code" "$code" >> "$RUN/todo.tsv"
done
[ -s "$RUN/todo.tsv" ] || { echo "nothing to add"; exit 0; }
node -e 'const fs=require("fs");const codes=fs.readFileSync(process.argv[1],"utf8").trim().split("\n").map(l=>l.split("\t")[0].slice(3));fs.writeFileSync(process.argv[2],JSON.stringify(Object.fromEntries(codes.map(c=>[c,null]))))' "$RUN/todo.tsv" "$RUN/views.json"
bash "$REPO/scripts/process-run.sh" "$RUN"
