#!/usr/bin/env python3
"""Shorten long pauses in a mono 16-bit WAV. Standard library only.

Usage: tighten_narration.py in.wav out.wav [--keep 0.16] [--min 0.22] [--last 0.42]
Reads pauses with ffmpeg silencedetect, keeps the edges of each pause so the
speech decay stays natural, and leaves a longer pause before the final line.
"""
import argparse
import re
import subprocess
import wave


def pauses(path, noise="-38dB", d=0.1):
    p = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af",
         f"silencedetect=noise={noise}:d={d}", "-f", "null", "-"],
        capture_output=True, text=True, encoding="utf-8", errors="replace")
    ends = re.findall(r"silence_end: ([\d.]+) \| silence_duration: ([\d.]+)", p.stderr)
    return [(float(e) - float(l), float(e)) for e, l in ends]


def main():
    a = argparse.ArgumentParser()
    a.add_argument("input")
    a.add_argument("output")
    a.add_argument("--keep", type=float, default=0.16)
    a.add_argument("--min", type=float, default=0.22)
    a.add_argument("--last", type=float, default=0.42, help="pause kept before the final line")
    a.add_argument("--last-at", type=float, default=None, help="source time of that pause")
    args = a.parse_args()

    with wave.open(args.input, "rb") as w:
        params = w.getparams()
        raw = w.readframes(w.getnframes())
    rate, width = params.framerate, params.sampwidth * params.nchannels
    total = len(raw) / width / rate

    cuts = []
    for start, end in pauses(args.input):
        length = end - start
        if length < args.min:
            continue
        target = args.last if args.last_at is not None and start <= args.last_at <= end else args.keep
        if end >= total - 0.02:  # trailing silence
            cuts.append((start + 0.12, total))
            continue
        if length <= target:
            continue
        keep_each = target / 2
        cuts.append((start + keep_each, end - keep_each))

    out = bytearray()
    pos = 0.0
    for a_, b_ in cuts:
        i, j = int(pos * rate) * width, int(a_ * rate) * width
        out += raw[i:j]
        pos = b_
    out += raw[int(pos * rate) * width:]

    with wave.open(args.output, "wb") as w:
        w.setparams(params)
        w.writeframes(bytes(out))
    print(f"{total:.2f}s -> {len(out) / width / rate:.2f}s, {len(cuts)} pauses shortened")


if __name__ == "__main__":
    main()
