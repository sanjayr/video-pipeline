"""Speak one line for a mini guide's demo video (ui/guides/record.mjs calls this).

    python -m pipeline.guide_voice --provider sarvam --model bulbul:v4-flash --speaker simran_en_narration \
        --language en-IN --out line.wav [--limit-inr 2]      < the words, as UTF-8 on standard input

The line goes through the same voice provider and the same cache as a video's narration, so a paid
line is costed, recorded in the cache, and never paid for twice: recording a demo again reuses every
line whose words and voice have not changed. `--limit-inr` refuses a line that would cost more.
Prints one line of JSON: {"cached": bool, "inr": number, "usd": number, "seconds": number}.
"""
import argparse
import json
import shutil
import sys
import wave
from pathlib import Path

from . import providers
from .cache import Cache
from .settings import cache_dir, load_settings


def speak(provider: str, model: str, speaker: str, language: str, text: str, out: Path, pace: float = 1.0,
          limit_inr: float | None = None) -> dict:
    settings = load_settings()
    voice = providers.voice(provider, settings)
    params = {"speaker": speaker} if speaker else {}
    if pace != 1.0:
        params["pace"] = pace
    # "scene" marks these lines in the cache's records as belonging to the guides, not to a video.
    request = {"provider": provider, "model": model, "params": params, "language": language,
               "scene": "guide", "text": text, "take": 1}
    cost = voice.cost(request)
    if limit_inr is not None and cost["inr"] > limit_inr:
        raise SystemExit(f"This line would cost INR {cost['inr']}, over the limit of {limit_inr}. Nothing was spent.")
    path, sidecar, cached = Cache(cache_dir()).fetch("voice", request, "wav", lambda tmp: voice.synthesize(request, tmp), cost)
    shutil.copyfile(path, out)
    with wave.open(str(out), "rb") as sound:
        seconds = sound.getnframes() / sound.getframerate()
    return {"cached": cached, "inr": 0 if cached else sidecar["cost"]["inr"], "usd": 0 if cached else sidecar["cost"]["usd"],
            "seconds": round(seconds, 3)}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--provider", default="kokoro")
    parser.add_argument("--model", default="kokoro-v1")
    parser.add_argument("--speaker", default="")
    parser.add_argument("--language", default="en-IN")
    parser.add_argument("--pace", type=float, default=1.0)
    parser.add_argument("--limit-inr", type=float, default=None)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    text = sys.stdin.buffer.read().decode("utf-8").strip()
    if not text:
        raise SystemExit("No words to say.")
    try:
        print(json.dumps(speak(args.provider, args.model, args.speaker, args.language, text, Path(args.out), args.pace, args.limit_inr)))
    except (RuntimeError, ValueError, KeyError) as problem:
        raise SystemExit(str(problem))


if __name__ == "__main__":
    main()
