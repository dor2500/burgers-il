"""Find @burgers.il videos that are not on the site yet (used by the scheduled auto-update workflow).

Usage:  python scripts/discover.py <srcDir> [--limit=36]
Reads   data/videos.js + data/overrides.js (HIDDEN)   — what the site already has
Writes  <srcDir>/views.json   {"<shortcode>": views or null} for the NEW videos only
        <srcDir>/todo.tsv     "ig_<shortcode>\t<url>" lines for scripts/fetch-reels.sh
Prints  the number of new videos (0 = nothing to do).

Reads the public profile anonymously with instaloader. If Instagram asks for a login (common from
cloud IPs), set the IG_SESSIONID environment variable (a repository secret) to a session cookie.
"""
import itertools
import json
import os
import re
import sys
from pathlib import Path

import instaloader

ROOT = Path(__file__).resolve().parent.parent
args = [a for a in sys.argv[1:] if not a.startswith("--")]
limit = int(next((a.split("=")[1] for a in sys.argv if a.startswith("--limit=")), "36"))
src = Path(args[0])
src.mkdir(parents=True, exist_ok=True)

known = set(re.findall(r'"shortcode":"([A-Za-z0-9_-]+)"', (ROOT / "data" / "videos.js").read_text(encoding="utf-8")))
overrides = (ROOT / "data" / "overrides.js").read_text(encoding="utf-8")
hidden_block = overrides.split("export const HIDDEN", 1)[1] if "export const HIDDEN" in overrides else ""
known |= set(re.findall(r'"([A-Za-z0-9_-]{9,14})"\s*:', hidden_block))

L = instaloader.Instaloader(
    quiet=True, download_pictures=False, download_videos=False, save_metadata=False,
    max_connection_attempts=2, request_timeout=60,
)
if os.environ.get("IG_SESSIONID"):
    L.context._session.cookies.set("sessionid", os.environ["IG_SESSIONID"], domain=".instagram.com")

profile = instaloader.Profile.from_username(L.context, "burgers.il")
found = {}


def take(posts, n):
    for post in itertools.islice(posts, n):
        if post.is_video and post.shortcode not in known and post.shortcode not in found:
            views = post.video_view_count if post.video_view_count else None
            # (instaloader 4.16 has no Post.product_type: reading it crashed the scan at the first non-GraphVideo)
            path = "reel" if post.typename in ("GraphVideo", "XDTGraphVideo") or getattr(post, "product_type", "") == "clips" else "p"
            found[post.shortcode] = (views, f"https://www.instagram.com/{path}/{post.shortcode}/")


try:
    take(profile.get_posts(), limit)
except Exception as err:  # noqa: BLE001 — report and keep whatever was collected
    print(f"posts: {err}", file=sys.stderr)
# Reels-tab-only and trial reels never reach the grid. Try the Reels tab too (Instagram often refuses it
# without a login — then scripts/add-reels.sh adds such reels by code). Re-posts of videos already on the
# site are skipped later by build-catalog.mjs, by their speech.
try:
    take(profile.get_reels(), limit)
except Exception as err:  # noqa: BLE001
    print(f"reels: {err}", file=sys.stderr)

(src / "views.json").write_text(json.dumps({code: v for code, (v, _) in found.items()}), encoding="utf-8")
(src / "todo.tsv").write_text("".join(f"ig_{code}\t{url}\n" for code, (_, url) in found.items()), encoding="utf-8")
print(len(found))
