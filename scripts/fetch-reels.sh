#!/bin/bash
# usage: fetch.sh list.tsv  -> meta/<id>.info.json, raw/<id>.mp4
mkdir -p raw meta
while IFS=$'\t' read -r id url; do
  [ -f "raw/$id.mp4" ] && continue
  yt-dlp --no-warnings -q -f "bv*[height<=960]+ba/b[height<=960]/b" --merge-output-format mp4 \
    --write-info-json --no-write-playlist-metafiles -o "raw/$id.%(ext)s" "$url" || echo "FAIL $id $url"
  [ -f "raw/$id.info.json" ] && mv "raw/$id.info.json" meta/
  sleep 2
done < "$1"
echo DONE
