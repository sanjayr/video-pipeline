"""Repository paths and config/settings.yaml."""
import os
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent


def load_settings() -> dict:
    return yaml.safe_load((ROOT / "config" / "settings.yaml").read_text(encoding="utf-8"))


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
