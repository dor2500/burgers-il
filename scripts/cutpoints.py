"""Find a clean teaser cut point for every reel, so teasers never stop mid-word or mid-sentence.

For each <srcDir>/raw/<key>.mp4 this looks at the first seconds of speech (faster-whisper with word
timestamps) and picks where to cut, in order of preference:
  1. the end of a sentence (. ! ?) closest to the target length
  2. the end of a phrase (, or a pause of >= 0.3 s between words)
  3. no usable speech (music-only clip): a moment of silence in the audio, else the target length
The chosen point is always inside [MIN_S, MAX_S] and never falls inside a spoken word.

Before all of that, two "say the place" rules win (they may end the teaser earlier, from INTRO_MIN_S):
  A. the opening line that introduces the place — "טועם בפעם הראשונה את X", "…והפעם X", "טועם ומדרג את…",
     "למי יש את…" — the teaser ends at the end of that sentence;
  B. the place's name (from data/videos.js) is spoken early — the teaser always includes it and ends at the
     end of that phrase.
Word timings are saved next to each cut (<key>.words.json) so later checks need no re-transcription.

Usage:  python scripts/cutpoints.py <srcDir> [--shard=i/n]
Writes  <srcDir>/cuts/<key>.json  {"cut": seconds, "reason": "..."}   (skips keys that already have one)
"""
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

from faster_whisper import WhisperModel

TARGET_S = 5.0
MIN_S = 3.5
MAX_S = 8.0
LISTEN_S = 12.0  # how much of the opening to analyse
TAIL_S = 0.18  # breathing room after the last word, before the fade-out
INTRO_MIN_S = 1.6  # an intro line like "טועם בפעם הראשונה את אגאדיר." may be shorter than MIN_S
INTRO_MAX_S = 10.0  # long series intros: "…יום 27 מתוך 30, והפעם פריז טקסס גבעתיים."
CLAUSE_LOOKAHEAD_S = 4.5  # how far past the intro keyword / name to look for the end of its sentence

args = [a for a in sys.argv[1:] if not a.startswith("--")]
shard = next((a.split("=")[1] for a in sys.argv if a.startswith("--shard=")), "0/1")
shard_i, shard_n = (int(x) for x in shard.split("/"))
src = Path(args[0])
out_dir = src / "cuts"
out_dir.mkdir(exist_ok=True)

def norm(t):
    t = re.sub(r"[֑-ׇ׳״'\"`’‘“”.,!?…:;\-]", "", t.lower())
    return t.translate(str.maketrans("ךםןףץ", "כמנפצ")).strip()


def bare(word):
    """Drop a one-letter Hebrew prefix (ב/ל/מ/ה/ו/ש/כ): "בויטרינה" → "ויטרינה"."""
    return word[1:] if len(word) > 3 and word[0] in "בלמהושכ" else word


# Intro phrases (normalized; Whisper often hears "טועם" as "תואם").
INTRO_KEYS = [
    ("בפעמ", "הראשונה"), ("והפעמ",), ("ומדרג",), ("למי", "יש"), ("מה", "ההמבורגר", "הכי", "טוב"), ("קבלו", "את"),
]
GENERIC = {"מסעדת", "מסעדה", "רשת", "המבורגר", "ההמבורגר", "של", "את", "ה", "—", "חלק", "פרק", "סניף", "הסניף"}

names = {}
names_file = src / "names.json"  # {key: place name}, written by the build from data/videos.js
if names_file.exists():
    names = json.loads(names_file.read_text(encoding="utf-8"))


def clause_end(words, i, limit):
    """Index of the word that ends the sentence starting around words[i] (prefer . ! ?, then , or a pause)."""
    soft = None
    for j in range(i, len(words)):
        start, end, text = words[j]
        if end - words[i][0] > limit:
            break
        t = text.strip()
        nxt = words[j + 1][0] if j + 1 < len(words) else None
        if t.endswith((".", "!", "?", "…")) or nxt is None:
            return j
        if soft is None and j > i and (t.endswith((",", ":", ";")) or (nxt - end) >= 0.25):
            soft = j
    return soft


def cut_after(words, j):
    end = words[j][1]
    nxt = words[j + 1][0] if j + 1 < len(words) else None
    gap = (nxt - end) if nxt is not None else 99.0
    return round(end + min(TAIL_S, max(0.0, gap - 0.06)), 2)


def intro_cut(words, key):
    """Rules A and B: end the teaser right after the line that names the place."""
    normed = [norm(w[2]) for w in words]
    # B. the place's name is spoken early
    tokens = [bare(norm(t)) for t in re.split(r"[\s—]+", names.get(key, "").split(" — ")[0]) if t]
    tokens = [t for t in tokens if t and t not in GENERIC and len(t) >= 2]
    if tokens:
        first = tokens[0]
        for i, w in enumerate(normed):
            if words[i][0] > INTRO_MAX_S:
                break
            if w == first or bare(w) == first:
                last = i + min(len(tokens), 4) - 1
                j = clause_end(words, min(last, len(words) - 1), CLAUSE_LOOKAHEAD_S)
                if j is not None:
                    cut = cut_after(words, j)
                    if INTRO_MIN_S <= cut <= INTRO_MAX_S:
                        return cut, "place-name"
                break
    # A. an intro line ("טועם בפעם הראשונה את…", "…והפעם…")
    for i in range(len(normed)):
        if words[i][0] > INTRO_MAX_S - 1:
            break
        for keys in INTRO_KEYS:
            if all(i + k < len(normed) and normed[i + k].startswith(keys[k]) for k in range(len(keys))):
                j = clause_end(words, i + len(keys), CLAUSE_LOOKAHEAD_S)
                if j is not None:
                    cut = cut_after(words, j)
                    if INTRO_MIN_S <= cut <= INTRO_MAX_S:
                        return cut, "intro-line"
    return None, None


