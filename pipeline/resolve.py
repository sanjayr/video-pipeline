"""DaVinci Resolve hand-off: a built video laid out as a Resolve timeline, and the edited video taken back.

Resolve's free edition cannot be driven by another program, so the studio does not control it. Instead it
writes a folder Resolve opens with File > Import > Timeline: every scene as its own clip, every voice line
as its own sound clip, the music, the caption file and the logo, plus an FCPXML timeline that puts them in
order. Nothing here is generated again: the files are the ones the last build made, taken from the cache.
"""
import json
import os
import shutil
import subprocess
import wave
from datetime import datetime, timezone
from pathlib import Path
from xml.sax.saxutils import quoteattr

from . import ff
from .cache import Cache
from .project import deliverable_name, load
from .run import Stop
from .settings import cache_dir, load_local, load_settings

VIDEO_TYPES = {".mp4", ".mov", ".mkv", ".webm"}
PLACES = [r"C:\Program Files\Blackmagic Design\DaVinci Resolve\Resolve.exe",
          r"D:\Program Files\Blackmagic Design\DaVinci Resolve\Resolve.exe"]

README = """{title} - {shape} timeline for DaVinci Resolve
Made by Knobly Studio on {made}.

OPEN IT
1. Start DaVinci Resolve and open (or create) a project.
2. File > Import > Timeline... and choose "{timeline}" in this folder.
3. Keep "Automatically import source clips into media pool" ticked and press OK.
   If Resolve asks where the clips are, point it at the "media" folder next to this file.

WHAT IS ON THE TIMELINE
- Video 1: {scenes} scene clips in order{extras}, exactly as long as in the studio's build.
- Audio 1: each scene's voice line, starting with its scene.
{music}
WHAT IS IN THE FOLDER BUT NOT ON THE TIMELINE
- captions.srt: the captions. Drag it from the media pool onto the timeline to get a subtitle track.
- soundtrack_as_built.wav: the narration{and_music} exactly as the studio mixed it, for reference.
{logo}
The scene clips are clean: no logo, captions or fades between scenes are burned into them, so you can
add your own in Resolve.

WHEN YOU HAVE FINISHED
Export from Resolve's Deliver page (MP4, H.264, {width} x {height}, {fps} frames a second), then in Knobly
Studio open this video's Export Studio and press "Add the edited video". It is kept with the video's other
finished files and published with them.
"""


def program() -> str | None:
    """Where DaVinci Resolve is installed on this computer, if it is."""
    for place in [load_local().get("resolve_path"), *PLACES]:
        if place and Path(place).is_file():
            return str(place)
    return None


def _frames(seconds: float, fps: int) -> int:
    return max(round(seconds * fps), 1)


def _time(frames: int, fps: int) -> str:
    return f"{frames}/{fps}s" if frames else "0s"


def _still_clip(out: Path, image: Path, seconds: float, width: int, height: int, fps: int, fade: float = 0) -> None:
    """A picture (opening thumbnail, end card) as a short clip, so the whole timeline is ordinary video."""
    look = f"scale={width}:{height},setsar=1,format=yuv420p" + (f",fade=t=in:st=0:d={fade}" if fade else "")
    ff.ffmpeg(["-loop", 1, "-framerate", fps, "-t", seconds, "-i", image, "-vf", look,
               "-c:v", "libx264", "-crf", 18, "-pix_fmt", "yuv420p", "-r", fps, out])


def _put(source: Path, target: Path) -> None:
    """A cached file under a readable name, without using disk space twice where the disk allows it."""
    target.unlink(missing_ok=True)
    try:
        os.link(source, target)
    except OSError:
        shutil.copy2(source, target)


def _sound(path: Path) -> dict:
    """Length and layout of a sound file, as the timeline needs them."""
    if path.suffix.lower() == ".wav":
        with wave.open(str(path), "rb") as w:
            return {"seconds": w.getnframes() / w.getframerate(), "rate": w.getframerate(), "channels": w.getnchannels()}
    stream = next(s for s in ff.probe(path)["streams"] if s["codec_type"] == "audio")
    return {"seconds": float(stream.get("duration") or ff.probe(path)["format"]["duration"]),
            "rate": int(stream["sample_rate"]), "channels": int(stream["channels"])}


