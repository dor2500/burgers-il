#!/bin/bash
# Local auto-update: find new @burgers.il videos, cut their teasers and publish them.
# Run by a scheduled task every day (see README). Instagram serves the public profile to home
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

# One scan at a time: the daily task and the "סרוק עכשיו" window (scripts/scan-gui.ps1) share this lock.
LOCK="$WORK/scan.lock"
find "$WORK" -maxdepth 1 -name scan.lock -mmin +60 -exec rmdir {} + 2>/dev/null || true  # left by a crashed run
mkdir "$LOCK" 2>/dev/null || { log "another scan is running"; exit 3; }
trap 'rmdir "$LOCK" 2>/dev/null' EXIT

cd "$REPO"
git pull --ff-only -q
mkdir -p "$RUN"

# data/scan.json: when the last successful scan ran — the site footer shows it.
scan_status() { printf '{"at":"%s","new":%s}
' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$1" > data/scan.json; }

n=$(timeout 1200 "$PY" scripts/discover.py "$RUN" | tail -1) || n=""
case "$n" in ''|*[!0-9]*) log "discovery failed"; exit 1;; esac
log "new videos: $n"
if [ "$n" -eq 0 ]; then
  scan_status 0
  git add data/scan.json
  git diff --cached --quiet || { git commit -q -m "Scan: no new videos"; git push -q; }
  exit 0
fi

bash scripts/process-run.sh "$RUN"
scan_status "$n"

git add -A data media index.html guides sitemap.xml
if git diff --cached --quiet; then log "nothing changed"; exit 0; fi
git commit -q -m "Auto-update: $n new video(s) from @burgers.il"
git push -q
log "published $n new video(s)"
