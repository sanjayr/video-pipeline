"""What the website's Media Library, Automations and Backups pages show: every file the studio has made or
been given, what each service has been used for, and where things stand with GitHub and the backups.
Everything here only reads; nothing is generated or changed."""
import json
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path

import yaml

from .cache import Cache
from .providers import flow
from .run import character_history, clip_history, image_history, voice_history
from .settings import ROOT, cache_dir, load_local, load_settings

IMAGE_TYPES = {".png", ".jpg", ".jpeg", ".webp"}
VIDEO_TYPES = {".mp4", ".mov", ".webm", ".mkv"}
AUDIO_TYPES = {".mp3", ".wav", ".m4a", ".flac", ".ogg"}


def _stamp(path: Path) -> str:
    return datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).isoformat(timespec="seconds")


def _kind(path: Path) -> str:
    ext = path.suffix.lower()
    return "image" if ext in IMAGE_TYPES else "video" if ext in VIDEO_TYPES else "audio" if ext in AUDIO_TYPES else "text"


def assets(projects: Path) -> list:
    """Every asset of every video, newest first. Each is a dict the page can list, show and download:
    id, type, kind (video, image, audio or text), project, title, name, url, bytes, created, and where known
    sha256, prompt/text, model, take, scene, format, version, language, in_use."""
    cache = Cache(cache_dir())
    found = []

    def cached(kind: str, ext: str, entry: dict) -> dict | None:
        """Size and checksum of a cached file from its own record; None when the file is gone."""
        path = cache.path(kind, entry["key"], ext)
        record = path.with_suffix(".json")
        if not path.is_file() or not record.is_file():
            return None
        sidecar = json.loads(record.read_text(encoding="utf-8"))
        return {"bytes": sidecar["bytes"], "sha256": sidecar["sha256"], "created": sidecar["created"], "cost": sidecar.get("cost")}

    for folder in sorted(projects.iterdir()):
        if not (folder / "project.yaml").is_file():
            continue
        try:
            data = yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))
            manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8")) if (folder / "manifest.json").is_file() else {}
        except Exception:  # an unreadable project should not empty the whole library
            continue
        name = folder.name
        base = {"project": name, "title": data["title"], "language": data["language"], "version": data["version"]}
        numbers = {scene["id"]: index + 1 for index, scene in enumerate(data["scenes"])}

        def add(asset_type: str, kind: str, file_name: str, url: str, **more) -> None:
            found.append({**base, "id": f"{name}:{asset_type}:{more.get('key') or file_name}", "type": asset_type, "kind": kind,
                          "name": file_name, "url": url, **{k: v for k, v in more.items() if v is not None}})

        for item in manifest.get("deliverables", []):
            path = folder / item["file"]
            if path.is_file():
                add("final", "video", path.name, f"/media/{name}/{path.name}", bytes=item["bytes"], sha256=item["sha256"],
                    created=_stamp(path), format=item["format"], variant=item["variant"] or None)
        for item in manifest.get("thumbnails", []):
            path = folder / item["file"]
            if path.is_file():
                add("thumbnail", "image", path.name, f"/media/{name}/{path.name}", bytes=item["bytes"], sha256=item["sha256"],
                    created=_stamp(path), prompt=item["headline"],
                    in_use=data.get("thumbnail", {}).get("choice") == item["number"])
        if (folder / "renders").is_dir():
            for path in sorted((folder / "renders").glob("*.srt")) + sorted((folder / "renders").glob("*.vtt")):
                add("captions", "text", path.name, f"/media/{name}/{path.name}", bytes=path.stat().st_size, created=_stamp(path))

        def with_last_build(kind: str, history: list, lines: list) -> list:
            """The history, plus what the last build used if it was built before histories were kept."""
            known = {entry["key"] for entry in history}
            extra = []
            for line in lines:
                record = cache.path(kind, line["key"], "json") if line.get("key") and line["key"] not in known else None
                if record and record.is_file():
                    extra.append({**json.loads(record.read_text(encoding="utf-8"))["request"], "key": line["key"],
                                  "seconds": line.get("seconds")})
            return history + extra

        current = {clip.get("key") for clip in manifest.get("clips", [])} | {line["key"] for line in manifest.get("voice", [])}
        stills = {scene["visual"].get("still") for scene in data["scenes"]}
        for asset_type, kind, ext, route, history, words in (
                ("clip", "video", "mp4", "clip", with_last_build("clip", clip_history(folder), manifest.get("clips", [])), "prompt"),
                ("voice", "audio", "wav", "voice", with_last_build("voice", voice_history(folder), manifest.get("voice", [])), "text"),
                ("image", "image", "jpg", "image", image_history(folder), "prompt"),
                ("character", "image", "jpg", "character", character_history(folder), "prompt")):
            for entry in history:
                facts = cached("character" if asset_type == "character" else asset_type, ext, entry)
                if not facts:
                    continue
                scene = entry.get("scene")
                label = entry.get("name") or (f"Scene {numbers[scene]}" if scene in numbers else "Removed scene")
                in_use = entry["key"] in current or (asset_type == "image" and f"assets/still-{entry['key'][:16]}.jpg" in stills)
                add(asset_type, kind, f"{label} · attempt {entry['take']}" if "take" in entry else label,
                    f"/{route}/{entry['key']}.{ext}", key=entry["key"], scene=scene, prompt=entry.get(words),
                    model=entry.get("model"), take=entry.get("take"), seconds=entry.get("seconds"),
                    provider=entry.get("provider"), in_use=in_use, **facts)

        if (folder / "assets").is_dir():
            for path in sorted(p for p in (folder / "assets").iterdir() if p.is_file()):
                add("own", _kind(path), path.name, f"/asset/{name}/{path.name}", bytes=path.stat().st_size, created=_stamp(path),
                    in_use=f"assets/{path.name}" in json.dumps(data))
    return sorted(found, key=lambda asset: asset["created"], reverse=True)