def fcpxml(name: str, width: int, height: int, fps: int, clips: list, music: dict | None = None) -> str:
    """An FCPXML 1.8 timeline (the version Resolve reads most reliably).

    clips: [{"name", "file", "frames", "voice": {"name", "file", "seconds", "rate", "channels"} or None}], in order.
    music: {"name", "file", "seconds", "rate", "channels"} laid under the whole timeline from its start."""
    total = sum(clip["frames"] for clip in clips)
    standard = {(1920, 1080): f"FFVideoFormat1080p{fps}", (1280, 720): f"FFVideoFormat720p{fps}",
                (3840, 2160): f"FFVideoFormat2160p{fps}"}
    form = standard.get((width, height), f"FFVideoFormat{width}x{height}p{fps}")
    resources = [f'<format id="r1" name="{form}" frameDuration="1/{fps}s" width="{width}" height="{height}"/>']
    spine, at, number = [], 0, 1

    def sound_asset(sound: dict) -> tuple:
        nonlocal number
        number += 1
        resources.append(
            f'<asset id="r{number}" name={quoteattr(sound["name"])} src={quoteattr(Path(sound["file"]).as_uri())} '
            f'start="0s" duration="{_time(_frames(sound["seconds"], fps), fps)}" hasAudio="1" audioSources="1" '
            f'audioChannels="{sound["channels"]}" audioRate="{sound["rate"]}"/>')
        return f"r{number}", _frames(sound["seconds"], fps)

    for index, clip in enumerate(clips):
        number += 1
        video_ref = f"r{number}"
        length = _time(clip["frames"], fps)
        resources.append(
            f'<asset id="r{number}" name={quoteattr(clip["name"])} src={quoteattr(Path(clip["file"]).as_uri())} '
            f'start="0s" duration="{length}" hasVideo="1" format="r1"/>')
        inside = []
        if clip.get("voice"):
            ref, frames = sound_asset(clip["voice"])
            inside.append(f'<asset-clip name={quoteattr(clip["voice"]["name"])} ref="{ref}" lane="-1" offset="0s" '
                          f'start="0s" duration="{_time(min(frames, clip["frames"]), fps)}" audioRole="dialogue"/>')
        if music and index == 0:
            ref, frames = sound_asset(music)
            inside.append(f'<asset-clip name={quoteattr(music["name"])} ref="{ref}" lane="-2" offset="0s" '
                          f'start="0s" duration="{_time(min(frames, total), fps)}" audioRole="music"/>')
        head = (f'<asset-clip name={quoteattr(clip["name"])} ref="{video_ref}" offset="{_time(at, fps)}" start="0s" '
                f'duration="{length}" format="r1" tcFormat="NDF"')
        spine.append(head + (">\n              " + "\n              ".join(inside) + "\n            </asset-clip>" if inside else "/>"))
        at += clip["frames"]

    return ('<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE fcpxml>\n<fcpxml version="1.8">\n  <resources>\n    '
            + "\n    ".join(resources) + "\n  </resources>\n  <library>\n"
            f'    <event name={quoteattr(name)}>\n      <project name={quoteattr(name)}>\n'
            f'        <sequence format="r1" duration="{_time(total, fps)}" tcStart="0s" tcFormat="NDF" '
            'audioLayout="stereo" audioRate="48k">\n          <spine>\n            '
            + "\n            ".join(spine) +
            "\n          </spine>\n        </sequence>\n      </project>\n    </event>\n  </library>\n</fcpxml>\n")


def _built(pdir: Path) -> tuple:
    """(manifest, the full-size finished file of each format) for a video, or a plain refusal."""
    manifest = json.loads((pdir / "manifest.json").read_text(encoding="utf-8")) if (pdir / "manifest.json").is_file() else {}
    full = {d["format"]: d for d in manifest.get("deliverables", []) if not d["variant"] and (pdir / d["file"]).is_file()}
    return manifest, full


