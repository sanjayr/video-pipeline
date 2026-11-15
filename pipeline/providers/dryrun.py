"""Free stand-in providers: a quiet tone for the voice, a labelled colour card for each clip.

They let the whole edit be built and reviewed before any money is spent.
`params.fake_usd_per_second` / `params.fake_inr_per_10k_chars` simulate a price so the
budget gate can be exercised.
"""
import hashlib
import math
import struct
import wave
from pathlib import Path

from .. import ff

CHARS_PER_SECOND = 15


class DryRunVoice:
    def __init__(self, settings: dict):
        self.rate = settings["voice"]["sample_rate"]

    def cost(self, request: dict) -> dict:
        per_10k = request["params"].get("fake_inr_per_10k_chars", 0)
        return {"usd": 0, "inr": round(len(request["text"]) / 10000 * per_10k, 4)}

    def synthesize(self, request: dict, out: Path) -> None:
        seconds = max(0.8, len(request["text"]) / CHARS_PER_SECOND)
        n = int(seconds * self.rate)
        fade = int(0.02 * self.rate)
        frames = bytearray()
        for i in range(n):
            gain = min(1.0, i / fade, (n - i) / fade)
            frames += struct.pack("<h", int(3000 * gain * math.sin(2 * math.pi * 220 * i / self.rate)))
        with wave.open(str(out), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(self.rate)
            w.writeframes(bytes(frames))


class DryRunPicture:
    def __init__(self, settings: dict):
        self.fps = settings["fps"]

    def cost(self, request: dict) -> dict:
        per_second = request["params"].get("fake_usd_per_second", 0)
        return {"usd": round(request["seconds"] * per_second, 4), "inr": 0}

    def clip_seconds(self, wanted: float) -> float:
        return wanted

    def generate(self, request: dict, out: Path) -> None:
        colour = hashlib.sha256(request["scene"].encode()).hexdigest()[:6]
        # Two short centred lines, so the label survives the centre crop to 9:16.
        lines = [(f"{request['scene']}  DRY RUN", 40, -30), (request["prompt"][:26], 26, 30)]
        labels, draws = [], []
        for i, (text, size, offset) in enumerate(lines):
            label = out.with_suffix(f".{i}.txt")
            label.write_text(text, encoding="utf-8")
            labels.append(label)
            draws.append("drawtext=fontfile='C\\:/Windows/Fonts/arial.ttf'"
                         f":textfile={ff.filter_path(label)}:fontsize={size}:fontcolor=white"
                         f":box=1:boxcolor=black@0.5:boxborderw=12:x=(w-text_w)/2:y=(h-text_h)/2+{offset}")
        try:
            ff.ffmpeg([
                "-f", "lavfi",
                "-i", f"color=c=0x{colour}:s=1280x720:r={self.fps}:d={request['seconds']}",
                "-vf", ",".join(draws),
                "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-an", out,
            ])
        finally:
            for label in labels:
                label.unlink(missing_ok=True)