def usage() -> dict:
    """What has been made and spent so far, counted from the cache's own records:
    {kind: {"count", "bytes", "usd", "inr"}} for voice, image, clip, character, render."""
    totals = {}
    root = cache_dir()
    for kind in ("voice", "image", "character", "clip", "render", "thumb"):
        total = {"count": 0, "bytes": 0, "usd": 0.0, "inr": 0.0}
        for record in (root / kind).rglob("*.json") if (root / kind).is_dir() else []:
            try:
                sidecar = json.loads(record.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError):
                continue
            total["count"] += 1
            total["bytes"] += sidecar.get("bytes", 0)
            total["usd"] += (sidecar.get("cost") or {}).get("usd", 0)
            total["inr"] += (sidecar.get("cost") or {}).get("inr", 0)
        totals[kind] = {**total, "usd": round(total["usd"], 4), "inr": round(total["inr"], 4)}
    return totals


def job_history(limit: int = 40) -> list:
    """The most recent jobs the website ran, newest first."""
    log = cache_dir() / "jobs.jsonl"
    if not log.is_file():
        return []
    lines = [line for line in log.read_text(encoding="utf-8").splitlines() if line.strip()]
    return [json.loads(line) for line in reversed(lines[-limit:])]


def remember_job(entry: dict) -> None:
    cache_dir().mkdir(parents=True, exist_ok=True)
    with open(cache_dir() / "jobs.jsonl", "a", encoding="utf-8") as log:
        log.write(json.dumps(entry, ensure_ascii=False) + "\n")


def _git(*args: str) -> str:
    done = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
    return done.stdout.strip() if done.returncode == 0 else ""


def repository() -> dict:
    """Where the studio's files stand against GitHub."""
    changed = [line for line in _git("status", "--porcelain").splitlines() if line.strip()]
    videos = [line for line in changed if line[3:].strip('"').startswith(("projects/", "brands/", "CATALOGUE.md"))]
    return {"url": _git("remote", "get-url", "origin").removesuffix(".git"), "branch": _git("branch", "--show-current"),
            "last_commit": _git("log", "-1", "--format=%s"), "last_commit_at": _git("log", "-1", "--format=%cI"),
            "unpushed": len(_git("log", "--oneline", "@{upstream}..HEAD").splitlines()) if _git("rev-parse", "--abbrev-ref", "@{upstream}") else None,
            "changed": len(changed), "changed_videos": len(videos)}


def backups(settings: dict) -> dict:
    """Each backup destination: whether its drive is there, and the last lines of its own log."""
    result = []
    for text in settings["backup"]["destinations"]:
        destination = Path(text)
        connected = Path(destination.anchor).exists()
        log = destination / "BACKUP_LOG.txt"
        lines = log.read_text(encoding="utf-8").splitlines() if connected and log.is_file() else []
        result.append({"path": text, "connected": connected, "history": list(reversed(lines[-12:]))})
    from .backup import places
    return {"destinations": result, "places": places(), "auto": bool(load_local().get("auto_backup")),
            "from_settings": [d for d in settings["backup"]["destinations"] if d not in load_local().get("backup_destinations", [])]}


def tools() -> dict:
    """The programs on this computer the studio relies on, and whether each one is found."""
    return {"ffmpeg": bool(shutil.which("ffmpeg")), "claude": bool(shutil.which("claude")), "gh": bool(shutil.which("gh")),
            "flow": flow.installed(load_settings()["providers"]["flow"]), "node": bool(shutil.which("node"))}


def flow_status() -> dict:
    """How Google Flow stands, without opening anything: {"installed", "connected", "asleep", "visible", "plan", "text"}.
    "asleep" means the Flow tool is not running; it starts, and opens Flow's Chrome window, when something is made."""
    config = load_settings()["providers"]["flow"]
    answer = {"installed": flow.installed(config), "connected": False, "asleep": False, "visible": True, "plan": "", "text": ""}
    if not answer["installed"]:
        return {**answer, "text": "The Flow tool is not installed."}
    if not flow.running(config):
        return {**answer, "asleep": True, "text": "Google Flow opens by itself when an image or clip is made."}
    try:
        state = flow.call(config, "status", {"detailed": False}, seconds=60)["flow"]
    except RuntimeError as error:
        return {**answer, "text": str(error)}
    ready = bool(state.get("signedIn") and state.get("inProject"))
    return {**answer, "connected": ready, "text": "Signed in, with a Flow project open." if ready else state.get("hint") or flow.SIGN_IN}
