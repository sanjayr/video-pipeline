"""Thin wrappers around ffmpeg and ffprobe."""
import json
import subprocess
from pathlib import Path


def ffmpeg(args: list) -> None:
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *[str(a) for a in args]]
    result = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if result.returncode != 0:
        raise RuntimeError("ffmpeg failed:\n" + result.stderr[-2000:])


def probe(path: Path) -> dict:
    cmd = ["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(path)]
    result = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if result.returncode != 0:
        raise RuntimeError(f"ffprobe failed on {path}:\n{result.stderr[-1000:]}")
    return json.loads(result.stdout)


def filter_path(path: Path) -> str:
    """Quote a Windows path for use inside an ffmpeg filter argument."""
    return "'" + str(path).replace("\\", "/").replace(":", "\\:") + "'"
