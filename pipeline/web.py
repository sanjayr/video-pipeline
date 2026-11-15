"""Knobly Studio: a local website over the pipeline. Runs on this computer only."""
import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
import threading
from pathlib import Path

import yaml
from flask import Flask, abort, jsonify, request, send_from_directory

from . import ff, release as release_module
from .cache import Cache
from .cache import file_sha256
from .project import (ProjectError, character_request, load, picture_prompt, problems_in, pronunciation_file,
                      shared_pronunciation, still_request)
from .run import (Stop, character_history, clip_history, image_history, make_characters, make_images, run,
                  voice_history, voice_requests)
from datetime import datetime, timezone

from . import backup as backup_module
from . import library
from . import media as media_module
from . import providers as providers_module
from . import writer
from .settings import ROOT, brands_dir, cache_dir, load_keys, load_local, load_settings, save_local

app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = 600 * 1024 * 1024  # own video clips can be large
PROJECTS = ROOT / "projects"
NAME = re.compile(r"^[a-z0-9][a-z0-9-]{0,60}$")
LANGUAGES = {"en-IN": "English (India)", "hi-IN": "Hindi", "kn-IN": "Kannada", "ta-IN": "Tamil",
             "te-IN": "Telugu", "ml-IN": "Malayalam", "mr-IN": "Marathi", "bn-IN": "Bengali",
             "gu-IN": "Gujarati", "pa-IN": "Punjabi", "od-IN": "Odia"}

NEEDS_STILL = sorted(name for name, provider in providers_module.PICTURE.items() if getattr(provider, "needs_still", False))

JOB = {"running": False, "project": None, "action": None, "log": [], "status": "idle", "message": "", "code": 0}
JOB_LOCK = threading.Lock()


def _project_dir(name: str) -> Path:
    if not NAME.match(name):
        abort(400, "Bad project name")
    return PROJECTS / name


def _read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else None


def _git(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")


def _summary(folder: Path) -> dict | None:
    try:
        data = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))
        manifest = _read_json(folder / "manifest.json") or {}
        timeline = _read_json(folder / "build" / "timeline.json") or {}
        deliverables = manifest.get("deliverables", [])
        built = bool(deliverables) and all(d.get("qc", {}).get("passed") for d in deliverables) \
            and all((folder / d["file"]).is_file() for d in deliverables)
        released = (folder / "releases" / f"v{data['version']:03d}.json").is_file()
        return {"name": folder.name, "title": data["title"], "language": data["language"],
                "version": data["version"], "formats": len(deliverables) or len(data["formats"]),
                "duration": timeline.get("duration"), "scenes": len(data["scenes"]),
                "status": "Released" if released else "Built" if built else "Draft",
                "modified": (folder / "project.yaml").stat().st_mtime}
    except Exception:  # an unreadable project should not break the whole page
        return None


def _brands() -> list:
    result = []
    for file in sorted(brands_dir().glob("*/brand.yaml")):
        kit = yaml.safe_load(file.read_text(encoding="utf-8"))
        result.append({"id": file.parent.name, "name": kit["name"], "logo": kit.get("logo"),
                       "colours": kit.get("colours", {}), "end_card": kit.get("end_card", {})})
    return result


def _save_image(data_url: str, folder: Path, stem: str) -> str | None:
    """Store an image sent by the page as a data URL. Returns the file name, or None if not an image."""
    kind, _, encoded = data_url.partition(";base64,")
    ext = {"data:image/png": "png", "data:image/jpeg": "jpg", "data:image/webp": "webp"}.get(kind)
    if not ext:
        return None
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob(f"{stem}.*"):
        old.unlink()
    (folder / f"{stem}.{ext}").write_bytes(base64.b64decode(encoded))
    return f"{stem}.{ext}"


def _folder_bytes(folder: Path) -> int:
    return sum(f.stat().st_size for f in folder.rglob("*") if f.is_file()) if folder.is_dir() else 0


def _plain(problem: str) -> str:
    """Reword a schema message for someone filling in the form."""
    field, _, message = problem.partition(": ")
    scene = re.match(r"scenes/(\d+)/(\w+)", field)
    where = f"Scene {int(scene.group(1)) + 1} {'visual' if scene.group(2) == 'visual' else scene.group(2)}"         if scene else field.replace("_", " ").capitalize()
    if ("does not match" in message or "non-empty" in message or "too short" in message) and field in ("product", "cut"):
        return f"{where}: it needs at least one English letter or digit, because it becomes part of the file names"
    if "non-empty" in message or "is too short" in message:
        return f"{where}: please fill this in"
    return f"{where}: {message}"


