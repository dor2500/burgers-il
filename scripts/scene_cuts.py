"""Second pass for reels with no speech (music-only): cut right before a shot change near the target,
so the teaser ends on a complete shot instead of at an arbitrary frame.

Usage:  python scripts/scene_cuts.py <srcDir>
Updates <srcDir>/cuts/<key>.json entries whose reason is "music-fade" (run after cutpoints.py).
"""
import json
import re
import subprocess
import sys
from pathlib import Path

TARGET_S, MIN_S, MAX_S = 5.0, 3.5, 8.0

src = Path(sys.argv[1])
updated = 0
for cut_file in sorted((src / "cuts").glob("*.json")):
    if cut_file.name.endswith(".words.json"):  # word timings saved by cutpoints.py, not a cut
        continue
    data = json.loads(cut_file.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or data.get("reason") != "music-fade":
        continue
    video = src / "raw" / f"{cut_file.stem}.mp4"
    if not video.exists():
        continue
    r = subprocess.run(
        ["ffmpeg", "-hide_banner", "-t", str(MAX_S + 0.5), "-i", str(video), "-an",
         "-vf", "select='gt(scene,0.3)',showinfo", "-f", "null", "-"],
        capture_output=True, text=True, errors="ignore",
    )
    changes = [float(m) for m in re.findall(r"pts_time:([\d.]+)", r.stderr)]
    in_range = [t for t in changes if MIN_S <= t <= MAX_S]
    if in_range:
        t = min(in_range, key=lambda x: abs(x - TARGET_S))
        data = {"cut": round(t - 0.04, 2), "reason": "scene-change"}
        cut_file.write_text(json.dumps(data), encoding="utf-8")
        updated += 1
        print(f"{cut_file.stem}: {data['cut']}s (scene-change)", flush=True)
print(f"DONE {updated} updated")
