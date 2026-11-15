"""AI video clips through fal.ai, using the fal helper that ships with the ai-video-gen skill.

Needs FAL_KEY in the keys file. Models, prices and limits live in config/settings.yaml.
"""
import math
import os
import shutil
import sys
from pathlib import Path

from .. import ff
from ..settings import load_keys

VIDEO_TYPES = {".mp4", ".mov", ".webm", ".mkv"}


class FalPicture:
    def __init__(self, settings: dict):
        self.settings = settings
        self.config = settings["providers"]["fal"]

    def _model(self, name: str) -> dict:
        if name not in self.config["models"]:
            raise ValueError(f"fal model '{name}' is not listed under providers.fal.models in config/settings.yaml")
        return self.config["models"][name]

    def cost(self, request: dict) -> dict:
        return {"usd": round(request["seconds"] * self._model(request["model"])["usd_per_second"], 4), "inr": 0}

    def clip_seconds(self, wanted: float) -> float:
        """These models take whole seconds; ask for the next whole second above the narration."""
        seconds = max(self.config["min_seconds"], math.ceil(wanted - 1e-6))
        if seconds > self.config["max_seconds"]:
            raise ValueError(f"A scene needs {wanted:.1f}s but one clip can be at most "
                             f"{self.config['max_seconds']}s. Split the scene in two.")
        return float(seconds)

    def generate(self, request: dict, out: Path) -> None:
        key = load_keys(self.settings).get("FAL_KEY")
        if not key:
            raise RuntimeError(f"FAL_KEY is missing from {self.settings['keys_file']}")
        os.environ["FAL_KEY"] = key
        if self.config["falkit_dir"] not in sys.path:
            sys.path.insert(0, self.config["falkit_dir"])
        import falkit

        model = self._model(request["model"])
        params = request["params"]
        args, _ = falkit.build_args(
            request["model"],
            {"prompt": request["prompt"] + " No dialogue, no speech, no on-screen text.",
             "duration": request["seconds"], "aspect": params.get("aspect", "16:9"),
             "resolution": params.get("resolution", model.get("resolution"))},
            extra={**model.get("extra", {}), **params.get("extra", {})})
        work = out.with_name(out.stem + ".fal")
        try:
            result = falkit.run(request["model"], args, work, request["scene"], force=True, quiet=True)
            videos = [f for f in result["files"] if Path(f).suffix.lower() in VIDEO_TYPES]
            if not videos:
                raise RuntimeError(f"fal returned no video for {request['scene']}")
            # Drop any audio the model made, so it can never leak into the mix.
            ff.ffmpeg(["-i", videos[0], "-an", "-c:v", "copy", "-movflags", "+faststart", out])
        finally:
            shutil.rmtree(work, ignore_errors=True)