@app.get("/")
def index():
    return send_from_directory(Path(__file__).parent / "static", "index.html", max_age=0)


@app.get("/assets/<path:filename>")
def assets(filename):
    """Scripts, styles and fonts of the page (built from ui/ into pipeline/static)."""
    return send_from_directory(Path(__file__).parent / "static" / "assets", filename)


@app.get("/api/state")
def state():
    settings = load_settings()
    try:
        keys = set(load_keys(settings))
    except OSError:
        keys = set()
    remote = _git("remote", "get-url", "origin").stdout.strip().removesuffix(".git")
    projects = [s for s in (_summary(f) for f in sorted(PROJECTS.iterdir()) if (f / "project.yaml").is_file()) if s]
    releases = [_read_json(p) for p in sorted(PROJECTS.glob("*/releases/*.json"))]
    disk = shutil.disk_usage(ROOT)
    return jsonify({
        "projects": sorted(projects, key=lambda p: -p["modified"]),
        "releases": sorted(releases, key=lambda r: r["released"], reverse=True),
        "integrations": {
            "sarvam": "SARVAM_API_KEY" in keys, "fal": "FAL_KEY" in keys, "github": bool(remote)},
        "repo": remote,
        "unpushed": bool(_git("status", "--porcelain").stdout.strip()),
        "storage": {"cache": _folder_bytes(cache_dir()), "free": disk.free, "total": disk.total},
        "backup": settings["backup"]["destinations"],
        "brands": _brands(),
        "dictionary": shared_pronunciation(),
        "options": {
            # What the Video Editor needs to lay a timeline out the way a build will.
            "timing": {"fps": settings["fps"], "voice_pad": settings["voice"]["pad_seconds"],
                       "end_card_seconds": settings["graphics"]["end_card"]["seconds"],
                       "opening_seconds": settings["thumbnails"]["opening_seconds"],
                       "music_db": settings["music"]["volume_db"]},
            "sizes": {**settings["aspects"], "whatsapp_short_side": settings["whatsapp"]["short_side"]},
            "speakers": settings["providers"]["sarvam"]["speakers"],
            "controls": settings["providers"]["sarvam"]["controls"],
            "languages": LANGUAGES, "mix_names": writer.MIX_NAMES, "formats": list(settings["aspects"]),
            "voice": {"dryrun": {"label": "Test tone (free)", "models": ["tone"]},
                      "sarvam": {"label": "Sarvam AI (Indian voices)",
                                 "models": list(settings["providers"]["sarvam"]["inr_per_10k_chars"])}},
            "picture": {"dryrun": {"label": "Test cards (free)", "models": ["card"]},
                        "flow": {"label": "Google Flow (image first, then video)",
                                 "models": settings["providers"]["flow"]["models"]},
                        "fal": {"label": "fal.ai video", "models": list(settings["providers"]["fal"]["models"])}},
            # Picture options that make each clip from an image the owner approves first.
            "needs_still": NEEDS_STILL,
            "prices": {"sarvam": settings["providers"]["sarvam"]["inr_per_10k_chars"],
                       "fal": {m: c["usd_per_second"] for m, c in settings["providers"]["fal"]["models"].items()}},
        },
        "job": JOB,
    })


@app.get("/api/projects/<name>")
def project(name):
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    data = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))
    manifest = _read_json(folder / "manifest.json")
    files = []
    if manifest:
        settings = load_settings()
        for d in manifest.get("deliverables", []):
            path = folder / d["file"]
            width, height = settings["aspects"][d["format"]]
            if d["variant"] == "whatsapp":
                scale = settings["whatsapp"]["short_side"] / min(width, height)
                width, height = round(width * scale / 2) * 2, round(height * scale / 2) * 2
            files.append({"name": path.name, "format": d["format"], "variant": d["variant"], "bytes": d["bytes"],
                          "width": width, "height": height,
                          "passed": d.get("qc", {}).get("passed"), "exists": path.is_file(),
                          "problems": {k: v for k, v in d.get("qc", {}).get("checks", {}).items() if v != "ok"}})
    captions = sorted(p.name for p in (folder / "renders").glob("*.srt")) + \
        sorted(p.name for p in (folder / "renders").glob("*.vtt")) if (folder / "renders").is_dir() else []
    thumbnails = [{"number": t["number"], "name": Path(t["file"]).name, "headline": t["headline"], "cta": t["cta"],
                   "bytes": t["bytes"], "exists": (folder / t["file"]).is_file()}
                  for t in (manifest or {}).get("thumbnails", [])]
    return jsonify({"name": name, "project": data, "summary": _summary(folder), "files": files,
                    "thumbnails": thumbnails,
                    "captions": captions, "estimate": (manifest or {}).get("estimate"),
                    "release": _read_json(folder / "releases" / f"v{data['version']:03d}.json")})


