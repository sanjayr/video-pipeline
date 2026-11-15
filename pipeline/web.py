"""AI Video Studio: a local website over the pipeline. Runs on this computer only."""
import base64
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
from .project import ProjectError, load, problems_in
from .run import Stop, run
from .settings import ROOT, cache_dir, load_keys, load_settings

app = Flask(__name__, static_folder=None)
PROJECTS = ROOT / "projects"
NAME = re.compile(r"^[a-z0-9][a-z0-9-]{0,60}$")
LANGUAGES = {"en-IN": "English (India)", "hi-IN": "Hindi", "kn-IN": "Kannada", "ta-IN": "Tamil",
             "te-IN": "Telugu", "ml-IN": "Malayalam", "mr-IN": "Marathi", "bn-IN": "Bengali",
             "gu-IN": "Gujarati", "pa-IN": "Punjabi", "od-IN": "Odia"}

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


def _folder_bytes(folder: Path) -> int:
    return sum(f.stat().st_size for f in folder.rglob("*") if f.is_file()) if folder.is_dir() else 0


def _plain(problem: str) -> str:
    """Reword a schema message for someone filling in the form."""
    field, _, message = problem.partition(": ")
    scene = re.match(r"scenes/(\d+)/(\w+)", field)
    where = f"Scene {int(scene.group(1)) + 1} {'visual' if scene.group(2) == 'visual' else scene.group(2)}"         if scene else field.replace("_", " ").capitalize()
    if "does not match" in message and field in ("product", "cut"):
        return f"{where}: use lowercase letters and digits only, with no spaces"
    if "non-empty" in message or "is too short" in message:
        return f"{where}: please fill this in"
    return f"{where}: {message}"


@app.get("/")
def index():
    return send_from_directory(Path(__file__).parent / "static", "index.html")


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
        "options": {
            "languages": LANGUAGES, "formats": list(settings["aspects"]),
            "voice": {"dryrun": {"label": "Test tone (free)", "models": ["tone"]},
                      "sarvam": {"label": "Sarvam AI (Indian voices)",
                                 "models": list(settings["providers"]["sarvam"]["inr_per_10k_chars"])}},
            "picture": {"dryrun": {"label": "Test cards (free)", "models": ["card"]},
                        "fal": {"label": "fal.ai video", "models": list(settings["providers"]["fal"]["models"])}},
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
        for d in manifest.get("deliverables", []):
            path = folder / d["file"]
            files.append({"name": path.name, "format": d["format"], "variant": d["variant"], "bytes": d["bytes"],
                          "passed": d.get("qc", {}).get("passed"), "exists": path.is_file(),
                          "problems": {k: v for k, v in d.get("qc", {}).get("checks", {}).items() if v != "ok"}})
    captions = sorted(p.name for p in (folder / "renders").glob("*.srt")) + \
        sorted(p.name for p in (folder / "renders").glob("*.vtt")) if (folder / "renders").is_dir() else []
    return jsonify({"name": name, "project": data, "summary": _summary(folder), "files": files,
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
        name = f"{data['product']}-{data['cut']}-{data['language'].lower()}"
        if (PROJECTS / name).exists():
            return jsonify({"ok": False, "problems": [
                f"A video called {name} already exists. Open it from Projects, or change the product or cut name."]}), 400
    folder = _project_dir(name)
    if (folder / "releases" / f"v{data['version']:03d}.json").is_file():
        old = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))
        if old != data:
            return jsonify({"ok": False, "problems": [
                f"Version {data['version']} is already published. Raise the version number to change it."]}), 400
    upload = body.get("logo_data")
    if upload:
        kind, _, encoded = upload.partition(";base64,")
        ext = {"data:image/png": "png", "data:image/jpeg": "jpg", "data:image/webp": "webp"}.get(kind)
        if not ext:
            return jsonify({"ok": False, "problems": ["Logo: please choose a PNG, JPG or WebP image"]}), 400
        (folder / "assets").mkdir(parents=True, exist_ok=True)
        (folder / "assets" / f"logo.{ext}").write_bytes(base64.b64decode(encoded))
        data["logo"] = f"assets/logo.{ext}"
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "project.yaml").write_text(
        yaml.safe_dump(data, sort_keys=False, allow_unicode=True, width=1000), encoding="utf-8", newline="\n")
    return jsonify({"ok": True, "name": name})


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

    threading.Thread(target=target, daemon=True).start()
    return jsonify({"ok": True})


@app.post("/api/projects/<name>/<action>")
def act(name, action):
    folder = _project_dir(name)
    if not (folder / "project.yaml").is_file():
        abort(404)
    approve = bool((request.get_json(silent=True) or {}).get("approve"))
    actions = {
        "build": lambda say: run(folder, approve=approve, say=say),
        "publish": lambda say: _publish(folder, say),
        "verify": lambda say: release_module.verify_release(folder, say=say),
    }
    if action not in actions:
        abort(404)
    return _start(action, name, actions[action])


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
