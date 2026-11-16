"""Footage for one scene from Google Flow or Google Veo, as an alternative to Claude Code's animation.

Both are reached through Google Flow in the owner's own Chrome (the Flow Connector extension), signed in to
their Google account: "flow" uses Flow's own video model, "veo" uses Veo. One scene at a time, straight from
the scene's description to a clip. The clip is kept in the project's assets and becomes the scene's picture
(`visual.file`, with `made_with` saying which maker); the scene's animation and plain layout stay, so the
owner can switch back at any time.
"""
import json
import math
from pathlib import Path

import yaml

from . import ff
from .project import load, picture_aspect
from .providers.flow import VIDEO_TYPES, FlowPicture
from .settings import load_settings
from .writer import WriterError

MAKERS = {"flow": "Google Flow", "veo": "Google Veo"}
OWN = "own"  # a clip the owner made outside the studio and uploaded for one scene
CLIPS = (*MAKERS, OWN)  # every `made_with` whose picture is the file in `visual.file`
IMAGE_TYPES = {".png", ".jpg", ".jpeg", ".webp"}


def _keep(source: Path, saved: Path) -> None:
    """A clip as the studio keeps it: MP4 every browser plays, without its sound, in the standard video range."""
    ff.ffmpeg(["-i", source, "-an", "-vf", "scale=out_range=tv,format=yuv420p", "-c:v", "libx264", "-crf", 17,
               "-preset", "medium", "-pix_fmt", "yuv420p", "-color_range", "tv", "-movflags", "+faststart", saved])


def _planned(project_dir: Path, scene: dict) -> float:
    from .film import planned_seconds
    return planned_seconds(project_dir, scene)


def describe(data: dict, scene: dict) -> str:
    """What is asked for: the scene's own description, then the video's look, then what must stay out."""
    plan = scene.get("plan") or {}
    words = plan.get("prompt") or scene["visual"].get("prompt") or scene["narration"]
    camera = ", ".join(str(plan[key]).strip().rstrip(".") for key in ("shot_type", "camera_angle", "movement") if str(plan.get(key) or "").strip())
    style = (data.get("script") or {}).get("style") or {}
    look = " ".join(str(style[key]).rstrip(".") + "." for key in ("video_style", "lighting", "palette") if style.get(key))
    return " ".join(part for part in (words.strip(), f"Camera: {camera}." if camera else "", look,
                                      "No on-screen text, no captions, no logos, no watermarks. No dialogue or speech.") if part)


def make(project_dir: Path, scene_id: str, maker: str, prompt: str = "", say=print, provider=None) -> str:
    """Make one scene's clip with Google Flow or Veo and make it the scene's picture. `prompt`, when given,
    replaces the scene's description first (that is how the owner corrects a clip). Returns the clip's path
    inside the project. On failure the scene is left as it was."""
    project_dir = Path(project_dir)
    if maker not in MAKERS:
        raise WriterError("Choose Google Flow or Google Veo.")
    settings = load_settings()
    config = settings["providers"]["flow"]
    file = project_dir / "project.yaml"
    data = yaml.safe_load(file.read_text(encoding="utf-8"))
    scene = next((s for s in data["scenes"] if s["id"] == scene_id), None)
    if not scene:
        raise WriterError("That scene is not in this video.")
    if prompt.strip():
        scene.setdefault("plan", {})["prompt"] = " ".join(prompt.split())
    model = config["footage"][maker]
    wanted = _planned(project_dir, scene)
    # Veo makes eight seconds, always; Flow's own model makes any whole length it allows.
    seconds = 8 if maker == "veo" else int(min(config["max_seconds"], max(config["min_seconds"], math.ceil(wanted - 1e-6))))
    aspect = picture_aspect(load(project_dir))
    provider = provider or FlowPicture(settings)
    say(f"footage   {scene_id}  {MAKERS[maker]} is making a {seconds} s clip ({model}, {aspect})")
    try:
        files = provider._create("flow-text-to-video", describe(data, scene),
                                 ["--model", model, "--duration", seconds, "--aspect-ratio", aspect,
                                  "--resolution", config["resolution"]],
                                 f"video-studio-{project_dir.name}-{scene_id}", config["video_minutes"])
    except RuntimeError as error:
        raise WriterError(str(error)) from None
    videos = [f for f in files if f.suffix.lower() in VIDEO_TYPES]
    if not videos:
        raise WriterError(f"{MAKERS[maker]} returned no video for this scene.")
    assets = project_dir / "assets"
    assets.mkdir(exist_ok=True)
    take = len(list(assets.glob(f"footage-{scene_id}-*.mp4"))) + 1
    saved = f"assets/footage-{scene_id}-{take}.mp4"
    _keep(videos[0], project_dir / saved)  # without the sound the model made
    made = float(ff.probe(project_dir / saved)["format"]["duration"])

    # Re-read: the owner may have saved other changes while the clip was being made.
    data = yaml.safe_load(file.read_text(encoding="utf-8"))
    for item in data["scenes"]:
        if item["id"] == scene_id:
            item["visual"]["file"] = saved
            item["made_with"] = maker
            item.pop("final", None)
            if prompt.strip():
                item.setdefault("plan", {})["prompt"] = " ".join(prompt.split())
    file.write_text(yaml.safe_dump(data, sort_keys=False, allow_unicode=True, width=1000), encoding="utf-8", newline="\n")
    with (project_dir / "footage.jsonl").open("a", encoding="utf-8") as log:  # every clip made, in order
        log.write(json.dumps({"scene": scene_id, "maker": maker, "model": model, "file": saved, "seconds": made,
                              "prompt": describe(data, scene)}, ensure_ascii=False) + "\n")
    held = f"; the scene lasts {wanted} s, so its last moment is held" if made < wanted - 0.3 else ""
    say(f"footage   {scene_id}  ready to watch: {made:.1f} s{held}")
    return saved