@app.post("/api/projects")
def save():
    body = request.get_json()
    data, name = body["project"], body.get("name")
    problems = [_plain(p) for p in problems_in(data)]
    if problems:
        return jsonify({"ok": False, "problems": problems}), 400
    if not name:
        name = f"{data['product']}-{data['cut']}-{data['language'].lower()}{'-mix' if data.get('english_mix') else ''}"
        if (PROJECTS / name).exists():
            return jsonify({"ok": False, "problems": [
                f"A video called {name} already exists. Open it from Projects, or change the product or cut name."]}), 400
    folder = _project_dir(name)
    if (folder / "releases" / f"v{data['version']:03d}.json").is_file():
        old = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))
        if old != data:
            return jsonify({"ok": False, "problems": [
                f"Version {data['version']} is already published. Raise the version number to change it."]}), 400
    if body.get("logo_data"):
        logo = _save_image(body["logo_data"], folder / "assets", "logo")
        if not logo:
            return jsonify({"ok": False, "problems": ["Logo: please choose a PNG, JPG or WebP image"]}), 400
        data["logo"] = f"assets/{logo}"
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "project.yaml").write_text(
        yaml.safe_dump(data, sort_keys=False, allow_unicode=True, width=1000), encoding="utf-8", newline="\n")
    return jsonify({"ok": True, "name": name})


@app.post("/api/brands")
def save_brand():
    body = request.get_json()
    kit, kit_id = body["brand"], body.get("id")
    colour = re.compile(r"^#[0-9a-fA-F]{6}$")
    problems = []
    if not str(kit.get("name", "")).strip():
        problems.append("Name: please fill this in")
    problems += [f"{key.capitalize()} colour: choose a colour" for key, value in kit.get("colours", {}).items()
                 if not colour.match(str(value))]
    if not kit_id:
        kit_id = re.sub(r"[^a-z0-9]+", "-", str(kit.get("name", "")).lower()).strip("-")
        if kit_id and (brands_dir() / kit_id).exists():
            problems.append(f"A brand kit called {kit_id} already exists. Open it to edit it.")
    if problems or not NAME.match(kit_id or ""):
        return jsonify({"ok": False, "problems": problems or ["Name: use letters or digits"]}), 400
    folder = brands_dir() / kit_id
    existing = yaml.safe_load((folder / "brand.yaml").read_text(encoding="utf-8")) if (folder / "brand.yaml").is_file() else {}
    saved = {"name": kit["name"].strip(), "colours": kit.get("colours", {}),
             "end_card": {k: v for k, v in kit.get("end_card", {}).items() if v not in ("", None)}}
    if existing.get("logo"):
        saved["logo"] = existing["logo"]
    if body.get("logo_data"):
        name = _save_image(body["logo_data"], folder, "logo")
        if not name:
            return jsonify({"ok": False, "problems": ["Logo: please choose a PNG, JPG or WebP image"]}), 400
        saved["logo"] = name
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "brand.yaml").write_text(yaml.safe_dump(saved, sort_keys=False, allow_unicode=True),
                                       encoding="utf-8", newline="\n")
    return jsonify({"ok": True, "id": kit_id})


@app.get("/brand/<kit_id>/<path:filename>")
def brand_file(kit_id, filename):
    if not NAME.match(kit_id):
        abort(400)
    return send_from_directory(brands_dir() / kit_id, filename, max_age=0)


