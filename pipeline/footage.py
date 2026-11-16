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


def _planned(project_dir: Path, scene: dict) -> float:
    from .film import planned_seconds
    return planned_seconds(project_dir, scene)


def describe(data: dict, scene: dict) -> str:
    """What is asked for: the scene's own description, then the video's look, then what must stay out."""
    words = (scene.get("plan") or {}).get("prompt") or scene["visual"].get("prompt") or scene["narration"]
    style = (data.get("script") or {}).get("style") or {}
    look = " ".join(str(style[key]).rstrip(".") + "." for key in ("video_style", "lighting", "palette") if style.get(key))
    return " ".join(part for part in (words.strip(), look,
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
    # Without the sound the model made, in the standard video range, as for the owner's own files.
    ff.ffmpeg(["-i", videos[0], "-an", "-vf", "scale=out_range=tv,format=yuv420p", "-c:v", "libx264", "-crf", 17,
               "-preset", "medium", "-pix_fmt", "yuv420p", "-color_range", "tv", "-movflags", "+faststart", project_dir / saved])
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
