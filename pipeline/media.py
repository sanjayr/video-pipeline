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


AUDIO_TYPES = {".mp3", ".wav", ".m4a", ".flac", ".ogg"}


def build_mix(out: Path, scenes: list, loudness: dict, tail: float = 0, music: dict | None = None,
              head: float = 0, effects: list | None = None) -> None:
    """Place each voice line on the timeline, then normalise the whole mix in two passes.

    head / tail: seconds without voice before the first scene (opening thumbnail) and after the last (end card).
    music (optional): {"path", "volume_db", "duck"}: looped to the video's length, faded at
    both ends, and pushed down while someone is speaking.
    effects (optional): [{"path", "at", "volume_db"}]: short sounds placed at their moment, on top of everything."""
    effects = effects or []
    raw = out.with_name(out.stem + ".raw.wav")
    inputs, parts = [], []
    for i, scene in enumerate(scenes):
        d = scene["duration"]
        inputs += ["-i", scene["voice"]]
        parts.append(f"[{i}:a]aresample=48000,aformat=channel_layouts=stereo,"
                     f"apad=whole_dur={d},atrim=duration={d},asetpts=PTS-STARTPTS[a{i}]")
    parts.append("".join(f"[a{i}]" for i in range(len(scenes))) + f"concat=n={len(scenes)}:v=0:a=1"
                 + (f",adelay={round(head * 1000)}:all=1" if head else "")  # silence under the opening thumbnail
                 + (f",apad=pad_dur={tail}" if tail else "")  # silence under the end card
                 + ("[voice]" if music else "[a]" if not effects else "[dry]"))
    if music:
        total = head + sum(scene["duration"] for scene in scenes) + tail
        inputs += ["-stream_loop", -1, "-i", music["path"]]
        parts.append("[voice]asplit[say][key]")
        parts.append(f"[{len(scenes)}:a]aresample=48000,aformat=channel_layouts=stereo,volume={music['volume_db']}dB,"
                     f"atrim=duration={total},afade=t=in:d=0.5,afade=t=out:st={max(total - 1.5, 0)}:d=1.5[bed]")
        parts.append(f"[bed][key]sidechaincompress=threshold=0.02:ratio={music['duck']}:attack=30:release=500[under]")
        parts.append("[say][under]amix=inputs=2:duration=first:normalize=0" + ("[dry]" if effects else "[a]"))
    if effects:
        base = len(scenes) + (1 if music else 0)
        for i, effect in enumerate(effects):
            inputs += ["-i", effect["path"]]
            parts.append(f"[{base + i}:a]aresample=48000,aformat=channel_layouts=stereo,volume={effect['volume_db']}dB,"
                         f"adelay={round(effect['at'] * 1000)}:all=1[fx{i}]")
        parts.append("[dry]" + "".join(f"[fx{i}]" for i in range(len(effects)))
                     + f"amix=inputs={len(effects) + 1}:duration=first:normalize=0[a]")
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
    """graphics (all optional): {"logo": {"path", "margin"},
    "captions": {"segments": [(image path, seconds)], "y": pixels from the top},
    "end": {"path", "seconds", "fade"},
    "opening": {"path", "seconds"}: a still shown before the first scene; captions are already timed after it}"""
    graphics = graphics or {}
    inputs, parts = [], []
    dip = graphics.get("dip", 0)  # seconds of fade at each scene boundary; lengths stay exactly as they are
    for i, scene in enumerate(scenes):
        inputs += ["-i", scene["clip"]]
        fades = ""
        if dip and i > 0:
            fades += f",fade=t=in:st=0:d={dip}"
        if dip and i < len(scenes) - 1:
            fades += f",fade=t=out:st={max(scene['duration'] - dip, 0):.4f}:d={dip}"
        parts.append(
            f"[{i}:v]trim=duration={scene['duration']},setpts=PTS-STARTPTS,"
            f"scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height},"
            f"fps={fps},setsar=1,format=yuv420p{fades}[v{i}]")
    n = len(scenes)
    inputs += ["-i", mix]
    index, step = n + 1, 0
    opening = graphics.get("opening")
    if opening:
        inputs += ["-loop", 1, "-framerate", fps, "-t", opening["seconds"], "-i", opening["path"]]
        parts.append(f"[{index}:v]scale={width}:{height},setsar=1,format=yuv420p[open]")
        parts.append("[open]" + "".join(f"[v{i}]" for i in range(n)) + f"concat=n={n + 1}:v=1:a=0[m0]")
        index += 1
    else:
        parts.append("".join(f"[v{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0[m0]")

    def overlay(path, position: str) -> None:
        nonlocal index, step
        inputs.extend(["-i", path])
        parts.append(f"[m{step}][{index}:v]overlay={position}[m{step + 1}]")
        index, step = index + 1, step + 1

    if "logo" in graphics:
        margin = graphics["logo"]["margin"]
        # The opening thumbnail carries the logo itself, so the corner logo starts with the first scene.
        after = f":enable='gte(t,{opening['seconds']})'" if opening else ""
        overlay(graphics["logo"]["path"], f"x=W-w-{margin}:y={margin}{after}")
    playlist = out.with_name(out.stem + ".captions.txt")
    if "captions" in graphics:
        # One input for all captions: a timed list of same-sized images, so a long video
        # with hundreds of word states does not need hundreds of inputs.
        segments = graphics["captions"]["segments"]
        lines = [f"file '{Path(path).as_posix()}'\nduration {seconds:.4f}\n" for path, seconds in segments]
        lines.append(f"file '{Path(segments[-1][0]).as_posix()}'\n")  # the format needs the last file twice
        playlist.write_text("".join(lines), encoding="utf-8")
        inputs += ["-f", "concat", "-safe", 0, "-i", playlist]
        parts.append(f"[{index}:v]fps={fps},format=rgba[cap]")
        parts.append(f"[m{step}][cap]overlay=x=0:y={graphics['captions']['y']}:eof_action=pass[m{step + 1}]")
        index, step = index + 1, step + 1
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
    playlist.unlink(missing_ok=True)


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


def smaller_plan(width: int, height: int, spec: dict) -> dict:
    """Canvas of a smaller version: the shorter side becomes spec["short_side"], both sides even."""
    scale = spec["short_side"] / min(width, height)
    return {"width": round(width * scale / 2) * 2, "height": round(height * scale / 2) * 2,
            "crf": spec["crf"], "audio_kbps": spec["audio_kbps"]}


def smaller(out: Path, source: Path, plan: dict, fps: int, preset: str) -> None:
    """A smaller copy of a finished file: the same picture and sound with fewer pixels."""
    ff.ffmpeg([
        "-i", source, "-vf", f"scale={plan['width']}:{plan['height']}:flags=lanczos",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", plan["crf"], "-preset", preset,
        "-g", fps // 2, "-bf", 2, "-flags", "+cgop", "-r", fps, *BT709,
        "-c:a", "aac", "-b:a", f"{plan['audio_kbps']}k", "-ar", 48000,
        "-movflags", "+faststart", out,
    ])


IMAGE_TYPES = {".png", ".jpg", ".jpeg", ".webp"}
VIDEO_TYPES = {".mp4", ".mov", ".webm", ".mkv"}


def photo_move(note: str) -> str:
    """How a still photo moves, from a scene's camera-movement note: "in" (the default), "out", "left", "right",
    "up", "down" or "still"."""
    said = str(note or "").lower()
    for move, words in (("still", ("static", "locked", "no movement", "still", "fixed")), ("out", ("pull", "zoom out", "pull-out", "dolly out", "reveal")),
                        ("left", ("pan left", "left")), ("right", ("pan right", "pan", "track", "right")),
                        ("up", ("tilt up", "crane up", "rise", "up")), ("down", ("tilt down", "crane down", "down"))):
        if any(word in said for word in words):
            return move
    return "in"


def own_clip(out: Path, source: Path, seconds: float, fps: int, move: str = "in") -> None:
    """A scene clip from the user's own file. A photo moves slowly the way `move` says (a push-in unless the
    scene's camera note asks otherwise); a video that is shorter than the scene holds its last frame. Sound is dropped."""
    info = next(s for s in ff.probe(source)["streams"] if s["codec_type"] == "video")
    scale = min(1.0, 1920 / max(info["width"], info["height"]))
    width, height = (round(info[k] * scale / 2) * 2 for k in ("width", "height"))
    # Photos and phone footage are often full-range; convert to the standard video range.
    encode = ["-c:v", "libx264", "-crf", 18, "-pix_fmt", "yuv420p", "-color_range", "tv", "-an", "-t", seconds, out]
    if source.suffix.lower() in IMAGE_TYPES:
        frames = round(seconds * fps)
        centre_x, centre_y = "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"
        drift = f"on/{frames}"  # 0 at the first frame, 1 at the last
        zoom, x, y = {
            "in": (f"1+0.06*{drift}", centre_x, centre_y),
            "out": (f"1.06-0.06*{drift}", centre_x, centre_y),
            "still": ("1", centre_x, centre_y),
            # a pan or tilt looks at a slightly enlarged picture and slides across the spare edge
            "right": ("1.08", f"(iw-iw/zoom)*{drift}", centre_y),
            "left": ("1.08", f"(iw-iw/zoom)*(1-{drift})", centre_y),
            "down": ("1.08", centre_x, f"(ih-ih/zoom)*{drift}"),
            "up": ("1.08", centre_x, f"(ih-ih/zoom)*(1-{drift})"),
        }[move]
        ff.ffmpeg(["-i", source, "-vf",
                   f"scale={width * 3}:{height * 3},zoompan=z='{zoom}':d={frames}"
                   f":x='{x}':y='{y}':s={width}x{height}:fps={fps},scale=out_range=tv,format=yuv420p",
                   *encode])
    else:
        ff.ffmpeg(["-i", source, "-vf",
                   f"scale={width}:{height},fps={fps},tpad=stop_mode=clone:stop_duration={seconds},scale=out_range=tv,format=yuv420p",
                   *encode])
