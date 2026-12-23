#!/bin/bash
# Process a run folder (todo.tsv + views.json from discover.py or add-reels.sh): download the reels,
# transcribe, cut teasers, rebuild the catalog and check it. Each step skips work already done.
# usage: scripts/process-run.sh <runDir>      (env: BURGERS_WORK, BURGERS_PY — see auto-update-local.sh)
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
WORK="${BURGERS_WORK:-$HOME/burgers-work}"
PY="${BURGERS_PY:-$WORK/stt/Scripts/python.exe}"
IG="$WORK/ig"
RUN="$1"
cd "$REPO"

# Merge the new codes into the full working set, then run the usual pipeline.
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
node scripts/geocode-places.mjs || true            # map pins for new places (needs a Google key)
node scripts/build-guides.mjs                      # guides/, sitemap.xml and the guide links on the home page
node scripts/stamp-version.mjs                     # browsers fetch the new data, not a cached copy
node scripts/check.mjs