@app.post("/api/projects/<name>/media")
def upload_media(name):
    """Store the user's own image or video for a scene. The page then saves its path in the scene."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    upload = request.files.get("file")
    ext = Path(upload.filename or "").suffix.lower() if upload else ""
    wanted = request.form.get("kind", "picture")  # "picture" for a scene, "music" for the soundtrack
    allowed = media_module.AUDIO_TYPES if wanted == "music" else media_module.IMAGE_TYPES | media_module.VIDEO_TYPES
    if ext not in allowed:
        message = ("Please choose a music file (MP3, WAV, M4A, FLAC, OGG)" if wanted == "music" else
                   "Please choose an image (PNG, JPG, WebP) or a video (MP4, MOV, WebM, MKV)")
        return jsonify({"ok": False, "problems": [message]}), 400
    data = upload.read()
    (folder / "assets").mkdir(parents=True, exist_ok=True)
    filename = f"media-{hashlib.sha256(data).hexdigest()[:10]}{ext}"
    (folder / "assets" / filename).write_bytes(data)
    kind = "audio" if ext in media_module.AUDIO_TYPES else "image" if ext in media_module.IMAGE_TYPES else "video"
    return jsonify({"ok": True, "file": f"assets/{filename}", "kind": kind})


@app.post("/api/write")
def write_script():
    """Draft scenes from a brief with Claude Code. Takes 10 to 60 seconds; nothing is saved."""
    body = request.get_json()
    language = body.get("language", "en-IN")
    try:
        script = writer.draft(str(body.get("brief", "")), language, LANGUAGES.get(language, language),
                              int(body.get("seconds") or 30), mixed=bool(body.get("mixed")))
    except writer.WriterError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400
    return jsonify({"ok": True, "script": script})


@app.post("/api/design")
def design_scene():
    """Ask Claude Code to propose a designed scene for one line of narration. Nothing is saved."""
    body = request.get_json()
    language = body.get("language", "en-IN")
    try:
        result = writer.design(str(body.get("narration", "")), language, LANGUAGES.get(language, language),
                               mixed=bool(body.get("mixed")))
    except writer.WriterError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400
    return jsonify({"ok": True, "design": result})


@app.post("/api/import-scenes")
def import_scenes():
    """Turn scenes pasted from another tool (Google NotebookLM, a document) into a draft script. Nothing is saved."""
    try:
        script = writer.import_scenes(str((request.get_json() or {}).get("text", "")))
    except writer.WriterError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400
    return jsonify({"ok": True, "script": script})


@app.get("/api/projects/<name>/characters")
def characters(name):
    """The video's characters and whether Google Flow has made each one with its present description."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    data = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))
    made = {(e["name"], e["prompt"]): e["key"] for e in character_history(folder)}
    return jsonify({"characters": [{"name": c["name"], "portrait": made.get((c["name"], character_request(c)["prompt"]))}
                                   for c in data.get("characters", [])]})


@app.post("/api/projects/<name>/characters")
def start_characters(name):
    """Make characters in Google Flow: the ones named, or every one not made yet."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    names = (request.get_json(silent=True) or {}).get("names")
    return _start("characters", name, lambda say: make_characters(folder, names if isinstance(names, list) else None, say=say))


@app.get("/character/<key>.jpg")
def character_portrait(key):
    if not re.fullmatch(r"[0-9a-f]{64}", key):
        abort(400)
    return send_from_directory(cache_dir() / "character" / key[:2], f"{key}.jpg", conditional=True)


@app.post("/api/thumbnail-text")
def thumbnail_text():
    """Ask Claude Code for five thumbnail headlines and a call to action each. Nothing is saved."""
    body = request.get_json()
    language = body.get("language", "en-IN")
    try:
        texts = writer.thumbnails(str(body.get("title", "")), [str(line) for line in body.get("narrations", [])],
                                  language, LANGUAGES.get(language, language), str(body.get("cta", "")),
                                  mixed=bool(body.get("mixed")))
    except writer.WriterError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400
    return jsonify({"ok": True, "texts": texts})


@app.post("/api/projects/<name>/language")
def language_version(name):
    """Create the same video in another language (translated narration, same pictures and brand)."""
    folder = _project_dir(name)
    body = request.get_json() or {}
    language = body.get("language", "")
    if not (folder / "project.yaml").is_file() or language not in LANGUAGES:
        abort(404)
    try:
        created = writer.language_version(folder, language, LANGUAGES[language], mixed=bool(body.get("mixed")))
    except writer.WriterError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400
    return jsonify({"ok": True, "name": created.name})


@app.get("/api/projects/<name>/scenes")
def scene_clips(name):
    """For each scene of the saved video: its built length, and every clip made for it (its takes).
    `in_use` is the take the next build will reuse for the scene as it is saved now, if there is one."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    data = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))
    manifest = _read_json(folder / "manifest.json") or {}
    timeline = _read_json(folder / "build" / "timeline.json") or {}
    cache = Cache(cache_dir())
    history = clip_history(folder)
    known = {entry["key"] for entry in history}
    for clip in manifest.get("clips", []):  # builds made before the history was kept: read the clip's own record
        sidecar = _read_json(cache.path("clip", clip["key"], "json")) if clip.get("key") else None
        if sidecar and clip["key"] not in known:
            asked = sidecar["request"]
            history.append({"scene": clip["scene"], "key": clip["key"], "provider": asked["provider"],
                            "seconds": asked["seconds"], "created": sidecar["created"], "cost": sidecar["cost"],
                            **{k: asked[k] for k in ("model", "prompt", "take") if k in asked}})
    lengths = {slot["scene"]: slot["duration"] for slot in timeline.get("scenes", [])}
    scenes = {}
    for scene in data["scenes"]:
        takes = [{**entry, "exists": cache.path("clip", entry["key"], "mp4").is_file()}
                 for entry in history if entry["scene"] == scene["id"]]
        in_use = None
        if "prompt" in scene["visual"] and "file" not in scene["visual"] and "design" not in scene["visual"]:
            wanted = {"provider": data["picture"]["provider"], "model": data["picture"]["model"],
                      "prompt": picture_prompt(scene), "take": scene.get("picture_take", 1)}
            still = folder / scene["visual"]["still"] if "still" in scene["visual"] else None
            if data["picture"]["provider"] in NEEDS_STILL:  # the clip also depends on which image was approved
                wanted["still"] = file_sha256(still) if still and still.is_file() else "none"
                if scene.get("cast"):
                    wanted["cast"] = list(scene["cast"])
            for take in takes:  # same: made from the description as it is saved now, so it can be chosen again for free
                take["same"] = all(take.get(k) == v for k, v in wanted.items() if k != "take")
            matching = [t for t in takes if t["exists"] and t["same"] and t.get("take") == wanted["take"]]
            in_use = matching[-1]["key"] if matching else None
        elif "file" in scene["visual"]:
            own = [t for t in takes if t["exists"] and t["provider"] == "file"]
            in_use = own[-1]["key"] if own else None
        scenes[scene["id"]] = {"seconds": lengths.get(scene["id"]), "in_use": in_use, "takes": takes}
    return jsonify({"scenes": scenes})


