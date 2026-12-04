"""Scene pictures through Google Flow, driven by the Flow MCP tool in its own Chrome window.

Two steps, with the owner's approval between them: a still image for the scene (Nano Banana), then
that approved image turned into a clip (image to video). Nothing is charged: Flow counts each one
against the Google account's credits. Flow has no API, so the tool (github.com/GTAI-1/flow-mcp, the
folder in settings `providers.flow.server`) works Flow's own page in a separate Chrome that the owner
signed in to once with `npm run login`. The studio talks to the tool's local address; when the tool is
not already running (Claude Code or Flow Studio starts it too) the studio starts it. Models and limits
live in config/settings.yaml.
"""
import atexit
import json
import math
import os
import shutil
import subprocess
import time
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image

from .. import ff

IMAGE_TYPES = {".png", ".jpg", ".jpeg", ".webp"}
VIDEO_TYPES = {".mp4", ".mov", ".webm"}
SIGN_IN = ("Google Flow is not signed in. In the Flow tool's folder run `npm run login`, sign in to Google in the "
           "Chrome window that opens, open a Flow project and leave that window open, then try again.")
_started = None  # the tool, when the studio had to start it; kept so it stays up between requests


def _home() -> Path:
    return Path(os.environ.get("FLOW_MCP_HOME") or Path.home() / ".flow-mcp")


def installed(config: dict) -> bool:
    return Path(config["server"]).is_file() and bool(shutil.which("node"))


def running(config: dict) -> bool:
    """Whether the Flow tool is answering at its local address."""
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{config['port']}/api/health", timeout=3) as answer:
            return json.loads(answer.read()).get("name") == "flow-mcp"
    except (OSError, ValueError):
        return False


