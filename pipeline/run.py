"""The pipeline: cheap stages first, a budget gate, then the expensive ones."""
import json
import math
import os
import shutil
import subprocess
import wave
from datetime import datetime, timezone
from pathlib import Path

from . import __version__, align, captions, designed, ff, film, graphics, media, providers, qc, sound
from .cache import Cache, file_sha256, request_key
from .project import (caption_name, character_request, deliverable_name, load, picture_aspect, picture_prompt,
                      spoken_text, still_request, thumbnail_name, thumbnail_texts)
from .settings import ROOT, cache_dir, load_settings

STAGES = ["validate", "voice", "timing", "captions", "mix", "estimate", "picture", "assemble", "qc"]

# Bump a recipe when its ffmpeg command changes, so old cached results are not reused.
MIX_RECIPE = 1
ASSEMBLE_RECIPE = 2
GRAPHICS_RECIPE = 3
OWN_MEDIA_RECIPE = 1
DESIGNED_RECIPE = 1
WHATSAPP_RECIPE = 1
SMALLER_RECIPE = 1
THUMBNAIL_RECIPE = 1  # bump when a thumbnail layout in pipeline/graphics.py changes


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


def voice_requests(project: dict) -> list:
    """What is asked of the voice provider for each scene of a loaded project, in order."""
    return _voice_requests(project)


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


def _history(project_dir: Path, name: str) -> list:
    log = Path(project_dir) / name
    if not log.is_file():
        return []
    return [json.loads(line) for line in log.read_text(encoding="utf-8").splitlines() if line.strip()]


def clip_history(project_dir: Path) -> list:
    """Every clip this project has used, oldest first: the lines of clips.jsonl."""
    return _history(project_dir, "clips.jsonl")


def voice_history(project_dir: Path) -> list:
    """Every voice line this project has used, oldest first: the lines of voices.jsonl."""
    return _history(project_dir, "voices.jsonl")


def _remember(project_dir: Path, name: str, entry: dict) -> None:
    """Note a clip or voice line in the project's history (once), so earlier takes can be found and chosen again."""
    if any(old["key"] == entry["key"] for old in _history(project_dir, name)):
        return
    with open(Path(project_dir) / name, "a", encoding="utf-8") as log:
        log.write(json.dumps(entry, ensure_ascii=False) + "\n")


def _remember_clip(project_dir: Path, request: dict, sidecar: dict) -> None:
    entry = {"scene": request["scene"], "key": sidecar["key"], "provider": request["provider"],
             "seconds": request["seconds"], "created": sidecar["created"], "cost": sidecar["cost"]}
    entry.update({k: request[k] for k in ("model", "prompt", "take", "still", "cast") if k in request})
    _remember(project_dir, "clips.jsonl", entry)


def image_history(project_dir: Path) -> list:
    """Every still image made for this project's scenes, oldest first: the lines of images.jsonl."""
    return _history(project_dir, "images.jsonl")


def character_history(project_dir: Path) -> list:
    """Every character made in Google Flow for this project, oldest first: the lines of characters.jsonl."""
    return _history(project_dir, "characters.jsonl")


def make_characters(project_dir: Path, names: list | None = None, say=print) -> list:
    """Make the video's characters in Google Flow, so scenes can cast them by name.

    names: which ones; None means every character not made yet with its present description.
    Flow keeps a character inside the Flow project that is open, so later images and clips
    must be made with that same Flow project open."""
    settings = load_settings()
    project = load(project_dir)
    provider = providers.picture(project["picture"]["provider"], settings)
    if not hasattr(provider, "character"):
        raise Stop("Characters are made by Google Flow. Choose Google Flow on this video's Scenes tab first.", 2)
    cache = Cache(cache_dir())
    done = {(e["name"], e["prompt"]) for e in character_history(project_dir)}
    made = []
    wanted = [c for c in project.get("characters", [])
              if (names is None and (c["name"], character_request(c)["prompt"]) not in done) or (names is not None and c["name"] in names)]
    say(f"plan      {len(wanted)} to make")
    for character in wanted:
        request = character_request(character)
        try:
            path, sidecar, cached = cache.fetch("character", request, "jpg", lambda tmp, r=request: provider.character(r, tmp))
        except Exception as error:
            if "already exists" in str(error):  # Flow has it under this name already: it can be cast as it is
                say(f"character HIT  {character['name']}  already in the open Flow project")
                continue
            raise Stop(f"Character {character['name']}: {error}", 4) from error
        _remember(project_dir, "characters.jsonl", {**request, "key": sidecar["key"], "created": sidecar["created"]})
        made.append(sidecar["key"])
        say(f"character {'HIT ' if cached else 'MISS'} {character['name']}")
    say(f"\n{len(made)} character(s) ready")
    return made


