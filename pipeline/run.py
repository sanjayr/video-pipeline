"""The pipeline: cheap stages first, a budget gate, then the expensive ones.

validate -> voice -> timing -> estimate (gate) -> picture -> assemble -> qc
"""
import json
import math
import os
import shutil
import subprocess
import wave
from datetime import datetime, timezone
from pathlib import Path

from . import __version__, ff, providers, qc
from .cache import Cache, file_sha256
from .project import deliverable_name, load, spoken_text
from .settings import ROOT, cache_dir, load_settings

STAGES = ["validate", "voice", "timing", "estimate", "picture", "assemble", "qc"]
ASSEMBLE_RECIPE = 1  # bump when the assembly command changes, so old renders are not reused


class Stop(Exception):
    """A deliberate halt (budget, approval, failed check) with an exit code."""

    def __init__(self, message: str, code: int):
        super().__init__(message)
        self.code = code


def _add(total: dict, cost: dict) -> None:
    for currency in ("usd", "inr"):
        total[currency] = round(total[currency] + cost.get(currency, 0), 4)


def _git_commit() -> str:
    result = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, capture_output=True, text=True)
    return result.stdout.strip() if result.returncode == 0 else ""


def _voice_requests(project: dict) -> list:
    spec = project["voice"]
    return [{
        "provider": spec["provider"], "model": spec["model"], "params": spec.get("params", {}),
        "language": project["language"], "scene": s["id"],
        "text": spoken_text(s, project.get("pronunciation", {})), "take": s.get("voice_take", 1),
    } for s in project["scenes"]]


def _link(source: Path, target: Path) -> None:
    """Put a cached file in the project folder without using disk space twice."""
    target.parent.mkdir(parents=True, exist_ok=True)
    target.unlink(missing_ok=True)
    try:
        os.link(source, target)
    except OSError:
        shutil.copy2(source, target)


