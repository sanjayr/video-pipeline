"""Knobly Studio: a local website over the pipeline. Runs on this computer only."""
import base64
import hashlib
import json
import os
import queue
import re
import shutil
import subprocess
import tempfile
import threading
import time
from pathlib import Path

import yaml
from flask import Flask, abort, g, jsonify, redirect, request, send_from_directory, session

from . import ff, release as release_module
from .cache import Cache
from .cache import file_sha256
from .project import (ProjectError, character_request, load, picture_prompt, problems_in, pronunciation_file,
                      shared_pronunciation, still_request)
from .run import (Stop, character_history, clip_history, image_history, make_characters, make_images, run,
                  voice_history, voice_requests)
from datetime import datetime, timezone

from . import backup as backup_module
from . import brandkit
from . import film
from . import footage
from . import graphics
from . import library
from . import media as media_module
from . import mockup
from . import providers as providers_module
from . import resolve as resolve_module
from . import review as review_module
from . import sharing
from . import social
from . import sound
from . import sources as sources_module
from . import writer
from .settings import ROOT, brands_dir, cache_dir, load_keys, load_local, load_settings, save_local

app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = 600 * 1024 * 1024  # own video clips can be large
app.config.update(SESSION_COOKIE_SAMESITE="Lax", SESSION_COOKIE_NAME="studio", PERMANENT_SESSION_LIFETIME=7 * 24 * 3600)
# Signs the login cookie. A throwaway key until sharing is on; then the kept one, so a restart signs nobody out.
app.secret_key = os.urandom(32).hex()
PROJECTS = ROOT / "projects"
NAME = re.compile(r"^[a-z0-9][a-z0-9-]{0,60}$")
LANGUAGES = {"en-IN": "English (India)", "hi-IN": "Hindi", "kn-IN": "Kannada", "ta-IN": "Tamil",
             "te-IN": "Telugu", "ml-IN": "Malayalam", "mr-IN": "Marathi", "bn-IN": "Bengali",
             "gu-IN": "Gujarati", "pa-IN": "Punjabi", "od-IN": "Odia"}

NEEDS_STILL = sorted(name for name, provider in providers_module.PICTURE.items() if getattr(provider, "needs_still", False))

JOB = {"running": False, "project": None, "action": None, "log": [], "status": "idle", "message": "", "code": 0,
       "began": 0, "stopping": False}
STOPPED_BY_OWNER = "You stopped it. Everything finished before that is kept."
# Jobs that are safe to cut short: what they have made so far is whole, and the rest is simply made next time.
STOPPABLE = {"build", "animate", "styles", "mockup", "footage", "clips", "images", "characters", "voice", "quick"}
JOB_LOCK = threading.Lock()
# What a running job is doing, in words for the busy message.
RUNNING_WORDS = {"quick": "being made straight through", "animate": "animating its scenes", "mockup": "making its mockup", "styles": "drawing its styles", "build": "being built",
                 "footage": "making its footage", "clips": "making its clips", "images": "making its images",
                 "characters": "making its characters", "voice": "recording its voice"}


def _project_dir(name: str) -> Path:
    if not NAME.match(name):
        abort(400, "Bad project name")
    return PROJECTS / name


def _read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else None


def _git(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")


def _next_step(folder: Path, data: dict, status: str) -> dict:
    """The one thing this video is waiting for, in the owner's words, and the step of the guided path it belongs to."""
    if status == "Released":
        return {"text": "Published", "step": "publish"}
    if status == "Draft" and mockup.needed(data):  # style, then an approved mockup, before anything is produced
        look = mockup.state(folder, data)
        if not look["look"]:
            return {"text": "Choose a style from the catalogue", "step": "style"}
        if not look["approved"]:
            return {"text": "Mockup waiting for your approval" if look["file"] and not look["stale"] else "Make the mockup", "step": "mockup"}
    ai = [s for s in data["scenes"] if "prompt" in s["visual"] and "file" not in s["visual"] and "design" not in s["visual"]]
    if data["picture"]["provider"] in NEEDS_STILL:
        waiting = [s for s in ai if "still" not in s["visual"]]
        if waiting:
            drawn = {entry["scene"] for entry in image_history(folder)}
            ready = sum(1 for s in waiting if s["id"] in drawn)
            if ready:
                return {"text": f"{ready} {'image is' if ready == 1 else 'images are'} waiting for your approval", "step": "images"}
            return {"text": f"Make images for {len(waiting)} {'scene' if len(waiting) == 1 else 'scenes'}", "step": "images"}
    if data["voice"]["provider"] == "dryrun" and status == "Draft":
        return {"text": "Choose a voice, then build", "step": "voice"}
    if status == "Draft" and all("design" in s["visual"] or "file" in s["visual"] for s in data["scenes"]):
        return {"text": "Check the script, then build", "step": "script"}
    made = [s for s in data["scenes"] if (s["visual"].get("design") or {}).get("code") or s.get("made_with") in footage.CLIPS]
    if made:  # every scene approved as final first
        unmade = len(data["scenes"]) - len(made)
        if unmade:
            return {"text": f"Animate {unmade} more {'scene' if unmade == 1 else 'scenes'}", "step": "scenes"}
        waiting = sum(1 for s in data["scenes"] if not s.get("final"))
        if waiting:
            return {"text": f"{waiting} {'scene is' if waiting == 1 else 'scenes are'} waiting for your approval", "step": "scenes"}
    if status == "Built":
        return {"text": "Built: watch it and share it", "step": "publish"}
    return {"text": "Ready to build", "step": "build"}


def _summary(folder: Path) -> dict | None:
    try:
        data = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))
        manifest = _read_json(folder / "manifest.json") or {}
        timeline = _read_json(folder / "build" / "timeline.json") or {}
        deliverables = manifest.get("deliverables", [])
        built = bool(deliverables) and all(d.get("qc", {}).get("passed") for d in deliverables) \
            and all((folder / d["file"]).is_file() for d in deliverables)
        released = (folder / "releases" / f"v{data['version']:03d}.json").is_file()
        status = "Released" if released else "Built" if built else "Draft"
        return {"next": _next_step(folder, data, status), "name": folder.name, "title": data["title"], "language": data["language"],
                "version": data["version"], "formats": len(deliverables) or len(data["formats"]),
                "shapes": list(data["formats"]),  # 16x9, 9x16...: the list shows each video in its own shape
                "duration": timeline.get("duration"), "scenes": len(data["scenes"]),
                "status": status, "archived": bool(data.get("archived")),
                "modified": (folder / "project.yaml").stat().st_mtime}
    except Exception:  # an unreadable project should not break the whole page
        return None


def _trash() -> Path:
    """Where deleted videos are moved to. Nothing the website deletes is destroyed; it can be put back."""
    return PROJECTS.parent / "trash"


def _deleted() -> list:
    found = []
    for folder in sorted(_trash().glob("*/"), reverse=True):
        try:
            data = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))
            found.append({"id": folder.name, "title": data["title"], "deleted": folder.stat().st_mtime})
        except Exception:
            continue
    return found


def _brands() -> list:
    result = []
    for file in sorted(brands_dir().glob("*/brand.yaml")):
        kit = yaml.safe_load(file.read_text(encoding="utf-8"))
        result.append({"id": file.parent.name, "name": kit["name"], "logo": kit.get("logo"),
                       "colours": kit.get("colours", {}), "end_card": kit.get("end_card", {}),
                       "guidelines": kit.get("guidelines", {})})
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


# ---- sharing with testers: a login in front of everything, and a tester's limits (pipeline/sharing.py) -----------

LOGIN_PAGE = """<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Knobly Studio</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f3ee;color:#1c1917;font:16px system-ui,sans-serif}
form{width:min(22rem,calc(100vw - 2rem));background:#fff;border:1px solid #e3ded5;border-radius:14px;padding:1.6rem}h1{font-size:1.25rem;margin:0 0 .3rem}
p{color:#6b655c;margin:0 0 1.1rem;font-size:.92rem}label{display:block;font-weight:600;font-size:.9rem;margin-bottom:.35rem}
input{width:100%;box-sizing:border-box;font:inherit;padding:.6rem .7rem;border:1px solid #cfc8bc;border-radius:8px}
button{margin-top:1rem;width:100%;font:inherit;font-weight:600;padding:.65rem;border:0;border-radius:8px;background:#ef852f;color:#1c1917;cursor:pointer}
.bad{color:#b42318;margin:.8rem 0 0}</style>
<form method="post" action="/login"><h1>Knobly Studio</h1><p>Enter the password you were given to try the studio.</p>
<label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" autofocus required>
<button>Sign in</button>__PROBLEM__</form></html>"""


