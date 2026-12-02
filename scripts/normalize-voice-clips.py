#!/usr/bin/env python3
"""Loudness-normalize the generated voice clips in place.

Round 15 addendum 2 (Michael): he loves the voices — they just
need to be a little louder. Measured before this pass, the clips
sat at -22..-31 dB mean volume with peaks 3-10 dB under full
scale (the boss clips quietest), so the mix could not fix it at
the element: HTMLAudioElement volume already runs at 1. The fix
lives in the files: single-pass loudnorm to I=-15 / TP=-1.5 /
LRA=11, the same settings generate-voice-lines.py now applies
to every new clip, so old and new lines sit at one level.

Idempotent in effect (re-running measures the same target), and
filenames/manifest are untouched — only the audio gets louder.
"""
import glob
import subprocess
import sys

LOUDNORM = "loudnorm=I=-15:TP=-1.5:LRA=11"


def normalize(path: str) -> None:
    tmp = path + ".norm.mp3"
    subprocess.run(
        ["ffmpeg", "-y", "-i", path, "-af", LOUDNORM,
         "-ar", "44100", "-ac", "1", "-b:a", "64k", tmp],
        check=True, capture_output=True)
    subprocess.run(["mv", tmp, path], check=True)


def main() -> None:
    files = sorted(glob.glob("public/assets/audio/voice/*.mp3"))
    for path in files:
        normalize(path)
    print(f"normalized {len(files)} clips")


if __name__ == "__main__":
    sys.exit(main())
