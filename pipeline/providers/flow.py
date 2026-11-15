"""Scene pictures through Google Flow, driven in the owner's own browser by the `flow-auto` tool.

Two steps, with the owner's approval between them: a still image for the scene (Nano Banana), then
that approved image turned into a clip (image to video). Nothing is charged: Flow counts each one
against the Google account's daily allowance. Flow has no API, so this needs a browser window with
flow.google.com open, signed in and visible on screen. Models and limits live in config/settings.yaml.
"""
import json
import math
import shutil
import subprocess
from pathlib import Path

from PIL import Image

from .. import ff

IMAGE_TYPES = {".png", ".jpg", ".jpeg", ".webp"}
VIDEO_TYPES = {".mp4", ".mov", ".webm"}


def files_in(output: str) -> tuple:
    """What `flow-auto ... --wait --json` reported: (files it saved, the reason if it failed)."""
    files, errors = [], []

    def walk(value) -> None:
        if isinstance(value, dict):
            for item in value.get("files") or []:
                files.append(item.get("path") if isinstance(item, dict) else item)
            if isinstance(value.get("error"), str) and value["error"]:
                errors.append(value["error"])
            for child in value.values():
                if isinstance(child, (dict, list)):
                    walk(child)
        elif isinstance(value, list):
            for child in value:
                walk(child)

    text = output.strip()
    starts = [i for i in (text.find("{"), text.find("[")) if i >= 0]
    if starts:  # the report may follow a line or two of notices
        try:
            walk(json.loads(text[min(starts):]))
        except json.JSONDecodeError:
            pass
    if not files:  # plain output: one saved file per line
        files = [line.strip() for line in output.splitlines() if Path(line.strip()).suffix.lower() in IMAGE_TYPES | VIDEO_TYPES]
    return [Path(f) for f in dict.fromkeys(f for f in files if f)], "; ".join(dict.fromkeys(errors))