def _login_page(problem: str = "", status: int = 200):
    import html
    return LOGIN_PAGE.replace("__PROBLEM__", f'<p class="bad" role="alert">{html.escape(problem)}</p>' if problem else ""), status


@app.before_request
def _gate():
    """With sharing off the studio is the owner's alone, as it always was. With it on, nothing is served without a
    login, and a tester's requests are checked against what testers may do."""
    g.role = "owner"
    if not sharing.on():
        return None
    app.secret_key = sharing.secret_key()
    if request.path in ("/login", "/logout"):
        return None
    role = session.get("role")
    if role not in ("owner", "tester"):
        if request.path.startswith("/api/"):
            return jsonify({"ok": False, "problems": ["Please sign in again."]}), 401
        return _login_page() if request.path == "/" else redirect("/")
    g.role = role
    if role != "tester":
        return None
    why = sharing.refused(request.method, request.path)
    if not why and request.method == "POST":
        body = request.get_json(silent=True) or {}
        if request.path == "/api/projects" and body.get("name") and body["name"] not in sharing.tester_videos():
            why = "That video belongs to the studio's owner."
        elif request.path == "/api/projects" and sharing.spends(body.get("project")):
            why = "Paid voices and paid clips are not open to testers. Choose the built-in voice."
        elif request.path in sharing.COUNTED:
            why = sharing.spend("claude")
        elif re.fullmatch(r"/api/projects/[^/]+/animate", request.path):
            scenes = 1
            if body.get("scene") in ("all", "redo"):
                try:
                    saved = yaml.safe_load((_project_dir(request.path.split("/")[3]) / "project.yaml").read_text(encoding="utf-8"))["scenes"]
                    coded = [bool((s["visual"].get("design") or {}).get("code")) for s in saved]
                    scenes = max(1, sum(coded) if body["scene"] == "redo" else len(coded) - sum(coded))
                except (OSError, KeyError, TypeError):
                    scenes = 1
            why = sharing.spend("animate", scenes)
        elif re.fullmatch(r"/api/projects/[^/]+/language", request.path):
            why = sharing.spend("claude")
        elif re.fullmatch(r"/api/projects/[^/]+/mockup", request.path) and str(body.get("notes", "")).strip():
            why = sharing.spend("claude")
    if why:
        return jsonify({"ok": False, "problems": [why]}), 403
    return None


@app.after_request
def _remember_tester_video(response):
    """A video a tester creates becomes a tester's video: the only kind they can open afterwards."""
    if getattr(g, "role", "owner") == "tester" and request.method == "POST" and response.status_code == 200 and (
            request.path == "/api/projects" or re.fullmatch(r"/api/projects/[^/]+/language", request.path)):
        made = (response.get_json(silent=True) or {}).get("name")
        if made:
            sharing.add_tester_video(made)
    return response


@app.get("/login")
def login_page():
    return redirect("/") if not sharing.on() or session.get("role") else _login_page()


@app.post("/login")
def login():
    if not sharing.on():
        return redirect("/")
    address = request.headers.get("Cf-Connecting-Ip") or request.headers.get("X-Forwarded-For", "").split(",")[0].strip() or request.remote_addr or "?"
    try:
        role = sharing.role_for(request.form.get("password", ""), address)
    except PermissionError as error:
        return _login_page(str(error), 429)
    if not role:
        return _login_page("That password is not right.", 401)
    session.clear()
    session["role"] = role
    session.permanent = True
    return redirect("/")


@app.get("/logout")
def logout():
    session.clear()
    return redirect("/")


@app.get("/api/sharing")
def sharing_state():
    return jsonify({"ok": True, **sharing.status()})


@app.post("/api/sharing")
def sharing_switch():
    """Switch sharing on (with the owner's own password) or off. Switching on answers with the tester password,
    once; the owner stays signed in."""
    body = request.get_json(silent=True) or {}
    if not body.get("on"):
        sharing.stop()
        session.clear()
        return jsonify({"ok": True, **sharing.status()})
    try:
        tester = sharing.start(str(body.get("password", "")), int(request.host.rsplit(":", 1)[-1]) if ":" in request.host else 8765)
    except ValueError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400
    app.secret_key = sharing.secret_key()
    session["role"] = "owner"
    session.permanent = True
    return jsonify({"ok": True, "tester_password": tester, **sharing.status()})


@app.post("/api/sharing/<what>")
def sharing_change(what):
    """A new tester password (the old one stops working for new sign-ins), or a new link."""
    if what == "password":
        return jsonify({"ok": True, "tester_password": sharing.new_tester_password(), **sharing.status()})
    if what == "link":
        sharing.start_tunnel(int(request.host.rsplit(":", 1)[-1]) if ":" in request.host else 8765)
        return jsonify({"ok": True, **sharing.status()})
    abort(404)


@app.get("/")
def index():
    return send_from_directory(Path(__file__).parent / "static", "index.html", max_age=0)