def _write(file: Path, data: dict) -> None:
    file.write_text(yaml.safe_dump(data, sort_keys=False, allow_unicode=True, width=1000), encoding="utf-8", newline="\n")


def add_own(project_dir: Path, scene_id: str, name: str, content: bytes) -> dict:
    """Make a clip (or a picture) the owner made outside the studio one scene's picture. A video is kept as MP4
    without its sound: the scene's narration is the sound. The scene's animation and layout stay, so removing
    the clip brings them back. Returns {"file", "seconds"}; seconds is None for a picture."""
    project_dir = Path(project_dir)
    ext = Path(name).suffix.lower()
    if ext not in VIDEO_TYPES | IMAGE_TYPES:
        raise WriterError("Please choose a video (MP4, MOV, WebM, MKV) or a picture (PNG, JPG, WebP).")
    file = project_dir / "project.yaml"
    data = yaml.safe_load(file.read_text(encoding="utf-8"))
    scene = next((s for s in data["scenes"] if s["id"] == scene_id), None)
    if not scene:
        raise WriterError("That scene is not in this video.")
    assets = project_dir / "assets"
    assets.mkdir(exist_ok=True)
    take = len(list(assets.glob(f"own-{scene_id}-*"))) + 1
    seconds = None
    if ext in IMAGE_TYPES:
        saved = f"assets/own-{scene_id}-{take}{ext}"
        (project_dir / saved).write_bytes(content)
    else:
        saved = f"assets/own-{scene_id}-{take}.mp4"
        arrived = assets / f"arriving-{scene_id}{ext}"
        arrived.write_bytes(content)
        try:
            _keep(arrived, project_dir / saved)
            seconds = float(ff.probe(project_dir / saved)["format"]["duration"])
        except Exception:
            (project_dir / saved).unlink(missing_ok=True)
            raise WriterError(f"{Path(name).name} could not be read as a video. Export it again as MP4 and retry.") from None
        finally:
            arrived.unlink(missing_ok=True)
    scene["visual"]["file"] = saved
    scene["made_with"] = OWN
    scene.pop("final", None)
    _write(file, data)
    with (project_dir / "footage.jsonl").open("a", encoding="utf-8") as log:
        log.write(json.dumps({"scene": scene_id, "maker": OWN, "file": saved, "seconds": seconds, "from": Path(name).name},
                             ensure_ascii=False) + "\n")
    return {"file": saved, "seconds": seconds}


def remove_own(project_dir: Path, scene_id: str, back: str = "") -> None:
    """Take the owner's own clip off a scene: it goes back to its animation or layout, or to `back` (Google Flow
    or Veo) when that is what makes the rest of the video. The file itself is kept."""
    file = Path(project_dir) / "project.yaml"
    data = yaml.safe_load(file.read_text(encoding="utf-8"))
    for scene in data["scenes"]:
        if scene["id"] == scene_id and scene.get("made_with") == OWN:
            scene.pop("made_with")
            if back in MAKERS:
                scene["made_with"] = back
            scene.pop("final", None)
            if "design" in scene["visual"] or scene["visual"].get("prompt"):
                scene["visual"].pop("file", None)
    _write(file, data)


def set_backdrop(project_dir: Path, scene_id: str, name: str = "", content: bytes = b"") -> str | None:
    """Give a scene a picture that fills the frame behind its animation, or (no file) take it away. The scene's
    animation is written around it the next time it is animated. Returns the picture's path inside the project."""
    project_dir = Path(project_dir)
    file = project_dir / "project.yaml"
    data = yaml.safe_load(file.read_text(encoding="utf-8"))
    scene = next((s for s in data["scenes"] if s["id"] == scene_id), None)
    if not scene:
        raise WriterError("That scene is not in this video.")
    saved = None
    if content:
        ext = Path(name).suffix.lower()
        if ext not in IMAGE_TYPES:
            raise WriterError("Please choose a picture: PNG, JPG or WebP.")
        assets = project_dir / "assets"
        assets.mkdir(exist_ok=True)
        saved = f"assets/backdrop-{scene_id}-{len(list(assets.glob(f'backdrop-{scene_id}-*'))) + 1}{ext}"
        (project_dir / saved).write_bytes(content)
        scene["visual"]["backdrop"] = saved
    else:
        scene["visual"].pop("backdrop", None)
    _write(file, data)
    return saved
