"""Hear when each word of a voice line is spoken, with faster-whisper. Run by pipeline/align.py with a Python that
has faster-whisper (the studio's own environment has not):

    python whisper_words.py MODEL < jobs.json > heard.json

jobs.json: [{"key", "wav", "language", "text"}]; heard.json: {key: [[word, start, end], ...]}.
The line's own words are given to the model as a hint, so names and numbers are heard as they are written.
"""
import json
import subprocess
import sys

import numpy as np
from faster_whisper import WhisperModel


def samples(path: str) -> np.ndarray:
    # Decoded by ffmpeg: this machine's bundled audio decoder does not match its faster-whisper.
    done = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                          capture_output=True, check=True)
    return np.frombuffer(done.stdout, dtype=np.float32)


jobs = json.loads(sys.stdin.buffer.read().decode("utf-8"))
model = WhisperModel(sys.argv[1], device="cpu", compute_type="int8")
heard = {}
for job in jobs:
    segments, _ = model.transcribe(samples(job["wav"]), language=job["language"], initial_prompt=job["text"][:800],
                                   word_timestamps=True, vad_filter=False, condition_on_previous_text=False, beam_size=5)
    heard[job["key"]] = [[word.word.strip(), round(word.start, 3), round(word.end, 3)]
                         for segment in segments for word in (segment.words or [])]
sys.stdout.buffer.write(json.dumps(heard, ensure_ascii=False).encode("utf-8"))