def _still_name(key: str) -> str:
    """The file an approved image is kept under in a project's assets."""
    return f"assets/still-{key[:16]}.jpg"


@app.get("/api/projects/<name>/images")
def scene_images(name):
    """For each scene of the saved video: every still image made for it. `approved` is the one its clip
    is made from; `same` marks images made from the scene's description as it is saved now."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    data = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))
    settings = load_settings()
    cache = Cache(cache_dir())
    history = image_history(folder)
    scenes = {}
    for scene in data["scenes"]:
        wanted = still_request(data, scene, settings, 1) if "prompt" in scene["visual"] else None
        takes = [{**entry, "exists": cache.path("image", entry["key"], "jpg").is_file(),
                  "same": bool(wanted) and all(entry.get(k) == wanted.get(k) for k in ("model", "prompt", "aspect", "cast"))}
                 for entry in history if entry["scene"] == scene["id"]]
        approved = next((t["key"] for t in takes if _still_name(t["key"]) == scene["visual"].get("still")), None)
        scenes[scene["id"]] = {"takes": takes, "approved": approved, "still": scene["visual"].get("still")}
    return jsonify({"scenes": scenes})


@app.get("/image/<key>.jpg")
def scene_image(key):
    """One still image from the cache, to look at before approving it."""
    if not re.fullmatch(r"[0-9a-f]{64}", key):
        abort(400)
    return send_from_directory(cache_dir() / "image" / key[:2], f"{key}.jpg", conditional=True)


@app.post("/api/projects/<name>/still")
def approve_still(name):
    """Put a chosen image into the project's own files. The page then saves its path in the scene."""
    folder = _project_dir(name)
    key = str((request.get_json() or {}).get("key", ""))
    source = cache_dir() / "image" / key[:2] / f"{key}.jpg"
    if not (folder / "project.yaml").is_file() or not re.fullmatch(r"[0-9a-f]{64}", key) or not source.is_file():
        abort(404)
    target = folder / _still_name(key)
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, target)
    return jsonify({"ok": True, "file": _still_name(key)})


