"""Automatic checks. A file that fails is not released."""
import struct
from pathlib import Path

from . import ff, media


def _faststart(path: Path) -> bool:
    """True when the MP4 index (moov) comes before the media data (mdat)."""
    with open(path, "rb") as f:
        while True:
            header = f.read(8)
            if len(header) < 8:
                return False
            size, kind = struct.unpack(">I4s", header)
            if kind == b"moov":
                return True
            if kind == b"mdat":
                return False
            if size == 1:
                size = struct.unpack(">Q", f.read(8))[0] - 8
            if size < 8:
                return False
            f.seek(size - 8, 1)


def _stream(info: dict, kind: str) -> dict:
    return next((s for s in info["streams"] if s["codec_type"] == kind), {})


def check_clip(path: Path, seconds: float, tolerance: float) -> list:
    """Checks on one generated clip. Returns a list of failure messages."""
    info = ff.probe(path)
    failures = []
    if not _stream(info, "video"):
        failures.append("no video stream")
    duration = float(info["format"].get("duration", 0))
    if duration < seconds - tolerance:
        failures.append(f"clip is {duration:.2f}s, needed {seconds:.2f}s")
    return failures


def check_deliverable(path: Path, width: int, height: int, fps: int, seconds: float, tolerance: float,
                      loudness: dict, profile: str = "High", b_frames: bool = True,
                      max_bytes: int | None = None) -> dict:
    """Checks on one final file. Returns {check name: "ok" or the problem}."""
    info = ff.probe(path)
    video, audio = _stream(info, "video"), _stream(info, "audio")
    duration = float(info["format"].get("duration", 0))
    measured = media.measure_loudness(path)["input_i"]
    silent = measured == "-inf"

    def result(ok: bool, problem: str) -> str:
        return "ok" if ok else problem

    checks = {
        "video_codec": result(video.get("codec_name") == "h264", f"is {video.get('codec_name')}"),
        "profile": result(video.get("profile") == profile, f"is {video.get('profile')}, expected {profile}"),
        "pixel_format": result(video.get("pix_fmt") == "yuv420p", f"is {video.get('pix_fmt')}"),
        "resolution": result((video.get("width"), video.get("height")) == (width, height),
                             f"is {video.get('width')}x{video.get('height')}"),
        "constant_frame_rate": result(video.get("r_frame_rate") == video.get("avg_frame_rate") == f"{fps}/1",
                                      f"is {video.get('r_frame_rate')} / {video.get('avg_frame_rate')}"),
        "audio": result(audio.get("codec_name") == "aac" and audio.get("sample_rate") == "48000",
                        f"is {audio.get('codec_name')} {audio.get('sample_rate')}"),
        "duration": result(abs(duration - seconds) <= tolerance, f"is {duration:.2f}s, expected {seconds:.2f}s"),
        "faststart": result(_faststart(path), "index is not at the front of the file"),
        "loudness": result(silent or abs(float(measured) - loudness["target_lufs"]) <= loudness["tolerance_lu"],
                           f"is {measured} LUFS, target {loudness['target_lufs']}"),
    }
    if not b_frames:
        checks["no_b_frames"] = result(video.get("has_b_frames") == 0, "has B-frames")
    if max_bytes:
        size = path.stat().st_size
        checks["size"] = result(size < max_bytes, f"is {size / 1048576:.1f} MB, limit {max_bytes / 1048576:.0f} MB")
    return checks
