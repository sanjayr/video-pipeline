"""Caption cues from the script and the measured voice timing, written as SRT and WebVTT.

One master cue list per language; both file formats are generated from it.
"""


def _wrap(words: list, max_chars: int, max_lines: int) -> tuple:
    """Fill up to max_lines lines; return (lines, words left over for the next cue)."""
    lines, rest = [], list(words)
    while rest and len(lines) < max_lines:
        line = rest.pop(0)
        while rest and len(line) + 1 + len(rest[0]) <= max_chars:
            line += " " + rest.pop(0)
        lines.append(line)
    return lines, rest


def build_cues(scenes: list, config: dict) -> list:
    """scenes: [{"start", "voice_seconds", "narration", "words" (optional)}]. A long line becomes several cues.
    With "words" ([[start, end]] for each word of the narration, measured from the recording) every cue begins
    when its first word is spoken and carries its words' times; without, the cues share the spoken time in
    proportion to their length."""
    cues = []
    for scene in scenes:
        chunks, words = [], scene["narration"].split()
        heard = scene.get("words") if len(scene.get("words") or []) == len(words) else None
        while words:
            lines, words = _wrap(words, config["max_chars_per_line"], config["max_lines"])
            chunks.append(lines)
        if heard:
            first, voice_end = 0, scene["start"] + scene["voice_seconds"]
            for lines in chunks:
                count = sum(len(line.split()) for line in lines)
                last = first + count
                end = scene["start"] + heard[last][0] if last < len(heard) else voice_end
                start = min(scene["start"] + heard[first][0], end - 0.05)
                spoken = [[round(max(scene["start"] + s, start), 3), round(min(scene["start"] + e, end), 3)] for s, e in heard[first:last]]
                spoken[0][0], spoken[-1][1] = round(start, 3), round(end, 3)
                cues.append({"start": round(start, 3), "end": round(end, 3), "lines": lines, "words": spoken})
                first = last
            continue
        weights = [sum(len(line) for line in lines) for lines in chunks]
        at = scene["start"]
        for lines, weight in zip(chunks, weights):
            length = scene["voice_seconds"] * weight / sum(weights)
            cues.append({"start": round(at, 3), "end": round(at + length, 3), "lines": lines})
            at += length
    return cues


def _stamp(seconds: float, separator: str) -> str:
    ms = round(seconds * 1000)
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d}{separator}{ms % 1000:03d}"


def to_srt(cues: list) -> str:
    return "\n".join(
        f"{i}\n{_stamp(c['start'], ',')} --> {_stamp(c['end'], ',')}\n" + "\n".join(c["lines"]) + "\n"
        for i, c in enumerate(cues, 1))


def to_vtt(cues: list) -> str:
    return "WEBVTT\n\n" + "\n".join(
        f"{_stamp(c['start'], '.')} --> {_stamp(c['end'], '.')}\n" + "\n".join(c["lines"]) + "\n"
        for c in cues)


def check(cues: list, total: float, config: dict) -> list:
    failures, previous_end = [], 0.0
    for i, cue in enumerate(cues, 1):
        if cue["start"] < previous_end - 0.001 or cue["end"] <= cue["start"]:
            failures.append(f"cue {i} overlaps or has no length")
        if cue["end"] > total + 0.001:
            failures.append(f"cue {i} ends after the video")
        if len(cue["lines"]) > config["max_lines"]:
            failures.append(f"cue {i} has {len(cue['lines'])} lines")
        for line in cue["lines"]:
            if len(line) > config["max_chars_per_line"]:
                failures.append(f"cue {i} line is {len(line)} characters: {line}")
        previous_end = cue["end"]
    return failures


def states(cues: list, style: str) -> list:
    """What is on screen when: [(start, end, (text, highlighted word index or None))].

    "plain" shows each cue whole. "highlight" lights one word at a time: for as long as it is really spoken when
    the cue carries measured word times, otherwise for a share of the cue's time in proportion to its length.
    """
    result = []
    for cue in cues:
        text = " ".join(cue["lines"])
        if style != "highlight":
            result.append((cue["start"], cue["end"], (text, None)))
            continue
        words = text.split()
        if len(cue.get("words") or []) == len(words):
            result += [(start, end, (text, i)) for i, (start, end) in enumerate(cue["words"]) if end - start > 0.001]
            continue
        weights = [len(word) + 1 for word in words]
        at = cue["start"]
        for i, weight in enumerate(weights):
            length = (cue["end"] - cue["start"]) * weight / sum(weights)
            result.append((round(at, 3), round(at + length, 3), (text, i)))
            at += length
    return result