@app.post("/api/projects/<name>/images")
def start_images(name):
    """Make still images with Google Flow: for the scenes named, or for every scene still without one."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    body = request.get_json(silent=True) or {}
    scenes = [str(s) for s in body["scenes"]] if isinstance(body.get("scenes"), list) else None
    return _start("images", name, lambda say: make_images(folder, scenes, again=bool(body.get("again")), say=say))


@app.get("/api/projects/<name>/voice")
def scene_voices(name):
    """For each scene of the saved video: the exact words the voice will be given, and every recording
    made for it (its takes). `in_use` is the take the next build will reuse, if there is one."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    try:
        project = load(folder)
    except ProjectError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400
    cache = Cache(cache_dir())
    history = voice_history(folder)
    known = {entry["key"] for entry in history}
    for line in (_read_json(folder / "manifest.json") or {}).get("voice", []):  # builds made before the history was kept
        sidecar = _read_json(cache.path("voice", line["key"], "json"))
        if sidecar and line["key"] not in known:
            history.append({**sidecar["request"], "key": line["key"], "seconds": line["seconds"],
                            "created": sidecar["created"], "cost": sidecar["cost"]})
    asked = ("provider", "model", "params", "language", "text")
    scenes = {}
    for wanted in voice_requests(project):
        takes = [{**entry, "exists": cache.path("voice", entry["key"], "wav").is_file(),
                  "same": all(entry.get(k) == wanted[k] for k in asked)}
                 for entry in history if entry["scene"] == wanted["scene"]]
        matching = [t for t in takes if t["exists"] and t["same"] and t.get("take") == wanted["take"]]
        scenes[wanted["scene"]] = {"spoken": wanted["text"], "in_use": matching[-1]["key"] if matching else None,
                                   "takes": takes}
    return jsonify({"ok": True, "scenes": scenes})


@app.get("/voice/<key>.wav")
def voice_line(key):
    """One recorded voice line from the cache, to play or download."""
    if not re.fullmatch(r"[0-9a-f]{64}", key):
        abort(400)
    return send_from_directory(cache_dir() / "voice" / key[:2], f"{key}.wav", conditional=True,
                               as_attachment="download" in request.args,
                               download_name=request.args.get("download") or None)


@app.post("/api/dictionary")
def save_dictionary():
    """Replace the pronunciation dictionary shared by every video."""
    words = (request.get_json() or {}).get("words", {})
    cleaned = {str(k).strip(): str(v).strip() for k, v in words.items() if str(k).strip() and str(v).strip()}
    path = pronunciation_file()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(yaml.safe_dump(cleaned, sort_keys=True, allow_unicode=True), encoding="utf-8", newline="\n")
    return jsonify({"ok": True})


def _cues(text: str) -> list:
    """The cues of a WebVTT file as [{"start", "end", "text"}], times in seconds."""
    def seconds(stamp: str) -> float:
        hours, minutes, rest = stamp.split(":")
        return int(hours) * 3600 + int(minutes) * 60 + float(rest)

    cues = []
    for block in text.replace("\r", "").split("\n\n"):
        lines = [line for line in block.split("\n") if line.strip()]
        if lines and "-->" in lines[0]:
            start, end = (seconds(part.strip()) for part in lines[0].split("-->"))
            cues.append({"start": start, "end": end, "text": " ".join(lines[1:])})
    return cues


@app.get("/api/projects/<name>/timeline")
def timeline(name):
    """The timeline of the last build: where each scene, the opening thumbnail and the end card sit,
    and every caption cue. `built` is false when the video has not got that far yet."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    built = _read_json(folder / "build" / "timeline.json")
    captions = folder / "build" / "captions.vtt"
    manifest = _read_json(folder / "manifest.json") or {}
    return jsonify({"built": bool(built), "timeline": built,
                    "cues": _cues(captions.read_text(encoding="utf-8")) if built and captions.is_file() else [],
                    "voice": {line["scene"]: line["seconds"] for line in manifest.get("voice", [])},
                    "mix": bool(manifest.get("mix"))})


@app.get("/download/<name>/<what>")
def download(name, what):
    """Files that go with a video but are not in renders/: the mixed soundtrack and the project's records."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    if what in ("project.yaml", "manifest.json"):
        return send_from_directory(folder, what, as_attachment=True, download_name=f"{name}_{what}", max_age=0)
    if what == "soundtrack.wav":  # the narration (and music) exactly as mixed for the video
        mix = (_read_json(folder / "manifest.json") or {}).get("mix")
        if not mix or not re.fullmatch(r"[0-9a-f]{64}", mix["key"]):
            abort(404)
        return send_from_directory(cache_dir() / "mix" / mix["key"][:2], f"{mix['key']}.wav", as_attachment=True,
                                   download_name=f"{name}_soundtrack.wav", max_age=0)
    abort(404)


