"""Speak one line with the Kokoro voice model. Run by pipeline/providers/kokoro.py with Kokoro's own Python
(the model's packages are not in the studio's environment):

    python kokoro_say.py MODEL VOICES VOICE LANG SPEED OUT.wav   < the words, as UTF-8 on standard input
"""
import sys

import soundfile as sf
from kokoro_onnx import Kokoro

model, voices, voice, lang, speed, out = sys.argv[1:7]
text = sys.stdin.buffer.read().decode("utf-8").strip()
audio, rate = Kokoro(model, voices).create(text, voice=voice, speed=float(speed), lang=lang)
sf.write(out, audio, rate)
