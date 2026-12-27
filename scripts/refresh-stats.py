"""Refresh views, likes and comments of the videos already on the site (run by scripts/auto-update-local.sh).

Usage:  python scripts/refresh-stats.py <srcDir> [--batch=40] [--scrolls=250]
Reads   data/videos.js
Writes  <srcDir>/stats.json   {"<shortcode>": {"views", "likes", "comments", "at"}} — scripts/apply-stats.mjs puts it on the site

Two public sources, no login:
  1. The Reels tab, scrolled in a hidden Edge/Chrome window: exact views, likes and comments, newest first, for as
     many videos as Instagram shows a logged-out visitor.
  2. The page of each remaining video, <batch> per run, the longest-waiting first: likes and comments only. (The embed
     page does have a view number, but it counts something else and is far lower, so it is not used.)
Stops at the first sign of a block, and saves as it goes. Requires: pip install playwright (no browser download), yt-dlp.
"""
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = Path([a for a in sys.argv[1:] if not a.startswith("--")][0])


def option(name, default):
    return int(next((a.split("=")[1] for a in sys.argv if a.startswith(f"--{name}=")), default))


batch = option("batch", 40)
scrolls = option("scrolls", 250)

# Newest first, as in the file.
codes = list(dict.fromkeys(re.findall(r'"shortcode":"([\w-]+)"', (ROOT / "data" / "videos.js").read_text(encoding="utf-8"))))
stats_file = src / "stats.json"
stats = json.loads(stats_file.read_text(encoding="utf-8")) if stats_file.exists() else {}


def put(code, **values):
    entry = stats.setdefault(code, {})
    entry.update({k: v for k, v in values.items() if v is not None})
    entry["at"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def save():
    tmp = stats_file.with_suffix(".tmp")
    tmp.write_text(json.dumps(stats), encoding="utf-8")
    tmp.replace(stats_file)


def nodes(value):
    """Every video with a play count, anywhere inside Instagram's JSON."""
    if isinstance(value, dict):
        if value.get("code") and isinstance(value.get("play_count"), int):
            yield value
        for v in value.values():
            yield from nodes(v)
    elif isinstance(value, list):
        for v in value:
            yield from nodes(v)


def reels_tab():
    from playwright.sync_api import sync_playwright

    found = {}

    def read(text):
        for line in text.splitlines():
            if "play_count" not in line:
                continue
            try:
                data = json.loads(line)
            except ValueError:
                continue
            for n in nodes(data):
                found[n["code"]] = n

    def on_response(response):
        try:
            if "/graphql" in response.url:
                read(response.text())
        except Exception:  # noqa: BLE001 — a response that went away with its page
            pass

    profile = Path(os.environ.get("BURGERS_WORK", Path.home() / "burgers-work")) / "browser-profile"
    with sync_playwright() as p:
        browser = None
        for channel in ("msedge", "chrome"):
            try:
                browser = p.chromium.launch_persistent_context(
                    str(profile), channel=channel, headless=True, locale="he-IL", viewport={"width": 1200, "height": 1400})
                break
            except Exception as err:  # noqa: BLE001
                print(f"{channel}: {str(err).splitlines()[0]}", file=sys.stderr)
        if not browser:
            raise RuntimeError("no Edge or Chrome")
        page = browser.new_page()
        page.on("response", on_response)
        page.goto("https://www.instagram.com/burgers.il/reels/", timeout=60000)
        page.wait_for_timeout(6000)
        for text in page.locator('script[type="application/json"]').all_text_contents():
            read(text.replace("\n", " "))
        still = 0
        for _ in range(scrolls):
            before = len(found)
            page.keyboard.press("Escape")  # the sign-up prompt has a close button
            page.wait_for_timeout(300)
            page.mouse.move(600, 900)
            page.mouse.wheel(0, 3000)
            page.wait_for_timeout(2200)
            still = still + 1 if len(found) == before else 0
            if still == 5:
                break
        browser.close()
    return found


def video_pages(todo):
    """Likes and comments, 10 videos per yt-dlp call with a pause between them."""
    done = 0
    for i in range(0, len(todo), 10):
        part = todo[i:i + 10]
        out = subprocess.run(
            ["yt-dlp", "--no-warnings", "-q", "--ignore-errors", "--ignore-no-formats-error", "--skip-download", "--sleep-requests", "1",
             "-J", *[f"https://www.instagram.com/reel/{c}/" for c in part]],
            capture_output=True, timeout=600,
        )
        got = 0
        for line in out.stdout.decode("utf-8", "replace").splitlines():
            try:
                d = json.loads(line)  # one per post, carousels included
            except ValueError:
                continue
            if d and d.get("id") in part and isinstance(d.get("like_count"), int):
                put(d["id"], likes=d["like_count"], comments=d.get("comment_count"))
                got += 1
        # A removed or private video must not stay first in line forever.
        if got:
            for c in part:
                put(c)
        save()
        done += got
        if not got:
            print("video pages: " + (out.stderr.decode("utf-8", "replace").strip().splitlines() or ["no answer"])[-1][:200], file=sys.stderr)
            break
        time.sleep(3)
    return done


known = set(codes)
fresh = set()
try:
    for code, n in reels_tab().items():
        if code in known:
            put(code, views=n["play_count"], likes=n.get("like_count"), comments=n.get("comment_count"))
            fresh.add(code)
    save()
except Exception as err:  # noqa: BLE001 — the video pages may still answer
    print(f"reels tab: {str(err).splitlines()[0]}", file=sys.stderr)
print(f"stats: {len(fresh)} videos from the Reels tab", flush=True)

waiting = sorted((c for c in codes if c not in fresh), key=lambda c: stats.get(c, {}).get("at", ""))
pages = video_pages(waiting[:batch])
print(f"stats: {pages} videos from their own pages", flush=True)
if not fresh:
    sys.exit(1)  # blocked: the weekly pass must not count as done