def _assemble(out: Path, scenes: list, width: int, height: int, fps: int, encode: dict) -> None:
    inputs, parts = [], []
    n = len(scenes)
    for i, scene in enumerate(scenes):
        d = scene["duration"]
        inputs += ["-i", scene["clip"], "-i", scene["voice"]]
        parts.append(
            f"[{2 * i}:v]trim=duration={d},setpts=PTS-STARTPTS,"
            f"scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height},"
            f"fps={fps},setsar=1,format=yuv420p[v{i}]")
        parts.append(
            f"[{2 * i + 1}:a]aresample=48000,aformat=channel_layouts=stereo,"
            f"apad=whole_dur={d},atrim=duration={d},asetpts=PTS-STARTPTS[a{i}]")
    parts.append("".join(f"[v{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0[v]")
    parts.append("".join(f"[a{i}]" for i in range(n)) + f"concat=n={n}:v=0:a=1[a]")
    ff.ffmpeg([
        *inputs, "-filter_complex", ";".join(parts), "-map", "[v]", "-map", "[a]",
        "-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p",
        "-crf", encode["crf"], "-preset", encode["preset"],
        "-g", fps // 2, "-bf", 2, "-flags", "+cgop", "-r", fps,
        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-c:a", "aac", "-b:a", encode["audio_bitrate"], "-ar", 48000,
        "-movflags", "+faststart", out,
    ])


def run(project_dir: Path, until: str = "qc", approve: bool = False, say=print) -> dict:
    started = datetime.now(timezone.utc).isoformat(timespec="seconds")
    settings = load_settings()
    cache = Cache(cache_dir())
    fps = settings["fps"]
    last = STAGES.index(until)
    hits = misses = 0
    spent = {"usd": 0, "inr": 0}

    # 1. validate ---------------------------------------------------------------
    project = load(project_dir)
    pdir = project["_dir"]
    voice_provider = providers.voice(project["voice"]["provider"], settings)
    picture_provider = providers.picture(project["picture"]["provider"], settings)
    say(f"validate  ok   {project['title']} ({len(project['scenes'])} scenes, {project['language']})")
    manifest = {"project": pdir.name, "title": project["title"], "voice": [], "clips": [], "deliverables": []}

    def finish() -> dict:
        manifest["run"] = {"started": started, "pipeline": __version__, "commit": _git_commit(),
                           "stopped_after": until, "cache_hits": hits, "cache_misses": misses, "spent": spent}
        (pdir / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
        with open(pdir / "runs.jsonl", "a", encoding="utf-8") as log:
            log.write(json.dumps(manifest["run"]) + "\n")
        say(f"\ncache: {hits} hits, {misses} misses   spent: USD {spent['usd']}, INR {spent['inr']}")
        return manifest

    if last < STAGES.index("voice"):
        return finish()

    # 2. voice (cheap, so it runs before the gate) --------------------------------
    voice_requests = _voice_requests(project)
    voice_cost = {"usd": 0, "inr": 0}
    for request in voice_requests:
        _add(voice_cost, voice_provider.cost(request))
    _check_budget(project, voice_cost, "voice")

    voices = {}
    for request in voice_requests:
        cost = voice_provider.cost(request)
        path, sidecar, cached = cache.fetch("voice", request, "wav",
                                            lambda tmp, r=request: voice_provider.synthesize(r, tmp), cost)
        with wave.open(str(path), "rb") as w:
            seconds = w.getnframes() / w.getframerate()
        hits, misses = hits + cached, misses + (not cached)
        if not cached:
            _add(spent, cost)
        voices[request["scene"]] = {"path": path, "seconds": seconds}
        manifest["voice"].append({"scene": request["scene"], "key": sidecar["key"], "sha256": sidecar["sha256"],
                                  "seconds": round(seconds, 3), "cached": cached, "text": request["text"]})
        say(f"voice     {'HIT ' if cached else 'MISS'} {request['scene']}  {seconds:.2f}s")
    if last < STAGES.index("timing"):
        return finish()

    # 3. timing: narration length sizes each scene --------------------------------
    pad = settings["voice"]["pad_seconds"]
    timeline, start = [], 0.0
    for scene in project["scenes"]:
        wanted = max(scene.get("min_duration", 0), voices[scene["id"]]["seconds"] + pad)
        duration = math.ceil(round(wanted * fps, 6)) / fps  # whole frames
        timeline.append({"scene": scene["id"], "start": round(start, 4), "duration": round(duration, 4),
                         "narration": scene["narration"], "on_screen_text": scene.get("on_screen_text", "")})
        start += duration
    total = round(start, 4)
    (pdir / "build").mkdir(exist_ok=True)
    (pdir / "build" / "timeline.json").write_text(
        json.dumps({"fps": fps, "duration": total, "scenes": timeline}, indent=2, ensure_ascii=False),
        encoding="utf-8")
    say(f"timing    ok   {total:.2f}s total")
    if last < STAGES.index("estimate"):
        return finish()

    # 4. estimate and gate ----------------------------------------------------------
    spec = project["picture"]
    clip_requests = []
    for scene, slot in zip(project["scenes"], timeline):
        clip_requests.append({
            "provider": spec["provider"], "model": spec["model"], "params": spec.get("params", {}),
            "scene": scene["id"], "prompt": scene["visual"]["prompt"],
            "seconds": picture_provider.clip_seconds(slot["duration"]), "take": scene.get("picture_take", 1),
        })
    picture_cost = {"usd": 0, "inr": 0}
    for request in clip_requests:
        _add(picture_cost, picture_provider.cost(request))
    run_cost = dict(voice_cost)
    _add(run_cost, picture_cost)
    manifest["estimate"] = {"voice": voice_cost, "picture": picture_cost, "total": run_cost}
    say(f"estimate  voice USD {voice_cost['usd']} / INR {voice_cost['inr']},  "
        f"picture USD {picture_cost['usd']} / INR {picture_cost['inr']}")
    _check_budget(project, run_cost, "full run")
    if (picture_cost["usd"] or picture_cost["inr"]) and not approve:
        finish()
        raise Stop("Picture generation costs money. Re-run with --approve to spend it.", 3)
    if last < STAGES.index("picture"):
        return finish()

    # 5. picture --------------------------------------------------------------------
    tolerance = settings["qc"]["duration_tolerance"]
    clips = {}
    for request in clip_requests:
        cost = picture_provider.cost(request)
        path, sidecar, cached = cache.fetch("clip", request, "mp4",
                                            lambda tmp, r=request: picture_provider.generate(r, tmp), cost)
        hits, misses = hits + cached, misses + (not cached)
        if not cached:
            _add(spent, cost)
        failures = qc.check_clip(path, request["seconds"], tolerance)
        clips[request["scene"]] = path
        manifest["clips"].append({"scene": request["scene"], "key": sidecar["key"], "sha256": sidecar["sha256"],
                                  "seconds": request["seconds"], "cached": cached, "failures": failures})
        say(f"picture   {'HIT ' if cached else 'MISS'} {request['scene']}  {request['seconds']:.2f}s"
            + (f"  FAILED: {'; '.join(failures)}" if failures else ""))
        if failures:
            finish()
            raise Stop(f"Clip {request['scene']} failed its checks.", 4)
    if last < STAGES.index("assemble"):
        return finish()

    # 6. assemble every format, 7. check every file -----------------------------------
    scenes = [{"duration": slot["duration"], "clip": clips[slot["scene"]], "voice": voices[slot["scene"]]["path"]}
              for slot in timeline]
    failed = []
    for aspect in project["formats"]:
        width, height = settings["aspects"][aspect]
        request = {
            "recipe": ASSEMBLE_RECIPE, "aspect": aspect, "size": [width, height], "fps": fps,
            "encode": settings["encode"],
            "scenes": [{"duration": slot["duration"], "clip": c["key"], "voice": v["key"]}
                       for slot, c, v in zip(timeline, manifest["clips"], manifest["voice"])],
        }
        path, sidecar, cached = cache.fetch(
            "render", request, "mp4",
            lambda tmp, w=width, h=height: _assemble(tmp, scenes, w, h, fps, settings["encode"]))
        hits, misses = hits + cached, misses + (not cached)
        name = deliverable_name(project, aspect, min(width, height))
        entry = {"format": aspect, "file": f"renders/{name}", "key": sidecar["key"], "sha256": sidecar["sha256"],
                 "bytes": sidecar["bytes"], "cached": cached}
        say(f"assemble  {'HIT ' if cached else 'MISS'} {name}")
        if last >= STAGES.index("qc"):
            checks = qc.check_deliverable(path, width, height, fps, total, tolerance)
            problems = {k: v for k, v in checks.items() if v != "ok"}
            entry["qc"] = {"passed": not problems, "checks": checks}
            say(f"qc        {'ok  ' if not problems else 'FAIL'} {name}"
                + "".join(f"\n            {k}: {v}" for k, v in problems.items()))
            if problems:
                failed.append(name)
                (pdir / "renders" / name).unlink(missing_ok=True)
            else:
                _link(path, pdir / "renders" / name)
                assert file_sha256(pdir / "renders" / name) == sidecar["sha256"]
        manifest["deliverables"].append(entry)

    finish()
    if failed:
        raise Stop("Failed checks, not released: " + ", ".join(failed), 4)
    return manifest


def _check_budget(project: dict, cost: dict, what: str) -> None:
    for currency in ("usd", "inr"):
        if cost[currency] > project["budget"][currency]:
            raise Stop(f"Over budget: {what} would cost {currency.upper()} {cost[currency]}, "
                       f"but project.yaml allows {project['budget'][currency]}. Nothing was spent on it.", 3)