@app.get("/assets/<path:filename>")
def assets(filename):
    """Scripts, styles and fonts of the page (built from ui/ into pipeline/static). Their names change with their content,
    so the browser may keep them for a year; the guide films keep their names when re-recorded, so they are not kept."""
    cached = not filename.startswith("guides/")
    return send_from_directory(Path(__file__).parent / "static" / "assets", filename,
                               max_age=31536000 if cached else 0)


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
    tester = getattr(g, "role", "owner") == "tester"
    if tester:  # only what testers made; nothing of the owner's videos, repository, backups or deleted list
        mine = sharing.tester_videos()
        projects = [p for p in projects if p["name"] in mine]
        releases = []  # testers cannot publish
        remote = ""
    return jsonify({
        "role": "tester" if tester else "owner",
        "sharing": sharing.on(),
        "projects": sorted((p for p in projects if not p["archived"]), key=lambda p: -p["modified"]),
        # Put away but kept whole: off every list except the Videos page's own "Archived" group.
        "archived": sorted((p for p in projects if p["archived"]), key=lambda p: -p["modified"]),
        "deleted": [] if tester else _deleted(),
        "releases": sorted(releases, key=lambda r: r["released"], reverse=True),
        "integrations": {
            "sarvam": "SARVAM_API_KEY" in keys, "fal": "FAL_KEY" in keys, "github": bool(remote),
            "flow": library.tools()["flow"]},
        "repo": remote,
        "unpushed": False if tester else bool(_git("status", "--porcelain").stdout.strip()),
        "storage": {"cache": _folder_bytes(cache_dir()), "free": disk.free, "total": disk.total},
        "backup": [] if tester else settings["backup"]["destinations"],
        "brands": _brands(),
        "dictionary": shared_pronunciation(),
        "options": {
            # What the Video Editor needs to lay a timeline out the way a build will.
            "timing": {"fps": settings["fps"], "voice_pad": settings["voice"]["pad_seconds"],
                       "end_card_seconds": settings["graphics"]["end_card"]["seconds"],
                       "opening_seconds": settings["thumbnails"]["opening_seconds"],
                       "music_db": settings["music"]["volume_db"]},
            # The music the studio can make by itself: [style, name], in the order shown.
            "music_styles": [[style, label] for style, (label, _) in sound.MUSIC.items()],
            # The looks a film's animated scenes can have: [look, name, what it is like].
            "looks": [[look, mockup.STYLES[look][0], mockup.STYLES[look][1]] for look in film.LOOKS],  # plain names, as on the Style step
            # About how many minutes one animated scene takes, from the writer and review settings (for the confirm dialogs).
            "scene_minutes": round((5 if settings["film"].get("review") else 3) * (0.6 if settings["film"].get("model") == "sonnet" else 1)),
            "sizes": {**settings["aspects"], "whatsapp_short_side": settings["whatsapp"]["short_side"]},
            # Smaller versions a format can also be made in: {id: [label, shorter side in pixels]}.
            "versions": {key: [spec["label"], spec["short_side"]] for key, spec in settings["versions"].items()},
            "speakers": settings["providers"]["sarvam"]["speakers"],
            "sarvam_women": settings["providers"]["sarvam"].get("women", []),
            # The built-in voice's speakers for each language it can speak; empty when it is not installed here.
            "builtin_voices": ({code: spec["voices"] for code, spec in settings["providers"]["kokoro"]["languages"].items()}
                               if Path(settings["providers"]["kokoro"]["python"]).is_file() else {}),
            "controls": settings["providers"]["sarvam"]["controls"],
            "languages": LANGUAGES, "mix_names": writer.MIX_NAMES, "formats": list(settings["aspects"]),
            # ElevenLabs: its voices, which of them are women, its control and its prices.
            "elevenlabs": {"voices": settings["providers"]["elevenlabs"]["voices"],
                           "women": settings["providers"]["elevenlabs"]["women"],
                           "stability": settings["providers"]["elevenlabs"]["controls"]["stability"],
                           "usd_per_1000_chars": settings["providers"]["elevenlabs"]["usd_per_1000_chars"]},
            "voice": {"kokoro": {"label": "Built-in voice (free, English and Hindi)", "models": ["kokoro-v1"]},
                      "elevenlabs": {"label": "ElevenLabs (natural voices, paid)",
                                     "models": list(settings["providers"]["elevenlabs"]["usd_per_1000_chars"])},
                      "dryrun": {"label": "Test tone (free)", "models": ["tone"]},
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
            short = (settings["whatsapp"]["short_side"] if d["variant"] == "whatsapp"
                     else settings["versions"].get(d["variant"], {}).get("short_side"))
            if short:
                scale = short / min(width, height)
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
    # Up to date: built since the words, designs and settings were last saved, and nothing is running for this video.
    built = folder / "manifest.json"
    up_to_date = built.is_file() and built.stat().st_mtime >= (folder / "project.yaml").stat().st_mtime and not _busy(name)
    return jsonify({"name": name, "project": data, "summary": _summary(folder), "files": files,
                    "thumbnails": thumbnails, "up_to_date": up_to_date,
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
    # The style and mockup record is the studio's own (pipeline/mockup.py): a page that loaded the video before an
    # approval must not undo it when it saves.
    data.pop("mockup", None)
    if (folder / "project.yaml").is_file():
        kept = (yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8")) or {}).get("mockup")
        if kept:
            data["mockup"] = kept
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
    guidelines = {key: " ".join(str(kit.get("guidelines", {}).get(key) or "").split())[:400] for key in brandkit.GUIDELINES}
    if any(guidelines.values()):  # the brand in words: fed to the script writer when a video uses this kit
        saved["guidelines"] = {key: value for key, value in guidelines.items() if value}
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


@app.post("/api/brands/suggest")
def suggest_brand():
    """Work out a brand kit from a website address or an uploaded screenshot of the site. About half a minute;
    nothing is saved: the proposal fills the form."""
    upload = request.files.get("file")
    try:
        if upload:
            ext = Path(upload.filename or "").suffix.lower()
            if ext not in media_module.IMAGE_TYPES:
                return jsonify({"ok": False, "problems": ["Please choose a picture of the website: PNG, JPG or WebP."]}), 400
            cache_dir().mkdir(parents=True, exist_ok=True)
            with tempfile.TemporaryDirectory(prefix="upload-", dir=cache_dir()) as folder:
                picture = Path(folder) / f"upload{ext}"
                upload.save(picture)
                try:
                    found = brandkit.from_picture(picture)
                except OSError:
                    return jsonify({"ok": False, "problems": ["That file could not be opened as a picture."]}), 400
        else:
            found = brandkit.from_website(str((request.get_json(silent=True) or {}).get("link", "")))
    except writer.WriterError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400
    return jsonify({"ok": True, **found})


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
    # designed: a detailed script with instructions and an on-screen design for every scene, made without any footage
    material = sources_module.for_prompt(body.get("sources") or []) if body.get("designed") else ""
    try:
        if body.get("designed"):
            script = writer.storyboard(str(body.get("brief", "")), language, LANGUAGES.get(language, language),
                                       int(body.get("seconds") or 30), mixed=bool(body.get("mixed")), sources=material,
                                       answers=body.get("answers") if isinstance(body.get("answers"), dict) else None)
        else:
            script = writer.draft(str(body.get("brief", "")), language, LANGUAGES.get(language, language),
                                  int(body.get("seconds") or 30), mixed=bool(body.get("mixed")))
    except writer.WriterError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400
    if body.get("designed"):  # the music the script's own audio direction asks for, from what the studio can make
        script["music"] = sound.pick_music((script.get("plan") or {}).get("audio"))
    return jsonify({"ok": True, "script": script})


@app.post("/api/projects/<name>/studio-music")
def studio_music(name):
    """Put one of the studio's own music loops into the video's files. With `apply` it also becomes the video's
    music; otherwise the page saves that choice itself. Free; a style is made once and then reused."""
    folder = _project_dir(name)
    file = folder / "project.yaml"
    if not file.is_file():
        abort(404)
    body = request.get_json(silent=True) or {}
    style = str(body.get("style", ""))
    if style not in sound.MUSIC:
        abort(400)
    settings = load_settings()
    try:
        made, _, _ = Cache(cache_dir()).fetch("music", {"recipe": sound.RECIPE, "style": style}, "wav",
                                              lambda tmp: sound.make("music", style, tmp, settings))
    except RuntimeError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400
    (folder / "assets").mkdir(exist_ok=True)
    saved = f"assets/music-studio-{style}.wav"
    shutil.copyfile(made, folder / saved)
    if body.get("apply"):
        if _busy(name):
            return jsonify({"ok": False, "problems": ["This video is being worked on. Wait until it has finished."]}), 409
        data = yaml.safe_load(file.read_text(encoding="utf-8"))
        data["music"] = {"file": saved}
        file.write_text(yaml.safe_dump(data, sort_keys=False, allow_unicode=True, width=1000), encoding="utf-8", newline="\n")
    return jsonify({"ok": True, "file": saved})


def _busy(name: str) -> bool:
    return JOB["running"] and JOB["project"] == name


@app.post("/api/projects/<name>/archive")
def archive_project(name):
    """Put a video away, or bring it back. Nothing else about it changes."""
    file = _project_dir(name) / "project.yaml"
    if not file.is_file():
        abort(404)
    if _busy(name):
        return jsonify({"ok": False, "problems": ["This video is being worked on. Wait until it has finished."]}), 409
    data = yaml.safe_load(file.read_text(encoding="utf-8"))
    data.pop("archived", None)
    if (request.get_json(silent=True) or {}).get("archived", True):
        data["archived"] = True
    file.write_text(yaml.safe_dump(data, sort_keys=False, allow_unicode=True, width=1000), encoding="utf-8", newline="\n")
    return jsonify({"ok": True, "name": name})


@app.post("/api/projects/<name>/delete")
def delete_project(name):
    """Take a video off the studio. Its folder is moved to trash/, whole, so it can be put back; generated
    clips and voice lines stay in the cache, and anything published on GitHub is not touched."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    if _busy(name):
        return jsonify({"ok": False, "problems": ["This video is being worked on. Wait until it has finished."]}), 409
    _trash().mkdir(exist_ok=True)
    kept = f"{name}--{datetime.now().strftime('%Y%m%d-%H%M%S')}"
    try:
        folder.rename(_trash() / kept)
    except OSError:
        return jsonify({"ok": False, "problems": ["The video's folder is in use by another program (a player or "
                                                  "an open file). Close it and try again."]}), 409
    return jsonify({"ok": True, "id": kept})


@app.post("/api/projects/<name>/files/<filename>/delete")
def delete_file(name, filename):
    """Remove one finished file. The video stops making that format (or that smaller or WhatsApp version), so it stays
    complete and the next build does not bring the file back. The file itself is moved to trash/files/."""
    folder = _project_dir(name)
    manifest = _read_json(folder / "manifest.json") or {}
    chosen = next((d for d in manifest.get("deliverables", []) if Path(d["file"]).name == filename), None)
    if not (folder / "project.yaml").is_file() or not chosen:
        abort(404)
    data = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))

    def refuse(why: str):
        return jsonify({"ok": False, "problems": [why]}), 409
    if _busy(name):
        return refuse("This video is being worked on. Wait until it has finished.")
    if (folder / "releases" / f"v{data['version']:03d}.json").is_file():
        return refuse("This version is published, and a published version is kept exactly as it is. "
                      "Raise the version number to change which files the video has.")
    small = bool(chosen["variant"])  # a WhatsApp or smaller version: only that file goes, the format stays
    if not small and len(data["formats"]) == 1:
        return refuse("This is the video's only format. To remove the whole video, delete it from the Videos page.")
    going = [d for d in manifest["deliverables"]
             if d["format"] == chosen["format"] and (not small or d["variant"] == chosen["variant"])]
    kept = _trash() / "files" / f"{name}--{datetime.now().strftime('%Y%m%d-%H%M%S')}"
    kept.mkdir(parents=True, exist_ok=True)
    try:
        for d in going:
            if (folder / d["file"]).is_file():
                (folder / d["file"]).rename(kept / Path(d["file"]).name)
    except OSError:
        return refuse("The file is in use by another program (a player, perhaps). Close it and try again.")
    lists = () if small and chosen["variant"] != "whatsapp" else ("whatsapp_formats",) if small else ("formats", "whatsapp_formats", "burned_captions")
    for key in lists:
        if key in data:
            data[key] = [f for f in data[key] if f != chosen["format"]]
            if not data[key]:
                del data[key]
    versions = data.get("versions", {})
    if not small:
        versions.pop(chosen["format"], None)
    elif chosen["variant"] != "whatsapp" and chosen["format"] in versions:
        versions[chosen["format"]] = [v for v in versions[chosen["format"]] if v != chosen["variant"]]
        if not versions[chosen["format"]]:
            del versions[chosen["format"]]
    if "versions" in data and not versions:
        del data["versions"]
    if "no_full" in data:  # a format left with no smaller version gets its full-size file back at the next build
        data["no_full"] = [f for f in data["no_full"] if f in data["formats"]
                           and (f in data.get("whatsapp_formats", []) or versions.get(f))]
        if not data["no_full"]:
            del data["no_full"]
    manifest["deliverables"] = [d for d in manifest["deliverables"] if d not in going]
    (folder / "project.yaml").write_text(yaml.safe_dump(data, sort_keys=False, allow_unicode=True, width=1000),
                                         encoding="utf-8", newline="\n")
    (folder / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    return jsonify({"ok": True, "name": name})


@app.post("/api/deleted/<kept>/restore")
def restore_project(kept):
    """Put a deleted video back where it was."""
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,60}--\d{8}-\d{6}", kept) or not (_trash() / kept).is_dir():
        abort(404)
    name = kept.split("--")[0]
    if (PROJECTS / name).exists():
        return jsonify({"ok": False, "problems": ["A video with the same name has been made since. Rename or delete that one first."]}), 409
    (_trash() / kept).rename(PROJECTS / name)
    return jsonify({"ok": True, "name": name})


@app.post("/api/suggest")
def suggest_answers():
    """Suggested answers to the New video page's questions, from what the video is about. Nothing is saved."""
    body = request.get_json()
    try:
        answers = writer.suggest(str(body.get("brief", "")), body.get("choices") if isinstance(body.get("choices"), dict) else {},
                                 sources=sources_module.for_prompt(body.get("sources") or [], limit=20_000))
    except writer.WriterError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400
    return jsonify({"ok": True, "answers": answers})


@app.post("/api/describe")
def describe_video():
    """What the video is about, written from the source material as a professional brief. Nothing is saved."""
    body = request.get_json() or {}
    try:
        text = writer.describe(sources_module.for_prompt(body.get("sources") or [], limit=40_000), str(body.get("typed", "")),
                               change=str(body.get("change", "")))
    except writer.WriterError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400
    return jsonify({"ok": True, "brief": text})


@app.post("/api/source")
def read_source():
    """The words of one piece of source material: an uploaded document, or a YouTube, Google Drive or web link.
    Nothing is saved; the text goes back to the page, which sends it along when the script is written."""
    try:
        upload = request.files.get("file")
        if upload:
            source = sources_module.read_file(Path(upload.filename or "file").name, upload.read())
        else:
            link = str((request.get_json(silent=True) or {}).get("link", ""))
            tester = getattr(g, "role", "owner") == "tester"
            if tester and not sharing.public_address(link):
                raise sources_module.SourceError("That address is not on the public internet.")
            source = sources_module.read_link(link, private=not tester)  # the owner's private Google files are the owner's
    except sources_module.SourceError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400
    return jsonify({"ok": True, "source": {**source, "chars": len(source["text"])}})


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
    body = request.get_json() or {}
    try:
        # designed: a script written outside the studio starts a video; every scene gets a plain layout to begin with
        script = writer.import_scenes(str(body.get("text", "")), designed=bool(body.get("designed")))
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
    if what == "script.md":  # the whole production script as one document to read, print or hand to someone
        data = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))
        built = (_read_json(folder / "build" / "timeline.json") or {}).get("duration")
        text = writer.script_document(data, load_settings(), built if isinstance(built, (int, float)) else None)
        return app.response_class(text, mimetype="text/markdown", headers={
            "Content-Disposition": f'attachment; filename="{name}_script.md"', "Cache-Control": "no-store"})
    if what == "styles.pdf" or re.fullmatch(r"mockup-v\d{1,4}\.pdf", what) or re.fullmatch(r"look-[a-z]+-\d\.jpg", what):
        # the style catalogue, each mockup version, and the sample pictures of each style on the Style step
        if not (folder / mockup.FOLDER / what).is_file():
            abort(404)
        return send_from_directory(folder / mockup.FOLDER, what, as_attachment=request.args.get("save") == "1",
                                   download_name=f"{name}_{what}", max_age=0)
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


def _start(action: str, name: str, work) -> tuple:
    with JOB_LOCK:
        if JOB["running"]:
            minutes = int((time.time() - JOB["began"]) // 60)
            doing = RUNNING_WORDS.get(JOB["action"], "working on it")
            return jsonify({"ok": False, "problems": [
                f"Another video, {JOB['project']}, is {doing} ({minutes} minutes in so far). Stop it, or wait for it to finish."]}), 409
        JOB.update(running=True, project=name, action=action, log=[], status="running", message="", code=0,
                   began=time.time(), stopping=False)
    started = datetime.now(timezone.utc).isoformat(timespec="seconds")

    def say(line="") -> None:
        if JOB["stopping"]:  # the owner pressed Stop: go no further
            raise Stop(STOPPED_BY_OWNER, 130)
        JOB["log"].extend(str(line).splitlines() or [""])

    def target():
        try:
            work(say)
            JOB.update(status="done")
        except Stop as stop:
            JOB.update(status="stopped", message=str(stop), code=stop.code)
        except ProjectError as error:
            JOB.update(status="stopped", message=str(error), code=2)
        except Exception as error:  # keep the site alive whatever a job does
            JOB.update(status="failed", message=f"{type(error).__name__}: {error}", code=1)
        finally:
            if JOB["stopping"]:  # whatever the stopped step reported, the reason is the owner's own
                JOB.update(status="stopped", message=STOPPED_BY_OWNER, code=130)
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
    approve = bool((request.get_json(silent=True) or {}).get("approve")) and getattr(g, "role", "owner") != "tester"
    def build(say) -> None:
        run(folder, approve=approve, say=say)
        settings = load_settings()
        if load_local().get("auto_backup") and settings["backup"]["destinations"]:  # switched on under Backups
            say("")
            backup_module.backup(settings["backup"]["destinations"], say=say)

    actions = {
        "build": build,
        "clips": lambda say: run(folder, until="picture", approve=approve, say=say),  # Scene Studio: pictures only
        "voice": lambda say: run(folder, until="voice", say=say),  # Voice Studio: the voice lines only
    }
    if action not in actions:  # publishing to GitHub was removed on the owner's request (2026-11-19)
        abort(404)
    if action == "build":
        waiting = _mockup_waiting(folder)
        if waiting:
            return jsonify({"ok": False, "problems": [waiting]}), 409
    return _start(action, name, actions[action])


def _mockup_waiting(folder: Path) -> str:
    """Why this video may not be produced yet (no style chosen, no approved mockup), or ""."""
    return mockup.blocked(folder, yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8")))


@app.get("/api/projects/<name>/mockup")
def mockup_state(name):
    """Where the video is on the Style and Mockup steps."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    return jsonify(mockup.state(folder, yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))))


@app.post("/api/projects/<name>/styles")
def make_styles(name):
    """Draw the style catalogue: every look, with the video's own opening scenes in it, as one PDF. Under a minute."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)

    def work(say) -> None:
        try:
            mockup.catalogue(folder, say)
        except mockup.MockupError as error:
            raise Stop(str(error), 1) from None
    return _start("styles", name, work)


@app.post("/api/projects/<name>/style")
def choose_style(name):
    """The owner picked a style from the catalogue: it becomes the video's look."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    if _busy(name):
        return jsonify({"ok": False, "problems": ["Wait for the job on this video to finish."]}), 409
    try:
        return jsonify({"ok": True, "mockup": mockup.choose(folder, str((request.get_json(silent=True) or {}).get("look", "")))})
    except mockup.MockupError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400


@app.post("/api/projects/<name>/mockup")
def make_mockup(name):
    """Draw the next version of the mockup. With `notes`, the writer first changes the script as the owner asks."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    notes = str((request.get_json(silent=True) or {}).get("notes", ""))[:2000]

    def work(say) -> None:
        try:
            if notes.strip():
                mockup.revise(folder, notes, say)
            else:
                mockup.make(folder, say)
        except (mockup.MockupError, writer.WriterError) as error:
            raise Stop(str(error), 1) from None
    return _start("mockup", name, work)


@app.post("/api/projects/<name>/quick")
def quick_video(name):
    """Quick video, chosen on New video: the script is taken as approved, the recommended style is chosen, the mockup is
    made and taken as approved, every scene is animated, and the video is built. Each step can still be changed later.
    A scene that cannot be finished is kept and named, and the build is skipped until it is."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    if _busy(name):
        return jsonify({"ok": False, "problems": ["Wait for the job on this video to finish."]}), 409

    def load() -> dict:
        return yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))

    def work(say) -> None:
        data = load()
        for scene in data["scenes"]:  # taken as approved, as the owner asked for it straight through
            scene["approved"] = True
        (folder / "project.yaml").write_text(yaml.safe_dump(data, sort_keys=True, allow_unicode=True), encoding="utf-8", newline=chr(10))
        say("quick     the script is approved; choosing the style")
        mockup.choose(folder, film.look_of(folder, data) or film.DEFAULT_LOOK)
        say("quick     making the mockup")
        mockup.make(folder, say)
        mockup.approve(folder, mockup.state(folder, load())["version"])
        data = load()
        todo = [s["id"] for s in data["scenes"] if isinstance(s["visual"].get("design"), dict) and not s["visual"]["design"].get("code")
                and s.get("made_with") not in footage.CLIPS]
        failed = _animate_each(folder, todo, say)
        say("")
        run(folder, say=say)  # a build never pays for anything without the owner's approval
        if failed:
            raise Stop(f"{len(todo) - len(failed)} of {len(todo)} scenes are done. Not finished: {', '.join(failed)}. "
                       "Press Animate on each to try it again.", 1)

    return _start("quick", name, work)


@app.post("/api/projects/<name>/mockup/approve")
def approve_mockup(name):
    """The owner approved the latest mockup: the video may now be animated and built."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    if _busy(name):
        return jsonify({"ok": False, "problems": ["Wait for the job on this video to finish."]}), 409
    try:
        version = int((request.get_json(silent=True) or {}).get("version", 0))
        return jsonify({"ok": True, "mockup": mockup.approve(folder, version)})
    except (mockup.MockupError, ValueError) as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400


def _animate_each(folder: Path, todo: list, say) -> list:
    """Write the animation of each scene in `todo`. With the design review on, one scene at a time: a scene that fails is
    kept and named, and the rest carry on. Otherwise one sitting for all of them. Returns the scenes that failed."""
    failed = []
    try:
        if load_settings()["film"].get("review"):
            for one in todo:
                try:
                    film.animate(folder, one, "", say)
                except writer.WriterError as error:
                    say(f"animate   {one}  not finished: {str(error)[:160]}")
                    failed.append(one)
        elif todo:
            film.animate_all(folder, todo, say)
    except writer.WriterError as error:
        raise Stop(str(error), 1) from None
    return failed


@app.post("/api/projects/<name>/animate")
def animate_scene(name):
    """Have Claude Code write one scene's animation, or change it as the owner asks (`note`). A few minutes.
    With `then: "build"` the video is built straight afterwards, so "all" followed by a build is the whole video
    made in one go from its script."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    body = request.get_json(silent=True) or {}
    scene, note = str(body.get("scene", "")), str(body.get("note", ""))[:2000]
    if not re.fullmatch(r"s\d{2,3}|all|redo", scene):
        abort(400)
    then_build = body.get("then") == "build"
    waiting = _mockup_waiting(folder)
    if waiting:
        return jsonify({"ok": False, "problems": [waiting]}), 409

    def work(say) -> None:
        todo = [scene]
        if scene == "all":  # every scene that has no animation yet, one after another
            saved = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))["scenes"]
            todo = [s["id"] for s in saved if isinstance(s["visual"].get("design"), dict) and not s["visual"]["design"].get("code")
                    and s.get("made_with") not in footage.CLIPS]
        if scene == "redo":  # every animated scene that is not final, written again from nothing in the film's look
            saved = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))["scenes"]
            todo = [s["id"] for s in saved if isinstance(s["visual"].get("design"), dict) and s["visual"]["design"].get("code")
                    and not s.get("final") and s.get("made_with") not in footage.CLIPS]
        if scene not in ("all", "redo"):
            try:
                film.animate(folder, scene, note, say)
            except writer.WriterError as error:
                raise Stop(str(error), 1) from None
            failed = []
        else:
            failed = _animate_each(folder, todo, say)
        if then_build and not failed:  # free: a build never pays for anything without the owner's approval
            say("")
            run(folder, say=say)
        if failed:
            raise Stop(f"{len(todo) - len(failed)} of {len(todo)} scenes are done. Not finished: {', '.join(failed)}. "
                       "Press Animate on each to try it again.", 1)
    return _start("animate", name, work)


@app.post("/api/projects/<name>/footage")
def make_footage(name):
    """Make one scene's clip with Google Flow or Google Veo, in the owner's signed-in Chrome. Several minutes."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    body = request.get_json(silent=True) or {}
    scene, maker, prompt = str(body.get("scene", "")), str(body.get("maker", "")), str(body.get("prompt", ""))[:3000]
    if not re.fullmatch(r"s\d{2,3}", scene) or maker not in footage.MAKERS:
        abort(400)

    def work(say) -> None:
        try:
            footage.make(folder, scene, maker, prompt, say)
        except writer.WriterError as error:
            raise Stop(str(error), 1) from None
    return _start("footage", name, work)


@app.post("/api/projects/<name>/own-clip")
def own_clip(name):
    """Use a clip the owner made outside the studio as one scene's picture, or take it off again (no file sent)."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    scene = str(request.form.get("scene", ""))
    if not re.fullmatch(r"s\d{2,3}", scene):
        abort(400)
    if _busy(name):
        return jsonify({"ok": False, "problems": ["This video is being worked on. Wait until it has finished."]}), 409
    upload = request.files.get("file")
    try:
        if not upload:
            footage.remove_own(folder, scene, str(request.form.get("back", "")))
            return jsonify({"ok": True})
        return jsonify({"ok": True, **footage.add_own(folder, scene, upload.filename or "", upload.read())})
    except writer.WriterError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400


@app.post("/api/projects/<name>/backdrop")
def scene_backdrop(name):
    """Give one scene a picture to fill the frame behind its animation, or take it away (no file sent)."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    scene = str(request.form.get("scene", ""))
    if not re.fullmatch(r"s\d{2,3}", scene):
        abort(400)
    if _busy(name):
        return jsonify({"ok": False, "problems": ["This video is being worked on. Wait until it has finished."]}), 409
    upload = request.files.get("file")
    try:
        saved = footage.set_backdrop(folder, scene, upload.filename or "", upload.read()) if upload else footage.set_backdrop(folder, scene)
    except writer.WriterError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400
    return jsonify({"ok": True, "file": saved})


_preview_queue: "queue.Queue" = queue.Queue()  # small clips waiting to be made, in the order they were asked for
_preview_state: dict = {}  # clip -> "drawing", or (when its code was last changed, why it could not be drawn)
_preview_guard = threading.Lock()
_preview_worker = None


def _preview_clip(folder: Path, scene: str, shape: str) -> Path:
    """Where a coded scene's small clip is. A scene written by hand, or a sample, may never have had one drawn,
    and a studio set up from the repository has neither the small clips nor the finished videos (both stay out
    of git). A missing clip is made in the background: cut from the finished video, else drawn from the scene's
    own code. The request that found it missing never waits: drawing takes most of a minute a clip, longer than
    a page's request lasts through the sharing link, so the page asks `previews` how far along it is."""
    clip = folder / "film" / "preview" / f"{scene}-{shape}.mp4"
    code = folder / "film" / f"{scene}.tsx"
    if clip.is_file() or not code.is_file():
        return clip
    global _preview_worker
    with _preview_guard:
        state = _preview_state.get(str(clip))
        if state == "drawing" or (isinstance(state, tuple) and state[0] == code.stat().st_mtime):
            return clip  # already waiting, or it failed and the code has not changed since
        _preview_state[str(clip)] = "drawing"
        _preview_queue.put((folder, scene, shape, clip, code))
        if _preview_worker is None or not _preview_worker.is_alive():
            _preview_worker = threading.Thread(target=_make_previews, daemon=True)
            _preview_worker.start()
    return clip


def _make_previews() -> None:
    """One clip at a time: cutting and drawing are heavy, and the page asks for a whole film strip at once."""
    while True:
        folder, scene, shape, clip, code = _preview_queue.get()
        changed, why = code.stat().st_mtime if code.is_file() else 0, ""
        try:
            if not clip.is_file() and not _cut_preview(folder, scene, shape, clip, code):
                why = _draw_preview(folder, scene, shape, clip, code)
        except Exception as error:  # the worker must outlive any one clip
            why = str(error) or type(error).__name__
        with _preview_guard:
            if clip.is_file() or why is None:  # None: put off (the video is being worked on), ask again later
                _preview_state.pop(str(clip), None)
            else:
                _preview_state[str(clip)] = (changed, why or "The picture could not be drawn.")
                print(f"preview   {folder.name} {scene} {shape}: {why}", flush=True)


def _cut_preview(folder: Path, scene: str, shape: str, clip: Path, code: Path) -> bool:
    """Cut the scene's small clip from the finished video, when there is one made after the scene was last changed."""
    try:
        slot = next(s for s in json.loads((folder / "build" / "timeline.json").read_text(encoding="utf-8"))["scenes"]
                    if s["scene"] == scene)
        made = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))["deliverables"]
        full = next(folder / d["file"] for d in made
                    if d["format"] == ("16x9" if shape == "wide" else "9x16") and not d["variant"])
    except (OSError, ValueError, KeyError, StopIteration):
        return False
    if not full.is_file() or full.stat().st_mtime < code.stat().st_mtime:  # the scene was changed after the build
        return False
    clip.parent.mkdir(parents=True, exist_ok=True)
    fresh = clip.with_name(f"{scene}-{shape}.new.mp4")
    try:
        ff.ffmpeg(["-ss", slot["start"], "-t", slot["duration"], "-i", full, "-an",
                   "-vf", "scale=960:540" if shape == "wide" else "scale=540:960",
                   "-c:v", "libx264", "-crf", 23, "-pix_fmt", "yuv420p", "-movflags", "+faststart", fresh])
        os.replace(fresh, clip)
    except (OSError, subprocess.CalledProcessError, RuntimeError):
        fresh.unlink(missing_ok=True)
    return clip.is_file()


def _draw_preview(folder: Path, scene: str, shape: str, clip: Path, code: Path):
    """Draw the scene's small clip in the shape asked for, from its code as it stands. Answers why it could not
    be ("" when it was), or None when it was put off: never while the video is being worked on, when the code
    may be half written and the job draws the clips itself as it finishes."""
    if _busy(folder.name):
        return None
    try:
        data = load(folder)
        about = next(s for s in data["scenes"] if s["id"] == scene)
        seconds = film._about(folder)["planned"].get(scene) or film.planned_seconds(folder, about)
        brand = {**load_settings()["graphics"]["brand"], **data.get("brand", {})}
        film.preview(folder, scene, brand, data["language"], seconds, say=lambda line: None, shapes=(shape,))
    except (ProjectError, writer.WriterError, OSError, ValueError, KeyError, StopIteration) as error:
        return str(error) or type(error).__name__
    return ""


def _preview_status(folder: Path, scene: str, shape: str) -> dict:
    """`clip`: ready, drawing, or the reason a scene's small clip could not be made; `still`: whether there is a
    picture of it to show meanwhile. Asking starts the making."""
    clip = _preview_clip(folder, scene, shape)
    state = _preview_state.get(str(clip))
    return {"clip": "ready" if clip.is_file() else state[1] if isinstance(state, tuple) else "drawing",
            "still": clip.is_file() or clip.with_suffix(".jpg").is_file()}


@app.get("/api/projects/<name>/previews")
def previews(name):
    """How far along each coded scene's small clip is, so the film strip shows a picture, "being drawn" or the
    reason, and never a broken frame. `tall` asks about the tall clips as well."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    shapes = ("wide", "tall") if request.args.get("tall") else ("wide",)
    scenes = sorted(code.stem for code in (folder / "film").glob("s*.tsx") if re.fullmatch(r"s\d{2,3}", code.stem))
    return jsonify({"scenes": {scene: {shape: _preview_status(folder, scene, shape) for shape in shapes} for scene in scenes},
                    "techniques": _techniques(folder)})


def _techniques(folder: Path) -> dict:
    """{scene: [names]}: the animation techniques the studio has chosen for each scene (pipeline/skills.py), from
    the film's direction once it is written and from the scene's own words before that."""
    from . import skills
    try:
        data = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8")) or {}
        if not film.look_of(folder, data):
            return {}
        direction = folder / "film" / "DIRECTION.md"
        picked = skills.chosen(direction.read_text(encoding="utf-8") if direction.is_file() else "", data)
    except (OSError, yaml.YAMLError, KeyError, TypeError):
        return {}
    return {scene: skills.names(ids) for scene, ids in picked.items() if ids}


@app.get("/film/<name>/<scene>-<shape>.mp4")
def film_preview(name, scene, shape):
    """The small clip of one coded scene, to watch before the video is built."""
    if not re.fullmatch(r"s\d{2,3}", scene) or shape not in ("wide", "tall"):
        abort(400)
    clip = _preview_clip(_project_dir(name), scene, shape)
    return send_from_directory(clip.parent, clip.name, conditional=True, max_age=0)


@app.get("/poster/<name>/<scene>-<shape>.jpg")
def scene_poster(name, scene, shape):
    """A still picture of one scene's clip, for the film strip: a picture always shows, where a video may not
    have loaded its first frame yet. `shape` is wide or tall for a coded scene, footage for a Flow or Veo clip.
    The stills of coded scenes are kept in git, so a studio set up from the repository shows them at once."""
    if not re.fullmatch(r"s\d{2,3}", scene) or shape not in ("wide", "tall", "footage"):
        abort(400)
    folder = _project_dir(name)
    out = folder / "film" / "preview"
    picture = out / f"{scene}-{shape}.jpg"
    clip = out / f"{scene}-{shape}.mp4" if shape == "footage" else _preview_clip(folder, scene, shape)
    if shape == "footage":
        data = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8")) if (folder / "project.yaml").is_file() else {}
        file = next((s["visual"].get("file") for s in data.get("scenes", []) if s["id"] == scene), None)
        clip = folder / file if file else clip
    elif not clip.is_file() and picture.is_file():  # the clip is still to be made: the still that came with the video
        return send_from_directory(out, picture.name, max_age=0)
    if clip.is_file() and clip.suffix.lower() in media_module.IMAGE_TYPES:  # the owner's own picture is its own still
        return send_from_directory(clip.parent, clip.name, max_age=0)
    if not clip.is_file() or clip.suffix.lower() not in media_module.VIDEO_TYPES:
        abort(404)
    if not picture.is_file() or picture.stat().st_mtime < clip.stat().st_mtime:
        out.mkdir(parents=True, exist_ok=True)
        seconds = float(ff.probe(clip)["format"].get("duration") or 0)
        ff.ffmpeg(["-ss", round(min(4, seconds / 2), 2), "-i", clip, "-frames:v", 1, "-vf", "scale=640:-2", "-q:v", 3, picture])
    return send_from_directory(out, picture.name, max_age=0)


@app.post("/api/projects/<name>/picture")
def set_picture(name):
    """Give the video its brand logo or its own thumbnail image, or take one away (no file sent)."""
    folder = _project_dir(name)
    file = folder / "project.yaml"
    what = request.form.get("what")
    if not file.is_file() or what not in ("logo", "thumbnail"):
        abort(404)
    if _busy(name):
        return jsonify({"ok": False, "problems": ["This video is being worked on. Wait until it has finished."]}), 409
    data = yaml.safe_load(file.read_text(encoding="utf-8"))
    upload = request.files.get("file")
    saved = None
    if upload:
        ext = Path(upload.filename or "").suffix.lower()
        if ext not in media_module.IMAGE_TYPES:
            return jsonify({"ok": False, "problems": ["Please choose an image: PNG, JPG or WebP."]}), 400
        content = upload.read()
        (folder / "assets").mkdir(parents=True, exist_ok=True)
        saved = f"assets/{what}-{hashlib.sha256(content).hexdigest()[:10]}{ext}"
        (folder / saved).write_bytes(content)
    if what == "logo":
        data.pop("logo", None)
        if saved:
            data["logo"] = saved
    else:
        thumbnail = data.setdefault("thumbnail", {})
        thumbnail.pop("file", None)
        if saved:
            thumbnail["file"] = saved
        if not thumbnail:
            del data["thumbnail"]
    file.write_text(yaml.safe_dump(data, sort_keys=False, allow_unicode=True, width=1000), encoding="utf-8", newline="\n")
    return jsonify({"ok": True, "file": saved})


STUDIO = "studio"  # the "project" of jobs that are about the whole studio rather than one video


@app.get("/api/flow")
def flow_state():
    """Whether Google Flow can generate right now: connected, and its browser tab visible. Takes a second or two."""
    return jsonify(library.flow_status())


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
    return jsonify(library.backups(load_settings()))


@app.post("/api/backups/settings")
def backup_settings():
    """Choose where backups go (a folder, a connected drive, or a cloud app's folder) and whether to back up after every build."""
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

    actions = {"backup": lambda say: backup(say, False), "verify": lambda say: backup(say, True)}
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


@app.get("/api/projects/<name>/resolve")
def resolve_state(name):
    """DaVinci Resolve hand-off for one video: is Resolve here, which timelines exist, which edits have come back."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    return jsonify(resolve_module.status(folder))


@app.post("/api/projects/<name>/resolve")
def resolve_package(name):
    """Write the Resolve timeline folders from the last build. Quick: the clips are already made."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    if _busy(name):
        return jsonify({"ok": False, "problems": ["This video is being worked on. Wait until it has finished."]}), 409
    try:
        resolve_module.package(folder, say=lambda *_: None)
    except (Stop, ProjectError) as stop:
        return jsonify({"ok": False, "problems": [str(stop)]}), 409
    except (OSError, RuntimeError, KeyError, ValueError) as error:
        return jsonify({"ok": False, "problems": [f"The Resolve timeline could not be made: {str(error)[-300:]}"]}), 500
    return jsonify({"ok": True, "name": name})


@app.post("/api/projects/<name>/resolve/open")
def resolve_open(name):
    folder = _project_dir(name)
    aspect = str((request.get_json(silent=True) or {}).get("format", ""))
    if not re.fullmatch(r"\d+x\d+", aspect) or not (folder / "project.yaml").is_file():
        abort(404)
    try:
        started = resolve_module.open_folder(folder, aspect)
    except Stop as stop:
        return jsonify({"ok": False, "problems": [str(stop)]}), 409
    except OSError as error:
        return jsonify({"ok": False, "problems": [f"The folder could not be opened: {error}"]}), 500
    return jsonify({"ok": True, "name": "resolve" if started else "folder"})


@app.get("/download/<name>/resolve-<aspect>.zip")
def resolve_zip(name, aspect):
    """One format's Resolve folder as a single file, to carry to the computer that has Resolve."""
    folder = _project_dir(name) / "resolve" / aspect
    if not re.fullmatch(r"\d+x\d+", aspect) or not (folder / "package.json").is_file():
        abort(404)
    out = cache_dir() / "exports"
    out.mkdir(parents=True, exist_ok=True)
    archive = shutil.make_archive(str(out / f"{name}-resolve-{aspect}"), "zip", root_dir=folder)
    return send_from_directory(out, Path(archive).name, as_attachment=True,
                               download_name=f"{name}_resolve_{aspect}.zip", max_age=0)


def _trash_edited(name: str, path: Path) -> None:
    """Move an edited video (and its note) to trash/files/, as every deleted file is."""
    kept = _trash() / "files" / f"{name}--{datetime.now().strftime('%Y%m%d-%H%M%S')}"
    while (kept / path.name).exists():  # two of the same name in one second: keep both
        kept = kept.with_name(kept.name + "-2")
    kept.mkdir(parents=True, exist_ok=True)
    path.rename(kept / path.name)
    note = path.with_name(path.name + ".json")
    if note.is_file():
        note.rename(kept / note.name)


@app.post("/api/projects/<name>/edited")
def add_edited(name):
    """Take back a video the owner finished in DaVinci Resolve (or any editor)."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    upload = request.files.get("file")
    ext = Path(upload.filename or "").suffix.lower() if upload else ""
    if ext not in (".mp4", ".mov"):
        return jsonify({"ok": False, "problems": ["Please choose the video you exported from Resolve: an MP4 or MOV file."]}), 400
    data = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))
    if (folder / "releases" / f"v{data['version']:03d}.json").is_file():
        return jsonify({"ok": False, "problems": ["This version is published, and a published version is kept exactly as it is. "
                                                  "Raise the version number, then add the edited video."]}), 409
    cache_dir().mkdir(parents=True, exist_ok=True)
    handle, temp = tempfile.mkstemp(suffix=ext, dir=cache_dir())
    os.close(handle)
    try:
        upload.save(temp)
        probe = ff.probe(Path(temp))
        video = next((s for s in probe["streams"] if s["codec_type"] == "video"), None)
        if video:  # a second edit of the same shape replaces the first; the first goes to trash
            aspect = resolve_module.nearest_format(int(video["width"]), int(video["height"]), load_settings())
            for old in resolve_module.edited(folder):
                if old["format"] == aspect:
                    _trash_edited(name, resolve_module.edited_dir(folder) / old["name"])
        kept = resolve_module.take_back(folder, Path(temp), upload.filename or f"edited{ext}")
    except (Stop, ProjectError) as stop:
        return jsonify({"ok": False, "problems": [str(stop)]}), 400
    except RuntimeError:
        return jsonify({"ok": False, "problems": ["That file could not be read as a video. Export it from Resolve as MP4 or MOV and try again."]}), 400
    except OSError as error:
        return jsonify({"ok": False, "problems": [f"The file could not be kept: {error}"]}), 500
    finally:
        Path(temp).unlink(missing_ok=True)
    return jsonify({"ok": True, "name": kept["name"], "notes": kept["notes"]})


@app.post("/api/projects/<name>/edited/<filename>/delete")
def delete_edited(name, filename):
    folder = _project_dir(name)
    chosen = next((e for e in resolve_module.edited(folder) if e["name"] == filename), None)
    if not chosen:
        abort(404)
    data = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))
    if (folder / "releases" / f"v{data['version']:03d}.json").is_file():
        return jsonify({"ok": False, "problems": ["This version is published, and a published version is kept exactly as it is."]}), 409
    try:
        _trash_edited(name, resolve_module.edited_dir(folder) / filename)
    except OSError:
        return jsonify({"ok": False, "problems": ["The file is in use by another program (a player, perhaps). Close it and try again."]}), 409
    return jsonify({"ok": True, "name": name})


@app.get("/edited/<name>/<path:filename>")
def edited_file(name, filename):
    return send_from_directory(resolve_module.edited_dir(_project_dir(name)), filename, conditional=True)


@app.get("/api/social")
def social_accounts():
    """Which social accounts can be posted to, and what the others still need."""
    return jsonify({"ok": True, "platforms": social.status()})


@app.post("/api/social/<platform>/connect")
def social_connect(platform):
    """The address of the platform's own sign-in page, for the owner's browser to open."""
    try:
        return jsonify({"ok": True, "url": social.connect_url(platform, int(request.host.rsplit(":", 1)[-1]) if ":" in request.host else 8765)})
    except social.SocialError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400


@app.post("/api/social/<platform>/keys")
def social_keys(platform):
    """Save the keys the owner pasted for one platform into the keys file. They are never sent back."""
    try:
        social.set_keys(platform, (request.get_json(silent=True) or {}).get("values") or {})
    except social.SocialError as error:
        return jsonify({"ok": False, "problems": [str(error)]}), 400
    return jsonify({"ok": True, "platforms": social.status()})


@app.post("/api/social/<platform>/disconnect")
def social_disconnect(platform):
    social.disconnect(platform)
    return jsonify({"ok": True})


@app.get("/oauth/<platform>")
def social_return(platform):
    """Where the platform sends the owner back after they sign in."""
    import html
    refused = request.args.get("error_description") or request.args.get("error")
    try:
        if refused:
            raise social.SocialError(f"The sign-in was not completed: {refused}")
        account = social.finish(platform, request.args.get("code", ""), request.args.get("state", ""))
        heading, words = "Connected", f"Knobly Studio can now post to {account}. You can close this tab and go back to the studio."
    except social.SocialError as error:
        heading, words = "Not connected", str(error)
    return (f'<!doctype html><meta charset="utf-8"><title>{heading}</title><body style="font:16px system-ui;margin:15vh auto;max-width:32rem;'
            f'padding:0 1rem;color:#1c1917"><h1 style="font-size:1.4rem">{heading}</h1><p>{html.escape(words)}</p></body>')


@app.get("/api/projects/<name>/posts")
def social_posts(name):
    return jsonify({"ok": True, "posts": social.history(_project_dir(name))})


@app.post("/api/projects/<name>/post")
def social_post(name):
    """Post this video's finished files to the social accounts asked for. Each one is tried; a few minutes."""
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    body = request.get_json(silent=True) or {}
    wanted = [{"platform": str(item.get("platform")), "file": str(item.get("file"))} for item in body.get("posts") or [] if isinstance(item, dict)]
    title, text, privacy = str(body.get("title", "")).strip(), str(body.get("text", "")).strip(), str(body.get("privacy", "private"))
    if not wanted or not title:
        return jsonify({"ok": False, "problems": ["Choose at least one account and give the post a title."]}), 400

    def work(say) -> None:
        try:
            social.post(folder, wanted, title, text, privacy, say)
        except social.SocialError as error:
            raise Stop(str(error), 1) from None
    return _start("social", name, work)


@app.get("/api/projects/<name>/review")
def review_link(name):
    """Whether the phone review link is on, and this video's address on it."""
    _project_dir(name)
    return jsonify({"ok": True, **review_module.state(name)})


@app.post("/api/projects/<name>/review")
def review_switch(name):
    """Switch the phone review link on or off (for every video at once: it is one small watch-only site)."""
    _project_dir(name)
    try:
        review_module.switch(bool((request.get_json(silent=True) or {}).get("on")), lambda: PROJECTS)
    except OSError as error:
        return jsonify({"ok": False, "problems": [f"The phone link could not be started: {error}"]}), 400
    return jsonify({"ok": True, **review_module.state(name)})


@app.get("/api/job")
def job():
    return jsonify(JOB)


def _end_helpers() -> None:
    """End the programs the running job started (ffmpeg, Claude Code, the Flow tool), with their own helpers."""
    found = subprocess.run(["powershell", "-NoProfile", "-Command",
                            f"(Get-CimInstance Win32_Process -Filter 'ParentProcessId={os.getpid()}').ProcessId"],
                           capture_output=True, text=True, timeout=60)
    for pid in found.stdout.split():
        if pid.isdigit():
            subprocess.run(["taskkill", "/PID", pid, "/T", "/F"], capture_output=True, timeout=60)


@app.post("/api/job/stop")
def stop_job():
    """Stop the running job. Publishing and backups are never cut short: half a release is worse than a wait."""
    if not JOB["running"]:
        return jsonify({"ok": True})
    if JOB["action"] not in STOPPABLE:
        return jsonify({"ok": False, "problems": ["This cannot be stopped part-way. It will finish shortly."]}), 409
    JOB["stopping"] = True
    _end_helpers()
    return jsonify({"ok": True})


SAMPLES = ROOT / "demos"
# What each sample video shows, in the words of the Samples page. A video in the folder that is not named here is
# still listed, under its file name.
SAMPLE_NOTES = {
    "1-one-click": ("One click", "A dot becomes a button, a cursor presses it, and its colour floods the screen.", "Product screens"),
    "2-how-far-is-the-moon": ("How far is the Moon?", "The textbook drawing pulls back to true scale and thirty Earths are stamped across the gap.", "Explainers"),
    "3-time-did-the-rest": ("Time did the rest", "A monthly figure turns into a chart that draws itself over twenty years.", "Line charts"),
    "4-world-map-routes": ("From Bengaluru", "A dotted world map spreads out and arcs fly to six cities, each with its real distance.", "World maps"),
    "5-city-delivery-map": ("Dinner is on its way", "Streets draw outwards and a dot rides the route while the minutes count down.", "Street maps"),
    "6-bar-chart-race": ("Who has the most people?", "Five bars run from 1960 to 2023 and one climbs past another.", "Bar charts"),
    "7-donut-chart": ("Where does a salary go?", "Five parts are drawn round a ring, then one is singled out and totalled.", "Donut charts"),
    "8-year-dot-grid": ("Twenty minutes a day", "One dot becomes a year of dots, fills day by day and regroups into three work weeks.", "Counts and grids"),
}


def _sample(file: str) -> Path:
    video = SAMPLES / file
    if video.parent != SAMPLES or video.suffix.lower() != ".mp4" or video.name.startswith(("_", ".")) or not video.is_file():
        abort(404)
    return video


@app.get("/api/samples")
def samples():
    """The sample videos that show what the studio's animated scenes can look like (the files in demos/)."""
    found = []
    for video in sorted(SAMPLES.glob("*.mp4")) if SAMPLES.is_dir() else []:
        if video.name.startswith(("_", ".")):
            continue
        title, shows, kind = SAMPLE_NOTES.get(video.stem, (video.stem.replace("-", " ").strip().capitalize(), "", ""))
        try:
            seconds = round(float(ff.probe(video)["format"]["duration"]), 1)
        except Exception:  # a file that cannot be read as a video is still listed, without its length
            seconds = None
        found.append({"file": video.name, "title": title, "shows": shows, "kind": kind, "seconds": seconds,
                      "bytes": video.stat().st_size, "url": f"/samples/{video.name}", "still": f"/samples/{video.name}.jpg"})
    return jsonify({"samples": found})


@app.get("/samples/<file>.jpg")
def sample_still(file):
    """A still picture of a sample, from late in it, when the picture is complete."""
    video = _sample(file)
    stills = SAMPLES / ".stills"
    picture = stills / (video.name + ".jpg")
    if not picture.is_file() or picture.stat().st_mtime < video.stat().st_mtime:
        stills.mkdir(exist_ok=True)
        ff.ffmpeg(["-ss", 8, "-i", video, "-frames:v", 1, "-vf", "scale=-2:540", "-q:v", 3, picture])
    return send_from_directory(stills, picture.name, max_age=0)


@app.get("/samples/<file>")
def sample(file):
    return send_from_directory(SAMPLES, _sample(file).name, conditional=True)


@app.get("/media/<name>/<path:filename>")
def media(name, filename):
    return send_from_directory(_project_dir(name) / "renders", filename, conditional=True)


@app.get("/media-still/<name>/<path:filename>.jpg")
def media_still(name, filename):
    """A still picture of a finished video, for lists: it always shows, where a video player may stay black."""
    renders = _project_dir(name) / "renders"
    video = renders / filename
    if video.parent != renders or not video.is_file() or video.suffix.lower() not in media_module.VIDEO_TYPES:
        abort(404)
    stills = renders / ".stills"
    picture = stills / (video.name + ".jpg")
    if not picture.is_file() or picture.stat().st_mtime < video.stat().st_mtime:
        stills.mkdir(exist_ok=True)
        ff.ffmpeg(["-ss", 1, "-i", video, "-frames:v", 1, "-vf", "scale=-2:360", "-q:v", 4, picture])
    return send_from_directory(stills, picture.name, max_age=0)


@app.get("/asset/<name>/<path:filename>")
def asset(name, filename):
    return send_from_directory(_project_dir(name) / "assets", filename, max_age=0)


@app.get("/thumb/<name>.jpg")
def thumb(name):
    """The picture on a video's card, built or not: its own thumbnail image, else the sample thumbnail its owner
    chose, else a cover drawn from its title on a light, contrasting colour pair (`graphics.cover`)."""
    folder = _project_dir(name)
    try:
        data = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))
    except (OSError, yaml.YAMLError):
        abort(404)
    chosen = data.get("thumbnail") or {}
    own = folder / str(chosen["file"]) if chosen.get("file") else None
    if own and own.is_file():
        return send_from_directory(own.parent, own.name, max_age=0)
    for drawn in (_read_json(folder / "manifest.json") or {}).get("thumbnails", []):
        if chosen.get("choice") and str(drawn.get("number")) == str(chosen["choice"]) and (folder / drawn["file"]).is_file():
            return send_from_directory((folder / drawn["file"]).parent, Path(drawn["file"]).name, max_age=0)
    settings = load_settings()
    formats = [str(f) for f in data.get("formats") or []]
    wide, high = (int(n) for n in ("16x9" if "16x9" in formats or not formats else formats[0]).split("x"))
    long_side = settings["thumbnails"]["cover_long_side"]
    size = (long_side, round(long_side * high / wide / 2) * 2) if wide >= high else (round(long_side * wide / high / 2) * 2, long_side)
    with COVER_LOCK:  # one browser at a time: a page of cards asks for all its covers at once
        picture = graphics.cover(folder / "renders", data.get("title", name), size, settings)
    return send_from_directory(picture.parent, picture.name, max_age=0)


COVER_LOCK = threading.Lock()


def serve(port: int = 8765, open_browser: bool = True) -> None:
    if open_browser:
        threading.Timer(1.0, lambda: os.startfile(f"http://127.0.0.1:{port}")).start()
    if sharing.on():  # sharing was left on: the old link died with the last window, so ask for a new one
        sharing.start_tunnel(port)
    app.run(host="127.0.0.1", port=port, threaded=True)