def start(config: dict) -> None:
    """Make sure the Flow tool is running, starting it when nothing else has."""
    global _started
    if running(config):
        return
    if not installed(config):
        raise RuntimeError(f"Google Flow is not set up on this computer: the Flow tool is missing ({config['server']}).")
    if _started is None or _started.poll() is not None:
        # The tool keeps running after its starter has gone, so it is ended when the studio stops.
        if _started is None:
            atexit.register(lambda: _started and _started.poll() is None and _started.terminate())
        _started = subprocess.Popen([shutil.which("node"), str(config["server"])], stdin=subprocess.PIPE,
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    for _ in range(40):
        if running(config):
            return
        time.sleep(0.5)
    raise RuntimeError(f"The Flow tool did not start. Another program may be using port {config['port']}.")


def call(config: dict, method: str, body: dict | None = None, seconds: float = 120) -> dict | list:
    """One request to the Flow tool. Its reason comes back as a RuntimeError in its own words."""
    try:
        token = (_home() / "token").read_text(encoding="utf-8").strip()
    except OSError:
        raise RuntimeError("The Flow tool is running but its pass could not be read. Restart it and try again.") from None
    request = urllib.request.Request(f"http://127.0.0.1:{config['port']}/api/{method}", data=json.dumps(body or {}).encode(),
                                     headers={"content-type": "application/json", "x-flow-token": token}, method="POST")
    try:
        with urllib.request.urlopen(request, timeout=seconds) as answer:
            return json.loads(answer.read())
    except urllib.error.HTTPError as error:
        try:
            reason = json.loads(error.read()).get("error") or str(error)
        except ValueError:
            reason = str(error)
        raise RuntimeError(reason) from None
    except TimeoutError:
        raise RuntimeError("Google Flow took too long. Check that its Chrome window is still open.") from None
    except OSError as error:
        raise RuntimeError(f"The Flow tool stopped answering: {error}") from None


def scene_from(mode: str, prompt: str, options: list, config: dict) -> dict:
    """The tool's own request for one image or clip, from the studio's request (kept as name and value pairs)."""
    given, cast = {}, []
    for name, value in zip(options[::2], options[1::2]):
        if name == "--character":
            cast.append(f"asset:{value}")
        else:
            given[name] = value
    model = str(given.get("--model", ""))
    scene = {"prompt": prompt, "type": "image" if mode == "flow-text-to-image" else "video",
             "model": config["labels"].get(model, model), "aspect_ratio": str(given["--aspect-ratio"]),
             "max_credits": config["max_credits"]}
    if scene["type"] == "video":
        scene["duration"] = int(given["--duration"])
        if not scene["model"].lower().startswith("veo"):  # only the Omni models offer a choice
            scene["resolution"] = str(given["--resolution"])
    if "--image" in given:
        scene["first_frame"] = str(Path(given["--image"]).resolve())
    elif cast:  # Flow takes a first frame or references, never both; the approved image already shows the cast
        scene["reference_images"] = cast[:3]
    return scene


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

    def check(self) -> None:
        """Stop with plain words if Flow cannot generate right now. Opens Flow's Chrome window when it is closed."""
        start(self.config)
        state = call(self.config, "status", {"detailed": False})["flow"]
        if not state.get("signedIn"):
            raise RuntimeError(SIGN_IN)
        if not state.get("inProject"):
            raise RuntimeError("No Flow project is open. Open or create a project in Google Flow's Chrome window, "
                               "leave it open, then try again.")

    def _create(self, mode: str, prompt: str, options: list, folder: str, minutes: int) -> list:
        """Queue one image or clip with the Flow tool and wait for its files."""
        self.check()
        if mode == "flow-create-character":
            # The tool draws the portrait from the description and builds the character from it by itself,
            # so the turnaround request ("--body") is not sent.
            name = str(options[options.index("--name") + 1])
            if any(c["name"].lower() == name.lower() for c in call(self.config, "characters")):
                raise RuntimeError(f"{name} already exists in the open Flow project.")
            made = call(self.config, "character", {"name": name, "describe": prompt[:1200]}, seconds=minutes * 60)
            return [Path(made["portrait"])] if made.get("portrait") and Path(made["portrait"]).is_file() else []
        job = call(self.config, "generate", {"project": folder, "scenes": [scene_from(mode, prompt, options, self.config)]})["jobs"][0]
        deadline = time.monotonic() + minutes * 60
        while job["status"] in ("queued", "running"):
            if time.monotonic() > deadline:
                call(self.config, "cancel", {"job_id": job["id"]})
                raise RuntimeError("Google Flow took too long. Check that its Chrome window is still open.")
            job = call(self.config, "wait", {"job_ids": [job["id"]], "timeout_seconds": 30}, seconds=90)["jobs"][0]
        files = [Path(f) for f in job.get("files") or [] if Path(f).is_file()]
        if not files:
            detail = job.get("error") or job.get("note") or "no file was saved"
            if "policy" in detail.lower() or "violat" in detail.lower():
                raise RuntimeError(f"Google Flow refused this description on its content rules: {detail} "
                                   "Reword the description and try again.")
            if "credit" in detail.lower():
                raise RuntimeError(f"Google Flow's credits do not cover this: {detail}")
            raise RuntimeError(f"Google Flow did not make it: {detail}")
        return files

    @staticmethod
    def _cast(request: dict) -> list:
        """Flow characters who appear, by the names they were made under in the open Flow project."""
        return [part for name in request.get("cast", []) for part in ("--character", name)]

    def character(self, request: dict, out: Path) -> None:
        """Make a reusable character in the open Flow project and keep its portrait.
        request: {"name", "prompt", "body"} from project.character_request."""
        files = self._create("flow-create-character", request["prompt"],
                             ["--name", request["name"], "--body", request["body"]],
                             "video-studio-characters", self.config["character_minutes"])
        pictures = [f for f in files if f.suffix.lower() in IMAGE_TYPES]
        if not pictures:
            raise RuntimeError(f"Google Flow returned no picture of {request['name']}.")
        with Image.open(pictures[0]) as image:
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
