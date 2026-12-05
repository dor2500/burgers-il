#!/bin/bash
# Local auto-update: find new @burgers.il videos, cut their teasers and publish them.
# Run by a scheduled task every few days (see README). Instagram serves the public profile to home
# connections, while GitHub's servers get a login page — so the scan runs here.
#
# Env (optional): BURGERS_WORK (default ~/burgers-work)  — working data: ig/ (raw, meta, transcripts, cuts)
#                 BURGERS_PY   (default $BURGERS_WORK/stt/Scripts/python.exe) — Python with faster-whisper + instaloader
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
WORK="${BURGERS_WORK:-$HOME/burgers-work}"
PY="${BURGERS_PY:-$WORK/stt/Scripts/python.exe}"
IG="$WORK/ig"
RUN="$WORK/runs/$(date +%Y%m%d-%H%M%S)"
log() { echo "[$(date '+%F %T')] $*"; }

cd "$REPO"
git pull --ff-only -q
mkdir -p "$RUN"

n=$(timeout 1200 "$PY" scripts/discover.py "$RUN" | tail -1) || n=""
case "$n" in ''|*[!0-9]*) log "discovery failed"; exit 1;; esac
log "new videos: $n"
[ "$n" -eq 0 ] && exit 0

# Merge the new codes into the full working set, then run the usual pipeline (each step skips done work).
node -e '
const fs = require("fs");
const [all, add] = process.argv.slice(1);
const v = JSON.parse(fs.readFileSync(all, "utf8"));
Object.assign(v, JSON.parse(fs.readFileSync(add, "utf8")));
fs.writeFileSync(all, JSON.stringify(v));
' "$IG/views.json" "$RUN/views.json"
(cd "$IG" && bash "$REPO/scripts/fetch-reels.sh" "$RUN/todo.tsv")
"$PY" scripts/transcribe.py "$IG"
node scripts/build-catalog.mjs "$IG" --jobs=8       # names.json for the cut points
"$PY" scripts/cutpoints.py "$IG"
"$PY" scripts/scene_cuts.py "$IG"
cut -f1 "$RUN/todo.tsv" | while read -r key; do rm -f "media/teasers/${key#ig_}.mp4"; done
node scripts/build-catalog.mjs "$IG" --jobs=8
node scripts/geocode-places.mjs || true            # map pins for new places
node scripts/check.mjs

git add -A data media
if git diff --cached --quiet; then log "nothing changed"; exit 0; fi
git commit -q -m "Auto-update: $n new video(s) from @burgers.il"
git push -q
log "published $n new video(s)"
