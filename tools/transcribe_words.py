#!/usr/bin/env python3
"""Measure when each narrated word starts and ends, on this machine, with faster-whisper.

Usage: transcribe_words.py narration.wav narration-words.json --language pt [--model small]
The model is downloaded once and then read from the local cache.
"""
import argparse
import json
from pathlib import Path
import sys
import wave

import numpy as np
from faster_whisper import WhisperModel


def load_wav_16k(path):
    """Read 16-bit PCM and resample to 16 kHz mono, so PyAV is not needed."""
    with wave.open(str(path), "rb") as w:
        rate, channels, width = w.getframerate(), w.getnchannels(), w.getsampwidth()
        raw = w.readframes(w.getnframes())
    if width != 2:
        raise ValueError("o WAV precisa ser PCM de 16 bits")
    x = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768
    if channels > 1:
        x = x.reshape(-1, channels).mean(axis=1)
    n = int(round(len(x) * 16000 / rate))
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.float32)


def load_model(name):
    try:
        return WhisperModel(name, device="cpu", compute_type="int8", local_files_only=True)
    except Exception:  # not in the cache yet
        print(f"Baixando o modelo {name} (só na primeira vez).", file=sys.stderr)
        return WhisperModel(name, device="cpu", compute_type="int8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("audio", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--language", default="pt")
    parser.add_argument("--model", default="small")
    args = parser.parse_args()
    if not args.audio.is_file():
        parser.error("o arquivo de áudio não existe")
    source = load_wav_16k(args.audio) if args.audio.suffix.lower() == ".wav" else str(args.audio)
    segments, info = load_model(args.model).transcribe(
        source, language=args.language, word_timestamps=True, vad_filter=True, beam_size=5)
    result = {"language": info.language, "duration": info.duration, "model": f"faster-whisper-{args.model}",
              "segments": [], "words": []}
    for segment in segments:
        words = [{"text": w.word.strip(), "start": w.start, "end": w.end, "probability": w.probability}
                 for w in (segment.words or [])]
        result["segments"].append({"start": segment.start, "end": segment.end, "text": segment.text.strip(), "words": words})
        result["words"].extend(words)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(result['words'])} palavras em {args.output}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, ValueError) as exc:
        print(f"Erro na transcrição: {exc}", file=sys.stderr)
        sys.exit(1)
