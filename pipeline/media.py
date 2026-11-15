"""The FFmpeg jobs: narration mix, loudness, assembly and the WhatsApp encode."""
import json
import shutil
from pathlib import Path

from . import ff

BT709 = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]


def measure_loudness(path: Path) -> dict:
    """Integrated loudness and true peak, as measured by FFmpeg's loudnorm filter."""
    log = ff.ffmpeg_log(["-i", path, "-vn", "-af", "loudnorm=print_format=json", "-f", "null", "-"])
    return json.loads(log[log.rindex("{"):log.rindex("}") + 1])


def build_mix(out: Path, scenes: list, loudness: dict, tail: float = 0) -> None:
    """Place each voice line on the timeline, then normalise the whole mix in two passes."""
    raw = out.with_name(out.stem + ".raw.wav")
    inputs, parts = [], []
    for i, scene in enumerate(scenes):
        d = scene["duration"]
        inputs += ["-i", scene["voice"]]
        parts.append(f"[{i}:a]aresample=48000,aformat=channel_layouts=stereo,"
                     f"apad=whole_dur={d},atrim=duration={d},asetpts=PTS-STARTPTS[a{i}]")
    parts.append("".join(f"[a{i}]" for i in range(len(scenes))) + f"concat=n={len(scenes)}:v=0:a=1"
                 + (f",apad=pad_dur={tail}[a]" if tail else "[a]"))  # silence under the end card
    try:
        ff.ffmpeg([*inputs, "-filter_complex", ";".join(parts), "-map", "[a]", "-c:a", "pcm_s24le", raw])
        m = measure_loudness(raw)
        if m["input_i"] == "-inf":  # silence cannot be normalised
            shutil.copyfile(raw, out)
            return
        target = f"I={loudness['target_lufs']}:TP={loudness['true_peak_db']}:LRA={loudness['range_lu']}"
        ff.ffmpeg([
            "-i", raw, "-af",
            f"loudnorm={target}:measured_I={m['input_i']}:measured_TP={m['input_tp']}"
            f":measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}"
            f":offset={m['target_offset']}:linear=true",
            "-ar", 48000, "-c:a", "pcm_s24le", out,
        ])
    finally:
        raw.unlink(missing_ok=True)


def assemble(out: Path, scenes: list, mix: Path, width: int, height: int, fps: int, encode: dict,
             graphics: dict | None = None) -> None:
    """graphics (all optional): {"logo": {"path", "margin"}, "captions": [{"path", "start", "end"}],
    "caption_bottom": pixels from the top where captions sit, "end": {"path", "seconds", "fade"}}"""
    graphics = graphics or {}
    inputs, parts = [], []
    for i, scene in enumerate(scenes):
        inputs += ["-i", scene["clip"]]
        parts.append(
            f"[{i}:v]trim=duration={scene['duration']},setpts=PTS-STARTPTS,"
            f"scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height},"
            f"fps={fps},setsar=1,format=yuv420p[v{i}]")
    n = len(scenes)
    parts.append("".join(f"[v{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0[m0]")
    inputs += ["-i", mix]
    index, step = n + 1, 0

    def overlay(path, position: str) -> None:
        nonlocal index, step
        inputs.extend(["-i", path])
        parts.append(f"[m{step}][{index}:v]overlay={position}[m{step + 1}]")
        index, step = index + 1, step + 1

    if "logo" in graphics:
        margin = graphics["logo"]["margin"]
        overlay(graphics["logo"]["path"], f"x=W-w-{margin}:y={margin}")
    for cue in graphics.get("captions", []):
        overlay(cue["path"], f"x=(W-w)/2:y={graphics['caption_bottom']}-h"
                             f":enable='between(t,{cue['start']},{cue['end']})'")
    if "end" in graphics:
        end = graphics["end"]
        inputs += ["-loop", 1, "-framerate", fps, "-t", end["seconds"], "-i", end["path"]]
        parts.append(f"[{index}:v]scale={width}:{height},setsar=1,format=yuv420p,"
                     f"fade=t=in:st=0:d={end['fade']}[end]")
        parts.append(f"[m{step}][end]concat=n=2:v=1:a=0[v]")
    else:
        parts.append(f"[m{step}]null[v]")
    ff.ffmpeg([
        *inputs, "-filter_complex", ";".join(parts), "-map", "[v]", "-map", f"{n}:a",
        "-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p",
        "-crf", encode["crf"], "-preset", encode["preset"],
        "-g", fps // 2, "-bf", 2, "-flags", "+cgop", "-r", fps, *BT709,
        "-c:a", "aac", "-b:a", encode["audio_bitrate"], "-ar", 48000,
        "-movflags", "+faststart", out,
    ])


def whatsapp_plan(width: int, height: int, seconds: float, config: dict) -> dict:
    """Canvas and bitrates that keep the file under WhatsApp's size limit."""
    scale = config["short_side"] / min(width, height)
    budget_kbps = config["max_mb"] * 1024 * 1024 * 8 * config["fill"] / seconds / 1000
    return {
        "width": round(width * scale / 2) * 2, "height": round(height * scale / 2) * 2,
        "video_kbps": int(min(config["max_video_kbps"], budget_kbps - config["audio_kbps"])),
        "audio_kbps": config["audio_kbps"],
    }


def whatsapp(out: Path, source: Path, plan: dict, fps: int) -> None:
    """Two-pass H.264 Main profile without B-frames, which Android WhatsApp clients need."""
    log = out.with_name(out.stem + ".pass")
    v = plan["video_kbps"]
    common = [
        "-i", source, "-vf", f"scale={plan['width']}:{plan['height']}",
        "-c:v", "libx264", "-profile:v", "main", "-bf", 0, "-pix_fmt", "yuv420p",
        "-b:v", f"{v}k", "-maxrate", f"{int(v * 1.5)}k", "-bufsize", f"{v * 2}k",
        "-preset", "medium", "-g", fps * 2, "-r", fps, *BT709, "-passlogfile", log,
    ]
    try:
        ff.ffmpeg([*common, "-pass", 1, "-an", "-f", "null", "-"])
        ff.ffmpeg([*common, "-pass", 2, "-c:a", "aac", "-b:a", f"{plan['audio_kbps']}k", "-ar", 48000,
                   "-movflags", "+faststart", out])
    finally:
        for leftover in out.parent.glob(log.name + "*"):
            leftover.unlink(missing_ok=True)