def package(project_dir: Path, say=print) -> list:
    """Write projects/<name>/resolve/<format>/ for every built format. Returns what `status` reports for them."""
    project = load(project_dir)
    pdir = project["_dir"]
    settings, cache = load_settings(), Cache(cache_dir())
    manifest, full = _built(pdir)
    if not full:
        raise Stop("Build the video first: the Resolve timeline is made from the finished build.", 2)
    timeline = json.loads((pdir / "build" / "timeline.json").read_text(encoding="utf-8"))
    fps = timeline["fps"]
    voices = {v["scene"]: v["key"] for v in manifest.get("voice", [])}
    numbers = {scene["id"]: at for at, scene in enumerate(project["scenes"], 1)}

    for aspect, entry in full.items():
        width, height = settings["aspects"][aspect]
        request = json.loads(cache.path("render", entry["key"], "json").read_text(encoding="utf-8"))["request"]
        gfx = request.get("graphics", {})
        if len(request["scenes"]) != len(timeline["scenes"]):
            raise Stop("The video has changed since it was built. Build it again, then make the Resolve timeline.", 2)
        out = pdir / "resolve" / aspect
        shutil.rmtree(out, ignore_errors=True)
        media = out / "media"
        media.mkdir(parents=True)
        clips = []

        if "opening" in gfx:  # the thumbnail that opens the video
            key, seconds = gfx["opening"]
            _still_clip(media / "00_opening.mp4", cache.path("thumb", key, "png"), seconds, width, height, fps)
            clips.append({"name": "00 Opening", "file": media / "00_opening.mp4", "frames": _frames(seconds, fps)})
        for slot, made in zip(timeline["scenes"], request["scenes"]):
            source = cache.path("clip", made["clip"], "mp4")
            if not source.is_file():
                raise Stop(f"The clip of scene {numbers.get(slot['scene'], slot['scene'])} is no longer in the cache. "
                           "Build the video again, then make the Resolve timeline.", 2)
            label = f"{numbers.get(slot['scene'], 0):02d}_{slot['scene']}"
            _put(source, media / f"{label}.mp4")
            clip = {"name": f"{label.replace('_', ' ')} scene", "file": media / f"{label}.mp4",
                    "frames": _frames(slot["duration"], fps), "voice": None}
            voice = cache.path("voice", voices.get(slot["scene"], ""), "wav")
            if voice.is_file():
                _put(voice, media / f"{label}_voice.wav")
                clip["voice"] = {"name": f"{label.replace('_', ' ')} voice", "file": media / f"{label}_voice.wav",
                                 **_sound(voice)}
            clips.append(clip)
        if "end" in gfx:
            key, seconds, fade = gfx["end"]
            _still_clip(media / "99_end_card.mp4", cache.path("overlay", key, "png"), seconds, width, height, fps, fade)
            clips.append({"name": "99 End card", "file": media / "99_end_card.mp4", "frames": _frames(seconds, fps)})

        music = None
        if project.get("music") and (pdir / project["music"]["file"]).is_file():
            source = pdir / project["music"]["file"]
            shutil.copy2(source, media / f"music{source.suffix.lower()}")
            music = {"name": "Music", "file": media / f"music{source.suffix.lower()}", **_sound(source)}
        logo = None
        if project.get("logo") and (pdir / project["logo"]).is_file():
            logo = f"logo{Path(project['logo']).suffix.lower()}"
            shutil.copy2(pdir / project["logo"], out / logo)
        if (pdir / "build" / "captions.srt").is_file():
            shutil.copy2(pdir / "build" / "captions.srt", out / "captions.srt")
        mix = cache.path("mix", manifest.get("mix", {}).get("key", ""), "wav")
        if mix.is_file():
            _put(mix, out / "soundtrack_as_built.wav")

        stem = Path(entry["file"]).stem
        (out / f"{stem}.fcpxml").write_text(
            fcpxml(f"{project['title']} ({aspect})", width, height, fps, clips, music), encoding="utf-8", newline="\n")
        made = datetime.now(timezone.utc).isoformat(timespec="seconds")
        extras = [what for what, key in (("the opening thumbnail", "opening"), ("the end card", "end")) if key in gfx]
        (out / "READ ME FIRST.txt").write_text(README.format(
            title=project["title"], shape=aspect.replace("x", ":"), made=made[:10], timeline=f"{stem}.fcpxml",
            scenes=len(timeline["scenes"]), extras=(", plus " + " and ".join(extras)) if extras else "",
            music="- Audio 2: the music, from the start, at its own level (the studio's build lowers it under the voice).\n"
            if music else "", and_music=" and music" if music else "",
            logo=f"- {logo}: the brand logo.\n" if logo else "", width=width, height=height, fps=fps),
            encoding="utf-8", newline="\r\n")
        (out / "package.json").write_text(json.dumps(
            {"format": aspect, "render": entry["key"], "made": made, "timeline": f"{stem}.fcpxml",
             "scenes": len(timeline["scenes"])}, indent=2), encoding="utf-8")
        say(f"resolve   ok   {aspect}  {len(clips)} clips on the timeline  ->  resolve/{aspect}/{stem}.fcpxml")
    return status(pdir)["packages"]