model = WhisperModel("ivrit-ai/whisper-large-v3-turbo-ct2", device="cpu", compute_type="int8", cpu_threads=max(2, 16 // shard_n))


def opening_audio(video: Path, wav: Path) -> bool:
    """First LISTEN_S seconds as 16 kHz mono wav; False if the video has no audio track."""
    r = subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-t", str(LISTEN_S), "-i", str(video),
         "-vn", "-ac", "1", "-ar", "16000", str(wav)],
        capture_output=True,
    )
    return r.returncode == 0 and wav.exists() and wav.stat().st_size > 2000


def silences(video: Path):
    """[(start, end)] of quiet stretches in the opening (for music-only clips)."""
    r = subprocess.run(
        ["ffmpeg", "-hide_banner", "-t", str(LISTEN_S), "-i", str(video), "-vn",
         "-af", "silencedetect=noise=-32dB:d=0.25", "-f", "null", "-"],
        capture_output=True, text=True, errors="ignore",
    )
    spans, start = [], None
    for line in r.stderr.splitlines():
        if "silence_start:" in line:
            start = float(line.split("silence_start:")[1].split()[0])
        elif "silence_end:" in line and start is not None:
            spans.append((start, float(line.split("silence_end:")[1].split()[0])))
            start = None
    return spans


def choose_cut(words):
    """Best cut from [(start, end, text)] word timings."""
    candidates = []  # (priority, distance from target, cut time, reason)
    for i, (start, end, text) in enumerate(words):
        nxt = words[i + 1][0] if i + 1 < len(words) else None
        gap = (nxt - end) if nxt is not None else 99.0
        cut = end + min(TAIL_S, max(0.0, gap - 0.06))
        if not (MIN_S <= cut <= MAX_S):
            continue
        t = text.strip()
        if t.endswith((".", "!", "?", "…")):
            prio, reason = 0, "sentence"
        elif nxt is None:
            prio, reason = 0, "speech-ends"
        elif t.endswith((",", ":", ";", "-")) or gap >= 0.3:
            prio, reason = 1, "phrase" if t.endswith((",", ":", ";", "-")) else "pause"
        else:
            continue
        candidates.append((prio, abs(cut - TARGET_S), round(cut, 2), reason))
    if candidates:
        candidates.sort()
        return candidates[0][2], candidates[0][3]
    # Continuous speech with no clean break in range: cut in the widest gap between two words.
    gaps = [
        (words[i + 1][0] - words[i][1], words[i][1] + (words[i + 1][0] - words[i][1]) / 2)
        for i in range(len(words) - 1)
        if MIN_S <= words[i][1] <= MAX_S
    ]
    if gaps:
        # A slightly wider gap is worth ~1 s of distance from the target; otherwise stay near TARGET_S.
        width, mid = max(gaps, key=lambda g: g[0] * 4 - abs(g[1] - TARGET_S) * 0.25)
        return round(mid, 2), f"word-boundary-gap-{width:.2f}s"
    return None, None


done = 0
videos = sorted(p for p in (src / "raw").glob("*.mp4") if "." not in p.stem)
REUSE = "--reuse-words" in sys.argv  # recompute cuts from saved word timings, no transcription
for n, video in enumerate(videos):
    if n % shard_n != shard_i:
        continue
    out = out_dir / f"{video.stem}.json"
    saved = out_dir / f"{video.stem}.words.json"
    if REUSE and saved.exists():
        words = [tuple(w) for w in json.loads(saved.read_text(encoding="utf-8"))]
        cut, reason = intro_cut(words, video.stem) if words else (None, None)
        if cut is None and words:
            cut, reason = choose_cut(words)
        if cut is None:
            prev = json.loads(out.read_text(encoding="utf-8")) if out.exists() else {}
            cut, reason = prev.get("cut", TARGET_S), prev.get("reason", "music-fade")
        out.write_text(json.dumps({"cut": cut, "reason": reason}), encoding="utf-8")
        done += 1
        continue
    if out.exists() and not REUSE:
        continue
    cut, reason = None, None
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "a.wav"
        if opening_audio(video, wav):
            segments, _ = model.transcribe(str(wav), language="he", beam_size=1, vad_filter=True, word_timestamps=True)
            words = [(w.start, w.end, w.word) for s in segments for w in (s.words or [])]
            (out_dir / f"{video.stem}.words.json").write_text(json.dumps(words, ensure_ascii=False), encoding="utf-8")
            if words:
                cut, reason = intro_cut(words, video.stem)
                if cut is None:
                    cut, reason = choose_cut(words)
    if cut is None:
        quiet = [(s, e) for s, e in silences(video) if MIN_S <= (s + e) / 2 <= MAX_S]
        if quiet:
            s, e = min(quiet, key=lambda q: abs((q[0] + q[1]) / 2 - TARGET_S))
            cut, reason = round((s + e) / 2, 2), "silence"
        else:
            cut, reason = TARGET_S, "music-fade"
    out.write_text(json.dumps({"cut": cut, "reason": reason}), encoding="utf-8")
    done += 1
    print(f"{video.stem}: {cut}s ({reason})", flush=True)

print(f"DONE {done}")