class FlowPicture:
    needs_still = True  # a scene needs an approved image before its clip can be made

    def __init__(self, settings: dict):
        self.config = settings["providers"]["flow"]

    def cost(self, request: dict) -> dict:
        return {"usd": 0, "inr": 0}

    def clip_seconds(self, wanted: float) -> float:
        """Flow makes whole seconds; ask for the next whole second above the narration."""
        seconds = max(self.config["min_seconds"], math.ceil(wanted - 1e-6))
        if seconds > self.config["max_seconds"]:
            raise ValueError(f"A scene needs {wanted:.1f}s but one Flow clip can be at most "
                             f"{self.config['max_seconds']}s. Split the scene in two.")
        return float(seconds)

    def _tool(self) -> str:
        tool = shutil.which("flow-auto")
        if not tool:
            raise RuntimeError("Google Flow is not set up on this computer: the flow-auto tool is missing.")
        return tool

    def check(self) -> None:
        """Stop with plain words if Flow cannot generate right now."""
        status = subprocess.run([self._tool(), "status", "--site", "flow"], capture_output=True, text=True,
                                encoding="utf-8", errors="replace", timeout=90).stdout
        if "NOT CONNECTED" in status or "connected" not in status:
            raise RuntimeError("Google Flow is not connected. Open Chrome with the Flow Connector extension and a "
                               "flow.google.com tab, signed in to Google, then try again.")
        if "TWO places" in status:
            raise RuntimeError("The Flow Connector extension is open in two browsers. Close one of them, then try again.")
        if "HIDDEN" in status:
            raise RuntimeError("The Google Flow tab is hidden. Bring the browser window with flow.google.com to the "
                               "front and keep it visible (for example on one half of the screen), then try again.")

    def _create(self, mode: str, prompt: str, options: list, folder: str, minutes: int) -> list:
        self.check()
        command = [self._tool(), "generate", "create", mode, *[str(o) for o in options], "--folder", folder,
                   "--wait", "--wait-timeout", str(minutes), "--json"]
        try:  # the words go in on standard input, so nothing in them can be misread as an option
            result = subprocess.run(command, input=prompt, capture_output=True, text=True, encoding="utf-8",
                                    errors="replace", timeout=minutes * 60 + 120)
        except subprocess.TimeoutExpired:
            raise RuntimeError("Google Flow took too long. Check that its browser window is still visible.") from None
        files, reason = files_in(result.stdout)
        files = [f for f in files if f.is_file()]
        if not files:
            detail = reason or (result.stderr or result.stdout).strip()[-400:] or "no file was saved"
            if "policy" in detail.lower():
                raise RuntimeError(f"Google Flow refused this description on its content rules: {detail} "
                                   "Reword the description and try again.")
            if "daily limit" in detail.lower():
                raise RuntimeError(f"Today's Google Flow allowance is used up: {detail}")
            raise RuntimeError(f"Google Flow did not make it: {detail}")
        return files

    @staticmethod
    def _cast(request: dict) -> list:
        """Flow characters who appear, by the names they were made under in the open Flow project."""
        return [part for name in request.get("cast", []) for part in ("--character", name)]

    def character(self, request: dict, out: Path) -> None:
        """Make a reusable character in Flow (portrait and turnaround sheet) and keep its portrait.
        request: {"name", "prompt", "body"} from project.character_request."""
        files = self._create("flow-create-character", request["prompt"],
                             ["--name", request["name"], "--body", request["body"]],
                             "video-studio-characters", self.config["character_minutes"])
        pictures = [f for f in files if f.suffix.lower() in IMAGE_TYPES]
        if not pictures:
            raise RuntimeError(f"Google Flow returned no picture of {request['name']}.")
        with Image.open(pictures[0]) as image:  # the first file is the portrait, the second the turnaround sheet
            image.convert("RGB").save(out, "JPEG", quality=95)

    def image(self, request: dict, out: Path) -> None:
        """A still for a scene. request: {"model", "prompt", "aspect", "folder"}."""
        files = self._create("flow-text-to-image", request["prompt"],
                             ["--model", request["model"], "--aspect-ratio", request["aspect"], "--outputs", 1,
                              *self._cast(request)],
                             request.get("folder", "video-studio"), self.config["image_minutes"])
        pictures = [f for f in files if f.suffix.lower() in IMAGE_TYPES]
        if not pictures:
            raise RuntimeError("Google Flow returned no image.")
        with Image.open(pictures[0]) as image:
            image.convert("RGB").save(out, "JPEG", quality=95)

    def generate(self, request: dict, out: Path, still: Path) -> None:
        """The approved still turned into a clip of exactly request["seconds"]."""
        seconds = request["seconds"]
        files = self._create(
            "flow-frame-to-video", request["prompt"] + " No dialogue, no speech, no on-screen text.",
            ["--image", still, "--model", request["model"], "--duration", int(seconds),
             "--aspect-ratio", request["params"].get("aspect", "16:9"), "--resolution", self.config["resolution"],
             *self._cast(request)],
            f"video-studio-{request['scene']}", self.config["video_minutes"])
        videos = [f for f in files if f.suffix.lower() in VIDEO_TYPES]
        if not videos:
            raise RuntimeError(f"Google Flow returned no video for {request['scene']}")
        made = float(ff.probe(videos[0])["format"]["duration"])
        if made < seconds - 0.2:
            raise RuntimeError(f"Google Flow made a {made:.1f}s clip but the scene needs {seconds:.0f}s. "
                               "This account's Flow may only offer 4, 6, 8 or 10 seconds; lengthen or shorten the scene.")
        # Exactly the asked length, without any sound the model made.
        # Standard video range too, as for the owner's own files (media.own_clip).
        ff.ffmpeg(["-i", videos[0], "-t", seconds, "-an", "-vf", "scale=out_range=tv,format=yuv420p",
                   "-c:v", "libx264", "-crf", 17, "-preset", "medium", "-pix_fmt", "yuv420p", "-color_range", "tv",
                   "-movflags", "+faststart", out])