def make_images(project_dir: Path, scenes: list | None = None, again: bool = False, say=print) -> list:
    """Make a still image for scenes that get an AI clip, with the provider that needs one (Google Flow).

    scenes: ids to make an image for; None means every such scene that has no approved image yet.
    again: make one more take even where an image for the same description already exists.
    Nothing in project.yaml changes: the owner approves an image afterwards."""
    settings = load_settings()
    project = load(project_dir)
    provider = providers.picture(project["picture"]["provider"], settings)
    if not getattr(provider, "needs_still", False):
        raise Stop("This video's AI video option makes clips straight from the description. "
                   "Choose Google Flow on its Scenes tab to make and approve an image first.", 2)
    cache = Cache(cache_dir())
    history = image_history(project_dir)
    made, todo = [], []
    for scene in project["scenes"]:
        visual = scene["visual"]
        if "file" in visual or "design" in visual or "prompt" not in visual:
            continue
        if scenes is None and "still" in visual or scenes is not None and scene["id"] not in scenes:
            continue
        wanted = still_request(project, scene, settings, 1)
        same = [e["take"] for e in history if e["scene"] == scene["id"]
                and all(e.get(k) == wanted.get(k) for k in ("model", "prompt", "aspect", "cast"))]
        if same and not again and scenes is None:
            say(f"image     HIT  {scene['id']}  already has an image waiting for approval")
            continue
        todo.append((scene, {**wanted, "take": max(same) + 1 if same else 1}))
    say(f"plan      {len(todo)} to make")
    for scene, request in todo:
        try:
            path, sidecar, cached = cache.fetch(
                "image", request, "jpg",
                lambda tmp, r=request: provider.image({**r, "folder": f"video-studio-{project_dir.name}"}, tmp))
        except Exception as error:
            raise Stop(f"Scene {project['scenes'].index(scene) + 1}: {error}", 4) from error
        _remember(project_dir, "images.jsonl", {**request, "key": sidecar["key"], "created": sidecar["created"]})
        made.append(sidecar["key"])
        say(f"image     {'HIT ' if cached else 'MISS'} {scene['id']}  take {request['take']}")
    say(f"\n{len(made)} image(s) ready to look at")
    return made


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
        _remember(pdir, "voices.jsonl", {**request, "key": sidecar["key"], "seconds": round(seconds, 3),
                                         "created": sidecar["created"], "cost": sidecar["cost"]})
        manifest["voice"].append({"scene": request["scene"], "key": sidecar["key"], "sha256": sidecar["sha256"],
                                  "seconds": round(seconds, 3), "cached": cached, "text": request["text"]})
        say(f"voice     {'HIT ' if cached else 'MISS'} {request['scene']}  {seconds:.2f}s")
    if done("voice"):
        return finish()

    # timing: narration length sizes each scene -----------------------------------
    pad = settings["voice"]["pad_seconds"]
    thumb = project.get("thumbnail", {})
    # The chosen thumbnail can open the video: the scenes, voice and captions then start after it.
    head = thumb.get("seconds", settings["thumbnails"]["opening_seconds"]) if thumb.get("in_video") else 0
    head = math.ceil(round(head * fps, 6)) / fps
    timeline, start = [], head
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
                    **({"opening": {"start": 0, "duration": head}} if head else {}),
                    **({"end_card": {"start": scenes_end, "duration": end_seconds}} if card else {})},
                   indent=2, ensure_ascii=False),
        encoding="utf-8")
    say(f"timing    ok   {total:.2f}s total")
    if done("timing"):
        return finish()

    # hearing: when each word is really spoken, so the captions follow the voice ----
    word_times = {}
    hearing = settings.get("align") or {}
    if hearing.get("enabled") and project["voice"]["provider"] != "dryrun":  # a test tone says no words
        code = project["language"].split("-")[0]
        asked = {v["scene"]: {"recipe": align.RECIPE, "voice": v["key"], "model": hearing["model"], "language": code,
                              "text": slot["narration"]} for v, slot in zip(manifest["voice"], timeline)}
        missing = [s for s, r in asked.items() if not cache.path("heard", request_key("heard", r), "words").is_file()]
        heard = {}
        if missing:
            say(f"captions  ..   listening to {len(missing)} voice {'line' if len(missing) == 1 else 'lines'} to time the words")
            try:
                heard = align.listen([{"key": s, "wav": voices[s]["path"], "language": code, "text": asked[s]["text"]}
                                      for s in missing], hearing)
            except RuntimeError as error:
                say(f"captions  --   timed by estimate; the listener could not run: {error}")
        for scene_id, request in asked.items():
            if scene_id in missing and scene_id not in heard:
                continue
            path, _, _ = fetch("heard", request, "words", lambda tmp, s=scene_id: Path(tmp).write_text(
                json.dumps(heard[s], ensure_ascii=False), encoding="utf-8"))
            fitted = align.fit(request["text"], json.loads(Path(path).read_text(encoding="utf-8")), voices[scene_id]["seconds"])
            if fitted:
                word_times[scene_id] = fitted
        say(f"captions  ok   {len(word_times)} of {len(asked)} lines timed from the recording"
            + ("" if len(word_times) == len(asked) else "; the rest by estimate"))

    # captions: one cue list, written as SRT and WebVTT ---------------------------
    cues = captions.build_cues(
        [{"start": slot["start"], "voice_seconds": voices[slot["scene"]]["seconds"], "narration": slot["narration"],
          "words": word_times.get(slot["scene"])} for slot in timeline], settings["captions"])
    problems = captions.check(cues, total, settings["captions"])
    if problems:
        finish()
        raise Stop("Captions failed their checks: " + "; ".join(problems), 4)
    caption_files = {"srt": captions.to_srt(cues), "vtt": captions.to_vtt(cues)}
    for ext, text in caption_files.items():
        (build / f"captions.{ext}").write_text(text, encoding="utf-8", newline="\n")
    manifest["captions"] = {"cues": len(cues), "files": ["build/captions.srt", "build/captions.vtt"],
                            "timed_from_speech": len(word_times)}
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
    if head:
        mix_request["head"] = head
    music = None
    if project.get("music"):
        music = {"path": pdir / project["music"]["file"],
                 "volume_db": project["music"].get("volume_db", settings["music"]["volume_db"]),
                 "duck": settings["music"]["duck_ratio"]}
        mix_request["music"] = {"file": file_sha256(music["path"]), "volume_db": music["volume_db"],
                                "duck": music["duck"]}
    # sound effects the script asks for, placed where each scene begins or gives way to the next
    effects = []
    if project.get("sound_effects"):
        level = settings["sound"]["effects_db"]
        for scene, slot in zip(project["scenes"], timeline):
            for name, where in sound.pick_effects(scene.get("plan")):
                path, sidecar, _ = fetch("sfx", {"recipe": sound.RECIPE, "effect": name}, "wav",
                                         lambda tmp, n=name: sound.make("sfx", n, tmp, settings))
                # at a scene's end the effect straddles the cut; never before the video starts
                at = slot["start"] + 0.15 if where == "start" else max(slot["start"] + slot["duration"] - 0.3, 0)
                effects.append({"path": path, "at": round(at, 3), "volume_db": level})
                mix_request.setdefault("effects", []).append([sidecar["key"], round(at, 3), level])
        say(f"mix       ok   {len(effects)} sound {'effect' if len(effects) == 1 else 'effects'} from the script")
    mix_path, mix_sidecar, cached = fetch("mix", mix_request, "wav",
                                          lambda tmp: media.build_mix(tmp, mix_scenes, loudness, end_seconds, music, head, effects))
    manifest["mix"] = {"key": mix_sidecar["key"], "sha256": mix_sidecar["sha256"], "cached": cached,
                       "target_lufs": loudness["target_lufs"]}
    say(f"mix       {'HIT ' if cached else 'MISS'} normalised to {loudness['target_lufs']} LUFS")
    if done("mix"):
        return finish()

    # estimate and gate ---------------------------------------------------------------
    spec = project["picture"]
    clip_requests, own_files, stills = [], {}, {}
    for scene, slot in zip(project["scenes"], timeline):
        footage = scene.get("made_with") in ("flow", "veo", "own") and "file" in scene["visual"]
        if "design" in scene["visual"] and not footage:  # drawn in code, once per format, during assembly
            clip_requests.append({"provider": "designed", "scene": scene["id"], "seconds": slot["duration"],
                                  "design": scene["visual"]["design"]})
            continue
        if "file" in scene["visual"]:  # the user's own image or video: free, made locally
            own_files[scene["id"]] = pdir / scene["visual"]["file"]
            clip_requests.append({"provider": "file", "recipe": OWN_MEDIA_RECIPE, "scene": scene["id"],
                                  "file": file_sha256(own_files[scene["id"]]), "seconds": slot["duration"]})
            move = media.photo_move((scene.get("plan") or {}).get("movement"))
            if move != "in" and own_files[scene["id"]].suffix.lower() in media.IMAGE_TYPES:
                clip_requests[-1]["move"] = move  # the scene's camera note; a push-in needs no mention
            continue
        try:
            seconds = picture_provider.clip_seconds(slot["duration"])
        except ValueError as error:
            finish()
            raise Stop(str(error), 4) from error
        request = {"provider": spec["provider"], "model": spec["model"], "params": spec.get("params", {}),
                   "scene": scene["id"], "prompt": picture_prompt(scene),
                   "seconds": seconds, "take": scene.get("picture_take", 1)}
        if getattr(picture_provider, "needs_still", False):  # the clip is made from an image the owner approved
            if "still" not in scene["visual"]:
                number = project["scenes"].index(scene) + 1
                if until == "picture":  # Scene Studio making clips: the scenes that are ready go ahead
                    say(f"picture   --   {scene['id']}  scene {number} is waiting for an approved image")
                    continue
                finish()
                raise Stop(f"Scene {number} has no approved image yet. Open Scene Studio, make an image for it "
                           "and approve it, then build again.", 4)
            stills[scene["id"]] = pdir / scene["visual"]["still"]
            request["still"] = file_sha256(stills[scene["id"]])
            if scene.get("cast"):
                request["cast"] = list(scene["cast"])
            request["params"] = {**request["params"], "aspect": picture_aspect(project)}
        clip_requests.append(request)

    def clip_cost(request: dict) -> dict:
        return {"usd": 0, "inr": 0} if request["provider"] in ("file", "designed") else picture_provider.cost(request)

    def make_clip(request: dict, tmp: Path) -> None:
        if request["provider"] == "file":
            media.own_clip(tmp, own_files[request["scene"]], request["seconds"], fps, request.get("move", "in"))
        elif request["scene"] in stills:
            picture_provider.generate(request, tmp, still=stills[request["scene"]])
        else:
            picture_provider.generate(request, tmp)

    picture_cost = {"usd": 0, "inr": 0}
    for request in clip_requests:
        _add(picture_cost, clip_cost(request))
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
        if request["provider"] == "designed":
            manifest["clips"].append({"scene": request["scene"], "designed": request["design"]["template"],
                                      "seconds": request["seconds"]})
            say(f"picture   --   {request['scene']}  designed scene, drawn for each format")
            continue
        path, sidecar, cached = fetch("clip", request, "mp4", lambda tmp, r=request: make_clip(r, tmp),
                                      clip_cost(request))
        failures = qc.check_clip(path, request["seconds"], tolerance)
        clips[request["scene"]] = path
        _remember_clip(pdir, request, sidecar)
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

    gfx = settings["graphics"]
    brand = {**gfx["brand"], **project.get("brand", {})}
    logo_source = pdir / project["logo"] if project.get("logo") else None
    logo_sha = file_sha256(logo_source) if logo_source else None
    designs = {r["scene"]: r["design"] for r in clip_requests if r["provider"] == "designed"}
    clip_keys = {c["scene"]: c.get("key") for c in manifest["clips"]}

    scene_sets = {}
    film_sha = film.fingerprint(pdir)
    film_look = film.look_of(pdir, project)
    voice_keys = {v["scene"]: v["key"] for v in manifest["voice"]}

    def scenes_for(width: int, height: int) -> tuple:
        """Each scene's clip for one format: (list for ffmpeg, list of cache keys). Worked out once per canvas."""
        if (width, height) not in scene_sets:
            scene_sets[width, height] = _scenes_for(width, height)
        return scene_sets[width, height]

    def _scenes_for(width: int, height: int) -> tuple:
        made, keys = [], []
        for slot in timeline:
            scene_id = slot["scene"]
            if scene_id in designs:
                design = designs[scene_id]
                image = design.get("image")
                plain = {k: v for k, v in design.items() if k != "code"}
                request = {"provider": "designed", "recipe": DESIGNED_RECIPE, "design": plain,
                           "image": file_sha256(pdir / image) if image else None, "canvas": [width, height],
                           "fps": fps, "seconds": slot["duration"], "brand": brand, "logo": logo_sha,
                           "language": project["language"]}
                draw = lambda tmp, d, s=slot: designed.render(
                    tmp, d, width, height, fps, s["duration"], brand, logo_source, project["language"], pdir)
                path = None
                if designed.coded(design, pdir):  # the scene's own animation, written by Claude Code
                    try:  # straight from the cache, so a scene that cannot be drawn does not end the run
                        styled = {"look": film_look, "voice": voice_keys.get(scene_id)} if film_look else {}
                        path, sidecar, cached = cache.fetch("clip", {**request, **styled, "film": film_sha, "scene": scene_id}, "mp4",
                                                            lambda tmp, d=design: draw(tmp, d), None)
                        counts["hits" if cached else "misses"] += 1
                    except RuntimeError as error:  # never lose the video over one scene: draw its plain layout
                        say(f"design    WARN {scene_id}  its animation could not be drawn ({str(error)[-120:]}); using the plain layout")
                if path is None:
                    path, sidecar, cached = fetch("clip", request, "mp4", lambda tmp, d=plain: draw(tmp, d))
                problems = qc.check_clip(path, slot["duration"], tolerance)
                if problems:
                    finish()
                    raise Stop(f"Designed scene {scene_id} failed its checks: {'; '.join(problems)}", 4)
                say(f"design    {'HIT ' if cached else 'MISS'} {scene_id}  {width}x{height}")
                made.append({"duration": slot["duration"], "clip": path})
                keys.append({"duration": slot["duration"], "clip": sidecar["key"]})
            else:
                made.append({"duration": slot["duration"], "clip": clips[scene_id]})
                keys.append({"duration": slot["duration"], "clip": clip_keys[scene_id]})
        return made, keys

    texts = thumbnail_texts(project, graphics.THUMBNAIL_STYLES)
    stills = {}

    def still_of(scene: dict, scene_key: dict) -> tuple:
        """A picture from the middle of a scene's clip, for a thumbnail: (path, sidecar)."""
        at = round(scene_key["duration"] / 2, 3)
        if (scene_key["clip"], at) not in stills:
            path, sidecar, _ = fetch("still", {"recipe": THUMBNAIL_RECIPE, "clip": scene_key["clip"], "at": at}, "jpg",
                                     lambda tmp: ff.ffmpeg(["-ss", at, "-i", scene["clip"], "-frames:v", 1, "-q:v", 2, tmp]))
            stills[scene_key["clip"], at] = (path, sidecar)
        return stills[scene_key["clip"], at]

    def thumbnails_for(numbers: list, width: int, height: int, ext: str) -> dict:
        """Sample thumbnails drawn for one canvas: {number: (path, sidecar, was cached)}.
        Each layout takes its picture from a different part of the video; layout 4 uses the brand colours."""
        scenes, scene_keys = scenes_for(*canvas_of[width, height])
        requests, items = {}, {}
        for number in numbers:
            at = round((number - 1) * (len(scenes) - 1) / (graphics.THUMBNAIL_STYLES - 1))
            still = None if number == 4 else still_of(scenes[at], scene_keys[at])
            text = texts[number - 1]
            requests[number] = {"recipe": THUMBNAIL_RECIPE, "style": number, "headline": text["headline"],
                                "cta": text["cta"], "picture": still[1]["key"] if still else None,
                                "brand": brand, "logo": logo_sha, "canvas": [width, height], "format": ext}
            items[number] = {"style": number, **text, "picture": still[0] if still else None, "logo": logo_source}
        missing = [n for n in numbers if not cache.path("thumb", request_key("thumb", requests[n]), ext).is_file()]
        work = cache_dir() / f"thumbs-{width}x{height}.tmp"
        try:
            drawn = dict(zip(missing, graphics.render_thumbnails([items[n] for n in missing], width, height, brand,
                                                                 settings, work))) if missing else {}
            return {n: fetch("thumb", requests[n], ext, lambda tmp, n=n: graphics.save_image(
                drawn[n], tmp, settings["thumbnails"]["jpeg_quality"])) for n in numbers}
        finally:
            shutil.rmtree(work, ignore_errors=True)

    # Thumbnails are drawn small (for uploading) in one shape, and full size in each format when one opens the video.
    canvas_of = {tuple(size): tuple(size) for size in settings["aspects"].values()}
    sample_aspect = "16x9" if "16x9" in project["formats"] else project["formats"][0]
    full = settings["aspects"][sample_aspect]
    shrink = settings["thumbnails"]["short_side"] / min(full)
    sample_size = (round(full[0] * shrink / 2) * 2, round(full[1] * shrink / 2) * 2)
    canvas_of[sample_size] = tuple(full)
    manifest["thumbnails"] = []
    for number, (path, sidecar, cached) in thumbnails_for(list(range(1, graphics.THUMBNAIL_STYLES + 1)),
                                                          *sample_size, "jpg").items():
        name = thumbnail_name(project, number)
        if with_qc:
            _link(path, renders_dir / name)
        manifest["thumbnails"].append({"number": number, "file": f"renders/{name}", "key": sidecar["key"],
                                       "sha256": sidecar["sha256"], "bytes": sidecar["bytes"], "cached": cached,
                                       "size": list(sample_size), **texts[number - 1]})
        say(f"thumbnail {'HIT ' if cached else 'MISS'} {name}")

    own_thumb = pdir / thumb["file"] if thumb.get("file") else None
    if own_thumb and not own_thumb.is_file():
        raise Stop(f"The video's own thumbnail image is missing: {thumb['file']}. Add it again, or remove it.", 2)

    def own_thumbnail(width: int, height: int, ext: str) -> tuple:
        """The owner's own thumbnail image, filling one canvas (cropped at the edges, never stretched)."""
        request = {"recipe": THUMBNAIL_RECIPE, "own": file_sha256(own_thumb), "canvas": [width, height], "format": ext}
        return fetch("thumb", request, ext, lambda tmp: ff.ffmpeg([
            "-i", own_thumb, "-vf", f"scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}",
            "-frames:v", 1, *(["-q:v", 2] if ext == "jpg" else []), tmp]))

    if own_thumb:
        path, sidecar, cached = own_thumbnail(*sample_size, "jpg")
        number = graphics.THUMBNAIL_STYLES + 1
        name = thumbnail_name(project, number)
        if with_qc:
            _link(path, renders_dir / name)
        manifest["thumbnails"].append({"number": number, "file": f"renders/{name}", "key": sidecar["key"], "own": True,
                                       "sha256": sidecar["sha256"], "bytes": sidecar["bytes"], "cached": cached,
                                       "size": list(sample_size), "headline": "Your own image", "cta": ""})
        say(f"thumbnail {'HIT ' if cached else 'MISS'} {name}  (your own image)")

    def graphics_for(aspect: str, width: int, height: int) -> tuple:
        """Logo, burned-in captions, opening thumbnail and end card for one format: (ffmpeg inputs, cache-key part)."""
        unit, made, keys = min(width, height), {}, {}
        if project.get("transition") == "dip":
            made["dip"] = keys["dip"] = gfx["transition_seconds"]
        if head:
            if own_thumb:  # the owner's own image opens the video instead of a sample
                path, sidecar, _ = own_thumbnail(width, height, "png")
            else:
                path, sidecar, _ = thumbnails_for([thumb.get("choice", 1)], width, height, "png")[thumb.get("choice", 1)]
            made["opening"] = {"path": path, "seconds": head}
            keys["opening"] = [sidecar["key"], head]
        if logo_source:
            size = round(unit * gfx["logo"]["width"])
            on_dark = graphics.is_dark(brand["background"]) if gfx["logo"].get("clean") else None
            request = {"recipe": GRAPHICS_RECIPE, "logo": logo_sha, "width": size, "on_dark": on_dark}
            path, sidecar, _ = fetch("overlay", request, "png",
                                     lambda tmp: graphics.render_logo(logo_source, tmp, size, on_dark))
            made["logo"] = {"path": path, "margin": round(unit * gfx["logo"]["margin"])}
            keys["logo"] = sidecar["key"]
        if aspect in project.get("burned_captions", []):
            states = captions.states(cues, project.get("caption_style", "plain"))
            items = list(dict.fromkeys(item for _, _, item in states))
            tone = graphics.caption_tone(brand)
            requests = {item: {"recipe": GRAPHICS_RECIPE, "caption": item[0], "highlight": item[1],
                               "canvas": [width, height], "style": gfx["caption"], **({"tone": tone} if tone else {})} for item in items}
            missing = [i for i in items
                       if not cache.path("overlay", request_key("overlay", requests[i]), "png").is_file()]
            work = cache_dir() / f"captions-{aspect}.tmp"
            try:
                drawn = graphics.render_captions(missing, width, height, settings, work, tone) if missing else {}
                paths = {i: fetch("overlay", requests[i], "png",
                                  lambda tmp, i=i: shutil.copyfile(drawn[i], tmp)) for i in items}
            finally:
                shutil.rmtree(work, ignore_errors=True)
            band = graphics.caption_band(width, height, settings)
            blank, blank_sidecar, _ = fetch("overlay", {"recipe": GRAPHICS_RECIPE, "blank": [width, band]}, "png",
                                            lambda tmp: graphics.blank_band(tmp, width, band))
            segments, segment_keys, at = [], [], 0.0
            for begin, finish_at, item in states:  # blank between captions, then each state in turn
                if begin - at > 0.001:
                    segments.append((blank, begin - at))
                    segment_keys.append([blank_sidecar["key"], round(begin - at, 4)])
                segments.append((paths[item][0], finish_at - begin))
                segment_keys.append([paths[item][1]["key"], round(finish_at - begin, 4)])
                at = finish_at
            segments.append((blank, max(scenes_end - at, 0.1)))
            y = round(height * (1 - gfx["caption"]["bottom"][aspect])) - band
            made["captions"] = {"segments": segments, "y": y}
            keys["captions"] = {"segments": segment_keys, "y": y}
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
                   "encode": settings["encode"], "mix": mix_sidecar["key"]}
        scenes, request["scenes"] = scenes_for(width, height)
        made, graphics_keys = graphics_for(aspect, width, height)
        if graphics_keys:
            request["graphics"] = graphics_keys
        path, sidecar, cached = fetch(
            "render", request, "mp4",
            lambda tmp, w=width, h=height, g=made, scenes=scenes: media.assemble(tmp, scenes, mix_path, w, h, fps,
                                                                   settings["encode"], g))
        renders[aspect] = (path, sidecar["key"])
        name = deliverable_name(project, aspect, min(width, height))
        if aspect in project.get("no_full", []):  # made, because the smaller versions are cut from it, but not a finished file
            (renders_dir / name).unlink(missing_ok=True)
            continue
        deliver(name, path,
                {"format": aspect, "variant": "", "file": f"renders/{name}", "key": sidecar["key"],
                 "sha256": sidecar["sha256"], "bytes": sidecar["bytes"], "cached": cached},
                lambda p=path, w=width, h=height: qc.check_deliverable(p, w, h, fps, total, tolerance, loudness))

    # Smaller versions (720p, 480p) of a format, each made from that format's full-size file.
    for aspect in project["formats"]:
        for version in project.get("versions", {}).get(aspect, []):
            spec = settings["versions"][version]
            source, source_key = renders[aspect]
            plan = media.smaller_plan(*settings["aspects"][aspect], spec)
            preset = settings["encode"]["preset"]
            request = {"recipe": SMALLER_RECIPE, "source": source_key, "plan": plan, "fps": fps, "preset": preset}
            path, sidecar, cached = fetch("smaller", request, "mp4",
                                          lambda tmp, s=source, p=plan, pr=preset: media.smaller(tmp, s, p, fps, pr))
            name = deliverable_name(project, aspect, spec["short_side"])
            deliver(name, path,
                    {"format": aspect, "variant": version, "file": f"renders/{name}", "key": sidecar["key"],
                     "sha256": sidecar["sha256"], "bytes": sidecar["bytes"], "cached": cached},
                    lambda p=path, pl=plan: qc.check_deliverable(p, pl["width"], pl["height"], fps, total, tolerance, loudness))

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