@app.get("/clip/<key>.mp4")
def clip(key):
    """One generated clip from the cache, to play in the page."""
    if not re.fullmatch(r"[0-9a-f]{64}", key):
        abort(400)
    return send_from_directory(cache_dir() / "clip" / key[:2], f"{key}.mp4", conditional=True)


def _publish(folder: Path, say) -> None:
    """Commit and push this video's files, publish the release, then record it."""
    def commit(message: str) -> None:
        _git("add", "--", str(folder), "CATALOGUE.md")
        if _git("diff", "--cached", "--quiet").returncode != 0:
            done = _git("commit", "-m", message)
            if done.returncode != 0:
                raise Stop("Could not save to the repository: " + (done.stderr or done.stdout).strip()[-400:], 5)
        pushed = _git("push")
        if pushed.returncode != 0:
            raise Stop("Could not push to GitHub: " + pushed.stderr.strip()[-400:], 5)

    commit(f"Update video project {folder.name}")
    say("publish   project saved to GitHub")
    release_module.release(folder, say=say)
    commit(f"Record release of {folder.name}")
    say("publish   release record and catalogue saved to GitHub")


def _start(action: str, name: str, work) -> tuple:
    with JOB_LOCK:
        if JOB["running"]:
            return jsonify({"ok": False, "problems": [f"Busy with {JOB['project']}. Wait for it to finish."]}), 409
        JOB.update(running=True, project=name, action=action, log=[], status="running", message="", code=0)
    started = datetime.now(timezone.utc).isoformat(timespec="seconds")

    def target():
        try:
            work(lambda line="": JOB["log"].extend(str(line).splitlines() or [""]))
            JOB.update(status="done")
        except Stop as stop:
            JOB.update(status="stopped", message=str(stop), code=stop.code)
        except ProjectError as error:
            JOB.update(status="stopped", message=str(error), code=2)
        except Exception as error:  # keep the site alive whatever a job does
            JOB.update(status="failed", message=f"{type(error).__name__}: {error}", code=1)
        finally:
            JOB["running"] = False
            try:  # the record the Automations page shows; never worth failing a job over
                library.remember_job({"action": action, "project": name, "status": JOB["status"], "message": JOB["message"],
                                      "started": started, "ended": datetime.now(timezone.utc).isoformat(timespec="seconds")})
            except OSError:
                pass

    threading.Thread(target=target, daemon=True).start()
    return jsonify({"ok": True})


@app.post("/api/projects/<name>/<action>")
def act(name, action):
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    approve = bool((request.get_json(silent=True) or {}).get("approve"))
    def build(say) -> None:
        run(folder, approve=approve, say=say)
        settings = load_settings()
        if load_local().get("auto_backup") and settings["backup"]["destinations"]:  # switched on under Backups & GitHub
            say("")
            backup_module.backup(settings["backup"]["destinations"], say=say)

    actions = {
        "build": build,
        "clips": lambda say: run(folder, until="picture", approve=approve, say=say),  # Scene Studio: pictures only
        "voice": lambda say: run(folder, until="voice", say=say),  # Voice Studio: the voice lines only
        "publish": lambda say: _publish(folder, say),
        "verify": lambda say: release_module.verify_release(folder, say=say),
    }
    if action not in actions:
        abort(404)
    return _start(action, name, actions[action])


STUDIO = "studio"  # the "project" of jobs that are about the whole studio rather than one video


@app.get("/api/library")
def media_library():
    """Every file the studio has made or been given, across all videos."""
    return jsonify({"assets": library.assets(PROJECTS)})


@app.get("/api/system")
def system():
    """What the Automations page shows: the programs and services the studio relies on, what has been made
    and spent, and the jobs it ran lately. `?flow=1` also asks Google Flow how it stands, which takes a moment."""
    settings = load_settings()
    try:
        keys = set(load_keys(settings))
    except OSError:
        keys = set()
    runs = []
    for log in PROJECTS.glob("*/runs.jsonl"):
        for line in log.read_text(encoding="utf-8").splitlines()[-20:]:
            if line.strip():
                runs.append({**json.loads(line), "project": log.parent.name})
    return jsonify({
        "tools": library.tools(), "keys": {"sarvam": "SARVAM_API_KEY" in keys, "fal": "FAL_KEY" in keys},
        "usage": library.usage(), "jobs": library.job_history(),
        "runs": sorted(runs, key=lambda r: r["started"], reverse=True)[:30],
        "flow": library.flow_status() if request.args.get("flow") else None,
        "auto_backup": bool(load_local().get("auto_backup")), "backup_ready": bool(settings["backup"]["destinations"]),
    })


