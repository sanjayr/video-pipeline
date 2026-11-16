"""When each word of the narration is really spoken, so captions follow the voice instead of an estimate.

The voice line is listened to by faster-whisper on this computer (free, no key). What it hears is matched to the
words of the script: the script's spelling is what is shown, the recording's timing is when it is shown. A line that
cannot be heard well enough (too few words recognised) keeps the estimate, and a missing listener never fails a build.
"""
import difflib
import json
import os
import re
import subprocess
from pathlib import Path

RECIPE = 2
HEARD_ENOUGH = 0.5  # at least half the script's words must be recognised for the timing to be trusted


def _plain(word: str) -> str:
    return re.sub(r"[\W_]+", "", word.lower())


def fit(text: str, heard: list, seconds: float) -> list | None:
    """heard: [[word, start, end]] from the recording. Returns [[start, end]] for each word of `text`, in order and
    without gaps (a word stays lit until the next begins), or None when too little was recognised."""
    words = text.split()
    spoken = [(_plain(w), float(s), float(e)) for w, s, e in heard if _plain(w)]
    if not words or not spoken:
        return None
    script = [_plain(w) for w in words]
    blocks = difflib.SequenceMatcher(a=script, b=[w for w, _, _ in spoken], autojunk=False).get_matching_blocks()
    starts = {}
    for block in blocks:
        for i in range(block.size):
            if script[block.a + i]:
                starts[block.a + i] = spoken[block.b + i][1]
    if len(starts) < HEARD_ENOUGH * len(words):
        return None
    # Words that were not recognised share the time between their recognised neighbours, by length.
    end_of_speech = min(seconds, max(e for _, _, e in spoken))
    anchors = sorted(starts)
    times = [0.0] * len(words)
    edges = [(-1, 0.0), *((i, starts[i]) for i in anchors), (len(words), end_of_speech)]
    for (left, left_time), (right, right_time) in zip(edges, edges[1:]):
        if 0 <= left:
            times[left] = left_time
        gap = list(range(left + 1, right))
        if not gap:
            continue
        # The first words of a line start where speech starts; the rest follow the recognised word before them.
        begin = left_time if left < 0 else left_time + (right_time - left_time) * (len(words[left]) + 1) / (
            sum(len(words[i]) + 1 for i in gap) + len(words[left]) + 1)
        weights = [len(words[i]) + 1 for i in gap]
        at = begin
        for i, weight in zip(gap, weights):
            times[i] = at
            at += (right_time - begin) * weight / sum(weights)
    if anchors and anchors[0] > 0:  # nothing before the first recognised word may start after it
        times[:anchors[0]] = [min(t, starts[anchors[0]]) for t in times[:anchors[0]]]
    result, previous = [], 0.0
    for i, start in enumerate(times):
        start = max(min(start, seconds), previous)
        previous = start
        result.append([round(start, 3), 0.0])
    for i, pair in enumerate(result):
        pair[1] = result[i + 1][0] if i + 1 < len(result) else round(max(end_of_speech, pair[0] + 0.05), 3)
    return result


def listen(jobs: list, config: dict) -> dict:
    """jobs: [{"key", "wav", "language", "text"}]. Returns {key: heard words}; raises RuntimeError with the reason
    when the listener cannot run."""
    python = Path(config["python"])
    if not python.is_file():
        raise RuntimeError(f"no Python at {python}")
    script = Path(__file__).parent / "providers" / "whisper_words.py"
    env = {**os.environ, "HF_HOME": str(config["hf_home"]), "HF_HUB_DISABLE_SYMLINKS_WARNING": "1", "PYTHONIOENCODING": "utf-8"}
    payload = json.dumps([{**job, "wav": str(job["wav"])} for job in jobs], ensure_ascii=False).encode("utf-8")
    try:
        done = subprocess.run([str(python), str(script), config["model"]], input=payload, capture_output=True, env=env,
                              timeout=config.get("minutes", 20) * 60)
    except (OSError, subprocess.TimeoutExpired) as error:
        raise RuntimeError(str(error)) from None
    if done.returncode != 0:
        raise RuntimeError(done.stderr.decode("utf-8", "replace").strip()[-300:] or "the listener stopped")
    return json.loads(done.stdout.decode("utf-8"))
