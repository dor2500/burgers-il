"""Transcribe the speech in each downloaded reel so the site can search what is *said* in the videos.

Usage:  python scripts/transcribe.py <srcDir> [model]
Reads   <srcDir>/raw/<id>.mp4
Writes  <srcDir>/transcripts/<id>.txt   (skips ids that already have one)

Requires: pip install faster-whisper   (default model: ivrit-ai Hebrew Whisper turbo)
"""
import sys
import time
from pathlib import Path

from faster_whisper import WhisperModel

args = [a for a in sys.argv[1:] if not a.startswith("--")]
shard = next((a.split("=")[1] for a in sys.argv if a.startswith("--shard=")), "0/1")
shard_i, shard_n = (int(x) for x in shard.split("/"))
src = Path(args[0])
model_name = args[1] if len(args) > 1 else "ivrit-ai/whisper-large-v3-turbo-ct2"
out_dir = src / "transcripts"
out_dir.mkdir(exist_ok=True)

model = WhisperModel(model_name, device="cpu", compute_type="int8", cpu_threads=max(2, 16 // shard_n))

for n, video in enumerate(sorted((src / "raw").glob("*.mp4"))):
    if "." in video.stem:  # yt-dlp intermediate stream (e.g. id.f1234.mp4) still being merged
        continue
    if n % shard_n != shard_i:  # --shard=i/n lets several processes split the work
        continue
    out = out_dir / f"{video.stem}.txt"
    if out.exists():
        continue
    t0 = time.time()
    try:
        segments, _info = model.transcribe(str(video), language="he", beam_size=1, vad_filter=True)
        text = " ".join(s.text.strip() for s in segments).strip()
    except (IndexError, ValueError) as err:  # no audio stream (music-less / silent reel)
        print(f"{video.stem}: no speech ({err.__class__.__name__})", flush=True)
        text = ""
    out.write_text(text, encoding="utf-8")
    print(f"{video.stem}: {len(text)} chars in {time.time() - t0:.0f}s", flush=True)

print("DONE")
