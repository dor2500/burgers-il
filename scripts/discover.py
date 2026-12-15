"""Find @burgers.il videos that are not on the site yet (used by the scheduled auto-update workflow).

Usage:  python scripts/discover.py <srcDir> [--limit=36]
Reads   data/videos.js + data/overrides.js (HIDDEN)   — what the site already has
Writes  <srcDir>/views.json   {"<shortcode>": views or null} for the NEW videos only
        <srcDir>/todo.tsv     "ig_<shortcode>\t<url>" lines for scripts/fetch-reels.sh
Prints  the number of new videos (0 = nothing to do).

Reads the public profile in a hidden Edge/Chrome window first, then anonymously with instaloader. If Instagram asks for a login (common from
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
# HIDDEN keys are written both quoted and bare ("DgR-pXRxWRs": … / Dgme473xC2U: …).
known |= set(re.findall(r'^\s*"?([A-Za-z0-9_-]{9,14})"?\s*:', hidden_block, re.M))

class RateLimited(Exception):
    pass


class FailFast(instaloader.RateController):
    """Instaloader answers HTTP 429 by sleeping up to half an hour per query (a 2026-12-12 scan hung for
    20 minutes this way). Give up instead: the next daily run tries again."""

    def sleep(self, secs):
        if secs > 30:
            raise RateLimited(f"Instagram rate-limited this connection (asked to wait {secs:.0f}s)")
        super().sleep(secs)


L = instaloader.Instaloader(
    quiet=True, download_pictures=False, download_videos=False, save_metadata=False,
    max_connection_attempts=2, request_timeout=60, rate_controller=FailFast,
)
if os.environ.get("IG_SESSIONID"):
    L.context._session.cookies.set("sessionid", os.environ["IG_SESSIONID"], domain=".instagram.com")

found = {}
ok = False  # at least one source answered — otherwise "0 new" would be a lie


def web_profile():
    """The public profile endpoint the website itself uses: one request, the latest 12 grid posts."""
    import urllib.request
    req = urllib.request.Request(
        "https://www.instagram.com/api/v1/users/web_profile_info/?username=burgers.il",
        headers={"x-ig-app-id": "936619743392459",
                 "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"},
    )
    if os.environ.get("IG_SESSIONID"):
        req.add_header("Cookie", f"sessionid={os.environ['IG_SESSIONID']}")
    with urllib.request.urlopen(req, timeout=30) as r:
        user = json.load(r)["data"]["user"]
    for edge in user["edge_owner_to_timeline_media"]["edges"]:
        node = edge["node"]
        code = node["shortcode"]
        if node.get("is_video") and code not in known and code not in found:
            found[code] = (node.get("video_view_count"), f"https://www.instagram.com/reel/{code}/")


def browser_pages():
    """Open the profile grid and the Reels tab in a hidden Edge/Chrome window and read the video links.
    Instagram shows these pages to a logged-out browser even when it blocks the API calls below
    (every scan from 2026-12-12 to 12-15 failed that way). Gives codes only, without view counts."""
    import shutil
    import subprocess
    candidates = [
        os.environ.get("BURGERS_BROWSER", ""),
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        shutil.which("msedge") or "", shutil.which("chrome") or "", shutil.which("chromium") or "",
    ]
    exe = next((c for c in candidates if c and Path(c).exists()), None)
    if not exe:
        raise RuntimeError("no Edge or Chrome found")
    profile_dir = Path(os.environ.get("BURGERS_WORK", Path.home() / "burgers-work")) / "browser-profile"
    seen = 0
    for page in ("reels/", ""):
        html = subprocess.run(
            [exe, "--headless=new", "--disable-gpu", "--no-first-run", "--lang=he",
             f"--user-data-dir={profile_dir}", "--virtual-time-budget=15000", "--dump-dom",
             f"https://www.instagram.com/burgers.il/{page}"],
            capture_output=True, timeout=120,
        ).stdout.decode("utf-8", "replace")
        # Collab reels live under the other account's path ("/55_bistro_bar/reel/<code>/").
        codes = list(dict.fromkeys(re.findall(r'href="/(?:[\w.]+/)?reel/([A-Za-z0-9_-]{9,14})/', html)))
        seen += len(codes)
        for code in codes:
            if code not in known and code not in found:
                found[code] = (None, f"https://www.instagram.com/reel/{code}/")
    if not seen:
        raise RuntimeError("the pages showed no videos (a login wall?)")


try:
    browser_pages()
    ok = True
except Exception as err:  # noqa: BLE001
    print(f"browser: {err}", file=sys.stderr)

try:
    web_profile()
    ok = True
except Exception as err:  # noqa: BLE001
    print(f"web profile: {err}", file=sys.stderr)

try:
    profile = instaloader.Profile.from_username(L.context, "burgers.il")
except Exception as err:  # noqa: BLE001 — rate-limited: keep what the web profile gave
    print(f"profile: {err}", file=sys.stderr)
    profile = None


# get_posts()/get_reels() fetch every post in full by its code (one slow request each, ~20 minutes for
# 2×36 posts on 2026-12-12). Skip the request for codes the site already has: the iterator yields None.
_from_shortcode = instaloader.Post.from_shortcode
instaloader.Post.from_shortcode = classmethod(
    lambda cls, context, shortcode: None if shortcode in known else _from_shortcode(context, shortcode))


def take(posts, n):
    for post in itertools.islice(posts, n):
        if post is None:
            continue
        if post.is_video and post.shortcode not in known and post.shortcode not in found:
            views = post.video_view_count if post.video_view_count else None
            # (instaloader 4.16 has no Post.product_type: reading it crashed the scan at the first non-GraphVideo)
            path = "reel" if post.typename in ("GraphVideo", "XDTGraphVideo") or getattr(post, "product_type", "") == "clips" else "p"
            found[post.shortcode] = (views, f"https://www.instagram.com/{path}/{post.shortcode}/")


try:
    if profile is None:
        raise RuntimeError("no profile")
    take(profile.get_posts(), limit)
    ok = True
except Exception as err:  # noqa: BLE001 — report and keep whatever was collected
    print(f"posts: {err}", file=sys.stderr)
# Reels-tab-only and trial reels never reach the grid. Try the Reels tab too (Instagram often refuses it
# without a login — then scripts/add-reels.sh adds such reels by code). Re-posts of videos already on the
# site are skipped later by build-catalog.mjs, by their speech.
try:
    if profile is None:
        raise RuntimeError("no profile")
    take(profile.get_reels(), limit)
    ok = True
except Exception as err:  # noqa: BLE001
    print(f"reels: {err}", file=sys.stderr)

(src / "views.json").write_text(json.dumps({code: v for code, (v, _) in found.items()}), encoding="utf-8")
(src / "todo.tsv").write_text("".join(f"ig_{code}\t{url}\n" for code, (_, url) in found.items()), encoding="utf-8")
if not ok:
    sys.exit("discovery: every source failed (see above)")
print(len(found))
