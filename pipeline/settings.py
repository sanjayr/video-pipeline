"""Repository paths and config/settings.yaml."""
import json
import os
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent


def local_file() -> Path:
    """Choices made on the website for this computer only (backup folders, backing up after a build). Not in git."""
    return Path(os.environ.get("VIDPIPE_LOCAL") or ROOT / "config" / "studio.json")


def load_local() -> dict:
    path = local_file()
    try:
        return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}
    except (OSError, json.JSONDecodeError):
        return {}


def save_local(values: dict) -> None:
    path = local_file()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({**load_local(), **values}, indent=2, ensure_ascii=False), encoding="utf-8")


def load_settings() -> dict:
    settings = yaml.safe_load((ROOT / "config" / "settings.yaml").read_text(encoding="utf-8"))
    # Backup folders chosen on the website are added to the ones written in settings.yaml.
    listed = settings["backup"]["destinations"] or []
    settings["backup"]["destinations"] = listed + [d for d in load_local().get("backup_destinations", []) if d not in listed]
    return settings


def cache_dir() -> Path:
    return Path(os.environ.get("VIDPIPE_CACHE") or ROOT / "cache")


def load_keys(settings: dict) -> dict:
    """Read API keys from the key file. Only providers call this; values are never printed."""
    path = Path(os.environ.get("VIDPIPE_KEYS") or settings["keys_file"])
    keys = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            name, value = line.split("=", 1)
            keys[name.strip()] = value.strip().strip("'\"")
    return keys


def brands_dir() -> Path:
    return Path(os.environ.get("VIDPIPE_BRANDS") or ROOT / "brands")
