"""ElevenLabs text-to-speech, reached through fal.ai with the fal helper that ships with the ai-video-gen skill.

Needs FAL_KEY in the keys file and a balance on the fal.ai account. Models, prices and voices live in
config/settings.yaml (providers.elevenlabs). The inputs were read from fal's own description of the model on
2026-11-16: text, voice, stability, language_code, output_format.
"""
import os
import shutil
import sys
from pathlib import Path

from .. import ff
from ..settings import load_keys

AUDIO_TYPES = {".mp3", ".wav", ".ogg", ".opus", ".flac", ".m4a"}


class ElevenLabsVoice:
    def __init__(self, settings: dict):
        self.settings = settings
        self.config = settings["providers"]["elevenlabs"]
        self.rate = settings["voice"]["sample_rate"]

    def _price(self, model: str) -> float:
        if model not in self.config["usd_per_1000_chars"]:
            raise ValueError(f"No price for ElevenLabs model '{model}' in config/settings.yaml")
        return self.config["usd_per_1000_chars"][model]

    def cost(self, request: dict) -> dict:
        return {"usd": round(len(request["text"]) / 1000 * self._price(request["model"]), 4), "inr": 0}

    def synthesize(self, request: dict, out: Path) -> None:
        self._price(request["model"])  # a model the studio does not know is refused before anything is spent
        key = load_keys(self.settings).get("FAL_KEY")
        if not key:
            raise RuntimeError(f"FAL_KEY is missing from {self.settings['keys_file']}. ElevenLabs is reached through fal.ai.")
        os.environ["FAL_KEY"] = key
        helper = self.settings["providers"]["fal"]["falkit_dir"]
        if helper not in sys.path:
            sys.path.insert(0, helper)
        import falkit

        params = request["params"]
        args = {"text": request["text"], "voice": params.get("speaker") or self.config["voices"][0],
                "stability": params.get("stability", self.config["controls"]["stability"][2]),
                "language_code": str(request["language"]).split("-")[0], "output_format": "mp3_44100_192"}
        work = out.with_name(out.stem + ".elevenlabs")
        try:
            try:
                result = falkit.run(request["model"], args, work, request["scene"], force=True, quiet=True)
            except Exception as error:
                words = str(error)
                if "balance" in words.lower() or "locked" in words.lower():
                    raise RuntimeError("The fal.ai account has no balance left, so ElevenLabs cannot be used. "
                                       "Top it up at fal.ai/dashboard/billing, then record again.") from None
                raise RuntimeError(f"ElevenLabs could not say this line: {words[:300]}") from None
            sounds = [f for f in result["files"] if Path(f).suffix.lower() in AUDIO_TYPES]
            if not sounds:
                raise RuntimeError(f"ElevenLabs returned no sound for {request['scene']}")
            pace = float(params.get("pace", 1.0))
            ff.ffmpeg(["-i", sounds[0], *(["-filter:a", f"atempo={pace:.3f}"] if abs(pace - 1) > 0.005 else []),
                       "-ar", self.rate, "-ac", 1, "-c:a", "pcm_s16le", out])
        finally:
            shutil.rmtree(work, ignore_errors=True)
