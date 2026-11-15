"""The pipeline: cheap stages first, a budget gate, then the expensive ones."""
import json
import math
import os
import shutil
import subprocess
import wave
from datetime import datetime, timezone
from pathlib import Path

from . import __version__, captions, graphics, media, providers, qc
from .cache import Cache, file_sha256, request_key
from .project import caption_name, deliverable_name, load, spoken_text
from .settings import ROOT, cache_dir, load_settings

STAGES = ["validate", "voice", "timing", "captions", "mix", "estimate", "picture", "assemble", "qc"]

# Bump a recipe when its ffmpeg command changes, so old cached results are not reused.
MIX_RECIPE = 1
ASSEMBLE_RECIPE = 2
GRAPHICS_RECIPE = 1
WHATSAPP_RECIPE = 1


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


def _check_budget(project: dict, cost: dict, what: str) -> None:
    for currency in ("usd", "inr"):
        if cost[currency] > project["budget"][currency]:
            raise Stop(f"Over budget: {what} would cost {currency.upper()} {cost[currency]}, "
                       f"but project.yaml allows {project['budget'][currency]}. Nothing was spent on it.", 3)


def run(project_dir: Path, until: str = "qc", approve: bool = False, say=print) -> dict:
    started = datetime.now(timezone.utc).isoformat(timespec="seconds")
    settings = load_settings()
    cache = Cache(cache_dir())
    fps = settings["fps"]
    tolerance = settings["qc"]["duration_tolerance"]
    last = STAGES.index(until)
    counts = {"hits": 0, "misses": 0}
    spent = {"usd": 0, "inr": 0}

    def fetch(kind, request, ext, produce, cost=None):
        try:
            path, sidecar, cached = cache.fetch(kind, request, ext, produce, cost)
        except Stop:
            raise
        except Exception as error:  # a provider or ffmpeg failure: report it, keep what is cached
            finish()
            raise Stop(f"{kind} step failed: {error}", 4) from error
        counts["hits" if cached else "misses"] += 1
        if not cached and cost:
            _add(spent, cost)
        return path, sidecar, cached

    def done(stage: str) -> bool:
        return last < STAGES.index(stage) + 1

    # validate ------------------------------------------------------------------
    project = load(project_dir)
    pdir = project["_dir"]
    voice_provider = providers.voice(project["voice"]["provider"], settings)
    picture_provider = providers.picture(project["picture"]["provider"], settings)
    say(f"validate  ok   {project['title']} ({len(project['scenes'])} scenes, {project['language']})")
    manifest = {"project": pdir.name, "title": project["title"], "voice": [], "clips": [], "deliverables": []}

    def finish() -> dict:
        manifest["run"] = {"started": started, "pipeline": __version__, "commit": _git_commit(),
                           "stopped_after": until, "cache_hits": counts["hits"],
                           "cache_misses": counts["misses"], "spent": spent}
        (pdir / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
        with open(pdir / "runs.jsonl", "a", encoding="utf-8") as log:
            log.write(json.dumps(manifest["run"]) + "\n")
        say(f"\ncache: {counts['hits']} hits, {counts['misses']} misses   "
            f"spent: USD {spent['usd']}, INR {spent['inr']}")
        return manifest

    if done("validate"):
        return finish()

    # voice (cheap, so it runs before the gate) -----------------------------------
    voice_requests = _voice_requests(project)
    voice_cost = {"usd": 0, "inr": 0}
    for request in voice_requests:
        _add(voice_cost, voice_provider.cost(request))
    _check_budget(project, voice_cost, "voice")

    voices = {}
    for request in voice_requests:
        path, sidecar, cached = fetch("voice", request, "wav",
                                      lambda tmp, r=request: voice_provider.synthesize(r, tmp),
                                      voice_provider.cost(request))
        with wave.open(str(path), "rb") as w:
            seconds = w.getnframes() / w.getframerate()
        voices[request["scene"]] = {"path": path, "seconds": seconds}
        manifest["voice"].append({"scene": request["scene"], "key": sidecar["key"], "sha256": sidecar["sha256"],
                                  "seconds": round(seconds, 3), "cached": cached, "text": request["text"]})
        say(f"voice     {'HIT ' if cached else 'MISS'} {request['scene']}  {seconds:.2f}s")
    if done("voice"):
        return finish()

    # timing: narration length sizes each scene -----------------------------------
    pad = settings["voice"]["pad_seconds"]
    timeline, start = [], 0.0
    for scene in project["scenes"]:
        wanted = max(scene.get("min_duration", 0), voices[scene["id"]]["seconds"] + pad)
        duration = math.ceil(round(wanted * fps, 6)) / fps  # whole frames
        timeline.append({"scene": scene["id"], "start": round(start, 4), "duration": round(duration, 4),
                         "narration": scene["narration"], "on_screen_text": scene.get("on_screen_text", "")})
        start += duration
    card = project.get("end_card")
    end_seconds = card.get("seconds", settings["graphics"]["end_card"]["seconds"]) if card else 0
    scenes_end = round(start, 4)
    total = round(start + end_seconds, 4)
    build = pdir / "build"
    build.mkdir(exist_ok=True)
    (build / "timeline.json").write_text(
        json.dumps({"fps": fps, "duration": total, "scenes": timeline,
                    **({"end_card": {"start": scenes_end, "duration": end_seconds}} if card else {})},
                   indent=2, ensure_ascii=False),
        encoding="utf-8")
    say(f"timing    ok   {total:.2f}s total")
    if done("timing"):
        return finish()

    # captions: one cue list, written as SRT and WebVTT ---------------------------
    cues = captions.build_cues(
        [{"start": slot["start"], "voice_seconds": voices[slot["scene"]]["seconds"], "narration": slot["narration"]}
         for slot in timeline], settings["captions"])
    problems = captions.check(cues, total, settings["captions"])
    if problems:
        finish()
        raise Stop("Captions failed their checks: " + "; ".join(problems), 4)
    caption_files = {"srt": captions.to_srt(cues), "vtt": captions.to_vtt(cues)}
    for ext, text in caption_files.items():
        (build / f"captions.{ext}").write_text(text, encoding="utf-8", newline="\n")
    manifest["captions"] = {"cues": len(cues), "files": ["build/captions.srt", "build/captions.vtt"]}
    say(f"captions  ok   {len(cues)} cues")
    if done("captions"):
        return finish()

    # mix: narration on the timeline, normalised once for every format -------------
    loudness = settings["loudness"]
    mix_scenes = [{"duration": slot["duration"], "voice": voices[slot["scene"]]["path"]} for slot in timeline]
    mix_request = {"recipe": MIX_RECIPE, "loudness": {k: loudness[k] for k in ("target_lufs", "true_peak_db", "range_lu")},
                   "scenes": [{"duration": slot["duration"], "voice": v["key"]}
                              for slot, v in zip(timeline, manifest["voice"])]}
    if end_seconds:
        mix_request["tail"] = end_seconds
    mix_path, mix_sidecar, cached = fetch("mix", mix_request, "wav",
                                          lambda tmp: media.build_mix(tmp, mix_scenes, loudness, end_seconds))
    manifest["mix"] = {"key": mix_sidecar["key"], "sha256": mix_sidecar["sha256"], "cached": cached,
                       "target_lufs": loudness["target_lufs"]}
    say(f"mix       {'HIT ' if cached else 'MISS'} normalised to {loudness['target_lufs']} LUFS")
    if done("mix"):
        return finish()

    # estimate and gate ---------------------------------------------------------------
    spec = project["picture"]
    try:
        clip_seconds = [picture_provider.clip_seconds(slot["duration"]) for slot in timeline]
    except ValueError as error:
        finish()
        raise Stop(str(error), 4) from error
    clip_requests = [{
        "provider": spec["provider"], "model": spec["model"], "params": spec.get("params", {}),
        "scene": scene["id"], "prompt": scene["visual"]["prompt"],
        "seconds": seconds, "take": scene.get("picture_take", 1),
    } for scene, seconds in zip(project["scenes"], clip_seconds)]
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
    if done("estimate"):
        return finish()

    # picture -------------------------------------------------------------------------
    clips = {}
    for request in clip_requests:
        path, sidecar, cached = fetch("clip", request, "mp4",
                                      lambda tmp, r=request: picture_provider.generate(r, tmp),
                                      picture_provider.cost(request))
        failures = qc.check_clip(path, request["seconds"], tolerance)
        clips[request["scene"]] = path
        manifest["clips"].append({"scene": request["scene"], "key": sidecar["key"], "sha256": sidecar["sha256"],
                                  "seconds": request["seconds"], "cached": cached, "failures": failures})
        say(f"picture   {'HIT ' if cached else 'MISS'} {request['scene']}  {request['seconds']:.2f}s"
            + (f"  FAILED: {'; '.join(failures)}" if failures else ""))
        if failures:
            finish()
            raise Stop(f"Clip {request['scene']} failed its checks.", 4)
    if done("picture"):
        return finish()

    # assemble every format, then check every file ---------------------------------------
    with_qc = not done("assemble")
    renders_dir = pdir / "renders"
    failed = []

    def deliver(name: str, path: Path, entry: dict, checks) -> None:
        """Check one final file; only a passing file reaches renders/."""
        say(f"assemble  {'HIT ' if entry['cached'] else 'MISS'} {name}")
        if with_qc:
            results = checks()
            problems = {k: v for k, v in results.items() if v != "ok"}
            entry["qc"] = {"passed": not problems, "checks": results}
            say(f"qc        {'ok  ' if not problems else 'FAIL'} {name}"
                + "".join(f"\n            {k}: {v}" for k, v in problems.items()))
            if problems:
                failed.append(name)
                (renders_dir / name).unlink(missing_ok=True)
            else:
                _link(path, renders_dir / name)
                assert file_sha256(renders_dir / name) == entry["sha256"]
        manifest["deliverables"].append(entry)

    scenes = [{"duration": slot["duration"], "clip": clips[slot["scene"]]} for slot in timeline]
    gfx = settings["graphics"]
    brand = {**gfx["brand"], **project.get("brand", {})}
    logo_source = pdir / project["logo"] if project.get("logo") else None
    logo_sha = file_sha256(logo_source) if logo_source else None

    def graphics_for(aspect: str, width: int, height: int) -> tuple:
        """Logo, burned-in captions and end card for one format: (ffmpeg inputs, cache-key part)."""
        unit, made, keys = min(width, height), {}, {}
        if logo_source:
            size = round(unit * gfx["logo"]["width"])
            request = {"recipe": GRAPHICS_RECIPE, "logo": logo_sha, "width": size}
            path, sidecar, _ = fetch("overlay", request, "png",
                                     lambda tmp: graphics.render_logo(logo_source, tmp, size))
            made["logo"] = {"path": path, "margin": round(unit * gfx["logo"]["margin"])}
            keys["logo"] = sidecar["key"]
        if aspect in project.get("burned_captions", []):
            texts = list(dict.fromkeys(" ".join(cue["lines"]) for cue in cues))
            requests = {t: {"recipe": GRAPHICS_RECIPE, "caption": t, "canvas": [width, height],
                            "style": gfx["caption"]} for t in texts}
            missing = [t for t in texts
                       if not cache.path("overlay", request_key("overlay", requests[t]), "png").is_file()]
            work = cache_dir() / f"captions-{aspect}.tmp"
            try:
                drawn = graphics.render_captions(missing, width, height, settings, work) if missing else {}
                paths = {t: fetch("overlay", requests[t], "png",
                                  lambda tmp, t=t: shutil.copyfile(drawn[t], tmp)) for t in texts}
            finally:
                shutil.rmtree(work, ignore_errors=True)
            made["captions"] = [{"path": paths[" ".join(cue["lines"])][0], "start": cue["start"], "end": cue["end"]}
                                for cue in cues]
            made["caption_bottom"] = round(height * (1 - gfx["caption"]["bottom"][aspect]))
            keys["captions"] = [[paths[" ".join(cue["lines"])][1]["key"], cue["start"], cue["end"]] for cue in cues]
            keys["caption_bottom"] = made["caption_bottom"]
        if card:
            request = {"recipe": GRAPHICS_RECIPE, "end_card": card, "brand": brand, "logo": logo_sha,
                       "canvas": [width, height]}
            path, sidecar, _ = fetch("overlay", request, "png", lambda tmp: graphics.render_end_card(
                tmp, width, height, card, brand, logo_source, settings))
            made["end"] = {"path": path, "seconds": end_seconds, "fade": gfx["end_card"]["fade"]}
            keys["end"] = [sidecar["key"], end_seconds, gfx["end_card"]["fade"]]
        return made, keys

    renders = {}
    for aspect in project["formats"]:
        width, height = settings["aspects"][aspect]
        request = {"recipe": ASSEMBLE_RECIPE, "aspect": aspect, "size": [width, height], "fps": fps,
                   "encode": settings["encode"], "mix": mix_sidecar["key"],
                   "scenes": [{"duration": slot["duration"], "clip": c["key"]}
                              for slot, c in zip(timeline, manifest["clips"])]}
        made, graphics_keys = graphics_for(aspect, width, height)
        if graphics_keys:
            request["graphics"] = graphics_keys
        path, sidecar, cached = fetch(
            "render", request, "mp4",
            lambda tmp, w=width, h=height, g=made: media.assemble(tmp, scenes, mix_path, w, h, fps,
                                                                   settings["encode"], g))
        renders[aspect] = (path, sidecar["key"])
        name = deliverable_name(project, aspect, min(width, height))
        deliver(name, path,
                {"format": aspect, "variant": "", "file": f"renders/{name}", "key": sidecar["key"],
                 "sha256": sidecar["sha256"], "bytes": sidecar["bytes"], "cached": cached},
                lambda p=path, w=width, h=height: qc.check_deliverable(p, w, h, fps, total, tolerance, loudness))

    wa = settings["whatsapp"]
    for aspect in project.get("whatsapp_formats", []):
        source, source_key = renders[aspect]
        plan = media.whatsapp_plan(*settings["aspects"][aspect], total, wa)
        if plan["video_kbps"] < wa["min_video_kbps"]:
            finish()
            raise Stop(f"A {total:.0f}s video cannot fit WhatsApp's {wa['max_mb']} MB limit at acceptable quality.", 4)
        request = {"recipe": WHATSAPP_RECIPE, "source": source_key, "plan": plan, "fps": fps}
        path, sidecar, cached = fetch("whatsapp", request, "mp4",
                                      lambda tmp, s=source, p=plan: media.whatsapp(tmp, s, p, fps))
        name = deliverable_name(project, aspect, wa["short_side"], "whatsapp")
        deliver(name, path,
                {"format": aspect, "variant": "whatsapp", "file": f"renders/{name}", "key": sidecar["key"],
                 "sha256": sidecar["sha256"], "bytes": sidecar["bytes"], "cached": cached},
                lambda p=path, pl=plan: qc.check_deliverable(
                    p, pl["width"], pl["height"], fps, total, tolerance, loudness,
                    profile="Main", b_frames=False, max_bytes=wa["max_mb"] * 1024 * 1024))

    if with_qc and not failed:
        for ext, text in caption_files.items():
            name = caption_name(project, ext)
            (renders_dir / name).write_text(text, encoding="utf-8", newline="\n")
            manifest["captions"]["files"].append(f"renders/{name}")

    finish()
    if failed:
        raise Stop("Failed checks, not released: " + ", ".join(failed), 4)
    return manifest