def edited_dir(pdir: Path) -> Path:
    return Path(pdir) / "edited"


def edited(pdir: Path) -> list:
    """The videos brought back from Resolve, newest first."""
    folder = edited_dir(pdir)
    files = [p for p in folder.iterdir() if p.suffix.lower() in VIDEO_TYPES] if folder.is_dir() else []
    out = []
    for path in sorted(files, key=lambda p: p.stat().st_mtime, reverse=True):
        note = folder / (path.name + ".json")
        facts = json.loads(note.read_text(encoding="utf-8")) if note.is_file() else {}
        out.append({"name": path.name, "bytes": path.stat().st_size,
                    "added": datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).isoformat(timespec="seconds"),
                    **{k: facts.get(k) for k in ("format", "width", "height", "seconds", "notes")}})
    return out


def status(pdir: Path) -> dict:
    """What the website shows: is Resolve here, which timelines exist, are they current, what has come back."""
    pdir = Path(pdir)
    _, full = _built(pdir)
    packages = []
    for aspect, entry in full.items():
        note = pdir / "resolve" / aspect / "package.json"
        facts = json.loads(note.read_text(encoding="utf-8")) if note.is_file() else None
        packages.append({"format": aspect, "made": facts["made"] if facts else None,
                         "current": bool(facts) and facts["render"] == entry["key"],
                         "timeline": facts["timeline"] if facts else None,
                         "folder": str(pdir / "resolve" / aspect) if facts else None})
    return {"installed": bool(program()), "packages": packages, "edited": edited(pdir)}


def nearest_format(width: int, height: int, settings: dict) -> str:
    """The studio format whose shape is closest to a picture's."""
    return min(settings["aspects"], key=lambda a: abs(settings["aspects"][a][0] / settings["aspects"][a][1] - width / height))


def take_back(project_dir: Path, source: Path, original: str) -> dict:
    """Keep a video exported from Resolve as one of this video's files: edited/<generated name>.<ext>.

    The name follows the finished files' pattern with "edited" at the end; a second edit of the same shape
    replaces the first, which the caller has already moved to trash."""
    project = load(project_dir)
    settings = load_settings()
    try:
        streams = ff.probe(source)
    except RuntimeError as error:
        raise Stop("That file could not be read as a video. Export it from Resolve as MP4 or MOV and try again.", 2) from error
    video = next((s for s in streams["streams"] if s["codec_type"] == "video"), None)
    if not video:
        raise Stop("That file has no picture in it. Export the video from Resolve's Deliver page and try again.", 2)
    width, height = int(video["width"]), int(video["height"])
    seconds = float(streams["format"].get("duration") or 0)
    aspect = nearest_format(width, height, settings)
    notes = []
    if not any(s["codec_type"] == "audio" for s in streams["streams"]):
        notes.append("It has no sound.")
    want_w, want_h = settings["aspects"][aspect]
    if abs(width / height - want_w / want_h) > 0.02:
        notes.append(f"Its shape ({width} x {height}) is not one of the studio's formats; {aspect.replace('x', ':')} is the closest.")
    ext = Path(original).suffix.lower()
    name = deliverable_name(project, aspect, min(width, height), "edited", ext.lstrip("."))
    folder = edited_dir(project["_dir"])
    folder.mkdir(exist_ok=True)
    shutil.move(str(source), folder / name)
    (folder / (name + ".json")).write_text(json.dumps(
        {"format": aspect, "width": width, "height": height, "seconds": round(seconds, 3), "notes": notes,
         "from": original}, indent=2, ensure_ascii=False), encoding="utf-8")
    return {"name": name, "format": aspect, "notes": notes}


def open_folder(pdir: Path, aspect: str) -> bool:
    """Show a timeline's folder in Windows Explorer and, when Resolve is installed, start it. True if Resolve was started."""
    folder = Path(pdir) / "resolve" / aspect
    if not (folder / "package.json").is_file():
        raise Stop("Make the Resolve timeline first.", 2)
    os.startfile(folder)  # noqa: S606 - a folder the studio itself wrote
    exe = program()
    if exe:
        subprocess.Popen([exe], cwd=str(Path(exe).parent))  # noqa: S603
    return bool(exe)