@app.get("/api/backups")
def backups():
    return jsonify({**library.backups(load_settings()), "repository": library.repository()})


@app.post("/api/backups/settings")
def backup_settings():
    """Choose the backup folders (on this computer or a connected drive) and whether to back up after every build."""
    body = request.get_json() or {}
    problems, folders = [], []
    for text in body.get("destinations", []):
        folder = Path(str(text).strip())
        if not str(text).strip():
            continue
        if not folder.is_absolute():
            problems.append(f"{text}: give the whole path, starting with the drive letter, such as E:\\KnoblyStudioBackup")
        elif cache_dir().resolve() == folder.resolve() or ROOT.resolve() in [folder.resolve(), *folder.resolve().parents]:
            problems.append(f"{text}: choose a folder outside the studio's own folder, ideally on another drive")
        else:
            folders.append(str(folder))
    if problems:
        return jsonify({"ok": False, "problems": problems}), 400
    save_local({"backup_destinations": list(dict.fromkeys(folders)), "auto_backup": bool(body.get("auto"))})
    return jsonify({"ok": True})


@app.post("/api/backups/<action>")
def backup_action(action):
    settings = load_settings()

    def backup(say, verify: bool) -> None:
        if not settings["backup"]["destinations"]:
            raise Stop("No backup folder has been chosen yet. Add one above first.", 2)
        if not backup_module.backup(settings["backup"]["destinations"], verify_all=verify, say=say):
            raise Stop("The backup did not finish cleanly. The lines above say which folder and why.", 6)

    def sync(say) -> None:
        """Save every video's settings, script and records to GitHub. Media is not part of this: finished
        videos go to GitHub when they are published, everything else is covered by the backup."""
        _git("add", "--", "projects", "brands", "CATALOGUE.md")
        if _git("diff", "--cached", "--quiet").returncode == 0:
            say("sync      nothing new to save")
        else:
            done = _git("commit", "-m", "Save video projects")
            if done.returncode != 0:
                raise Stop("Could not save to the repository: " + (done.stderr or done.stdout).strip()[-400:], 5)
            say("sync      video projects saved")
        pushed = _git("push")
        if pushed.returncode != 0:
            raise Stop("Could not send to GitHub: " + pushed.stderr.strip()[-400:], 5)
        say("sync      sent to GitHub")

    actions = {"backup": lambda say: backup(say, False), "verify": lambda say: backup(say, True), "sync": sync}
    if action not in actions:
        abort(404)
    return _start({"verify": "backup-check"}.get(action, action), STUDIO, actions[action])


@app.get("/download/<name>/project.zip")
def download_project(name):
    """The whole video in one file: settings, script, records, its own images and music, and the finished files."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    out = cache_dir() / "exports"
    out.mkdir(parents=True, exist_ok=True)
    archive = shutil.make_archive(str(out / name), "zip", root_dir=folder.parent, base_dir=folder.name)
    return send_from_directory(out, Path(archive).name, as_attachment=True, download_name=f"{name}.zip", max_age=0)


@app.get("/api/job")
def job():
    return jsonify(JOB)


@app.get("/media/<name>/<path:filename>")
def media(name, filename):
    return send_from_directory(_project_dir(name) / "renders", filename, conditional=True)


@app.get("/asset/<name>/<path:filename>")
def asset(name, filename):
    return send_from_directory(_project_dir(name) / "assets", filename, max_age=0)


@app.get("/thumb/<name>.jpg")
def thumb(name):
    renders = _project_dir(name) / "renders"
    videos = sorted(renders.glob("*_16x9_*p.mp4")) or sorted(renders.glob("*.mp4"))
    if not videos:
        abort(404)
    picture = renders / ".thumb.jpg"
    if not picture.is_file() or picture.stat().st_mtime < videos[0].stat().st_mtime:
        ff.ffmpeg(["-ss", 1, "-i", videos[0], "-frames:v", 1, "-vf", "scale=480:-2", picture])
    return send_from_directory(renders, ".thumb.jpg", max_age=0)


def serve(port: int = 8765, open_browser: bool = True) -> None:
    if open_browser:
        threading.Timer(1.0, lambda: os.startfile(f"http://127.0.0.1:{port}")).start()
    app.run(host="127.0.0.1", port=port, threaded=True)
