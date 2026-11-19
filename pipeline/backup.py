"""Copy the cache (every generated voice line, clip and render) and a bundle of the git
repository to each backup destination, verifying checksums.

The cache is content-addressed and never changes, so a backup only ever adds files.
Nothing is deleted at the destination.
"""
import json
import os
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path

from .cache import file_sha256
from .settings import ROOT, cache_dir


def _expected_sha256(source: Path) -> str:
    """The checksum recorded when the file was generated, else the source file's own."""
    sidecar = source.with_suffix(".json")
    if source.suffix != ".json" and sidecar.is_file():
        return json.loads(sidecar.read_text(encoding="utf-8"))["sha256"]
    return file_sha256(source)


def backup_to(destination: Path, verify_all: bool = False, say=print) -> dict:
    """Returns {"copied", "present", "problems"}; problems is a list of messages."""
    source_root = cache_dir()
    target_root = destination / "cache"
    result = {"copied": 0, "present": 0, "problems": []}
    sources = [p for p in sorted(source_root.rglob("*")) if p.is_file() and ".tmp." not in p.name]
    for source in sources:
        target = target_root / source.relative_to(source_root)
        if target.is_file() and target.stat().st_size == source.stat().st_size:
            result["present"] += 1
            if verify_all and file_sha256(target) != _expected_sha256(source):
                result["problems"].append(f"corrupt at destination: {target}")
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        partial = target.with_name(target.name + ".partial")
        shutil.copyfile(source, partial)
        if file_sha256(partial) != _expected_sha256(source):
            partial.unlink()
            result["problems"].append(f"copy did not verify: {source}")
            continue
        os.replace(partial, target)
        result["copied"] += 1

    bundle = destination / "repo" / f"{ROOT.name}.bundle"
    bundle.parent.mkdir(parents=True, exist_ok=True)
    for args in (["bundle", "create", str(bundle), "--all"], ["bundle", "verify", str(bundle)]):
        done = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)
        if done.returncode != 0:
            result["problems"].append(f"git {args[0]} {args[1]} failed: {done.stderr.strip()[-300:]}")
            break

    with open(destination / "BACKUP_LOG.txt", "a", encoding="utf-8") as log:
        log.write(f"{datetime.now(timezone.utc).isoformat(timespec='seconds')}  copied {result['copied']}  "
                  f"already present {result['present']}  problems {len(result['problems'])}"
                  f"{'  (full verify)' if verify_all else ''}\n")
    say(f"backup    {'ok  ' if not result['problems'] else 'FAIL'} {destination}: {result['copied']} copied, "
        f"{result['present']} already there, repository bundle {'written' if not result['problems'] else 'see problems'}")
    for problem in result["problems"]:
        say(f"            {problem}")
    return result


# Space a backup must leave free on the drive it writes to. Cloud folders (OneDrive, Google Drive, Dropbox)
# keep a copy on this computer's own drive until it is uploaded, and that drive also runs Windows.
KEEP_FREE = 5 * 1024 ** 3


def still_to_copy(destination: Path) -> int:
    """Bytes of generated media not yet at this destination."""
    source_root, target_root = cache_dir(), destination / "cache"
    total = 0
    for source in source_root.rglob("*"):
        if source.is_file() and ".tmp." not in source.name:
            target = target_root / source.relative_to(source_root)
            if not (target.is_file() and target.stat().st_size == source.stat().st_size):
                total += source.stat().st_size
    return total


def _gb(n: int) -> str:
    return f"{n / 1024 ** 3:.1f} GB"


def backup(destinations: list, verify_all: bool = False, say=print) -> bool:
    """Back up to every configured destination. Returns True only if all succeeded."""
    ok = True
    for destination in map(Path, destinations):
        if not Path(destination.anchor).exists():
            say(f"backup    SKIP {destination}: drive is not connected")
            ok = False
            continue
        need = still_to_copy(destination)
        free = shutil.disk_usage(destination.anchor).free
        if need and free - need < KEEP_FREE:
            say(f"backup    SKIP {destination}: needs {_gb(need)} but only {_gb(free)} is free on {destination.anchor}; "
                f"the backup must leave {_gb(KEEP_FREE)} free. Free some space or choose another place.")
            ok = False
            continue
        destination.mkdir(parents=True, exist_ok=True)
        ok = not backup_to(destination, verify_all, say)["problems"] and ok
    return ok


BACKUP_FOLDER = "Knobly Studio Backup"


def _google_drive() -> dict:
    """Google Drive for desktop shows Drive as a drive letter with a "My Drive" folder in it."""
    installed = any(Path(p).is_dir() for p in (r"C:\Program Files\Google\Drive File Stream",
                                               os.path.expandvars(r"%LOCALAPPDATA%\Google\DriveFS")))
    for letter in "GHIJKLMNOPQRSTUVWXYZ":
        mine = Path(f"{letter}:\\My Drive")
        try:
            if mine.is_dir():
                return {"installed": True, "folder": str(mine / BACKUP_FOLDER), "note": f"Signed in: Drive is at {letter}:"}
        except OSError:
            continue
    return {"installed": installed, "folder": None,
            "note": "Installed, but Drive is not showing: open Google Drive from the Start menu and sign in." if installed
            else "Install Google Drive for desktop (free, from Google) and sign in; it appears here by itself."}


def _onedrive() -> dict:
    for name in ("OneDriveConsumer", "OneDriveCommercial", "OneDrive"):
        path = os.environ.get(name)
        if path and Path(path).is_dir():
            return {"installed": True, "folder": str(Path(path) / BACKUP_FOLDER), "note": f"Signed in: {path}"}
    return {"installed": False, "folder": None, "note": "Sign in to OneDrive (built into Windows); it appears here by itself."}


def _dropbox() -> dict:
    for base in ("%APPDATA%", "%LOCALAPPDATA%"):
        info = Path(os.path.expandvars(base)) / "Dropbox" / "info.json"
        if info.is_file():
            try:
                data = json.loads(info.read_text(encoding="utf-8"))
                path = next((v["path"] for v in data.values() if isinstance(v, dict) and v.get("path")), None)
            except (ValueError, KeyError):
                path = None
            if path and Path(path).is_dir():
                return {"installed": True, "folder": str(Path(path) / BACKUP_FOLDER), "note": f"Signed in: {path}"}
    return {"installed": False, "folder": None, "note": "Install the Dropbox app and sign in; it appears here by itself."}


def places() -> list:
    """Cloud services whose desktop app keeps a folder on this computer. The studio copies into that folder
    and the app uploads it, so no password or key ever passes through the studio."""
    found = []
    for key, name, look in (("gdrive", "Google Drive", _google_drive), ("onedrive", "OneDrive", _onedrive), ("dropbox", "Dropbox", _dropbox)):
        place = {"id": key, "name": name, **look()}
        if place["folder"]:
            anchor = Path(place["folder"]).anchor
            place["free"] = shutil.disk_usage(anchor).free
            place["local_drive"] = anchor
        found.append(place)
    return found
