"""The studio's own music beds and sound effects, made from nothing but arithmetic: no samples, no downloads, no
licences to track. Run by pipeline/sound.py with a Python that has numpy (the studio's own environment has not):

    python synth.py music STYLE OUT.wav      one loop that repeats without a seam
    python synth.py sfx NAME OUT.wav         one short effect

The same name always gives the same sound, bit for bit, so the cache can keep it.
"""
import sys
import wave

import numpy as np

RATE = 48000
NOTE = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}


def hz(name: str) -> float:
    """"A3" -> 220.0"""
    return 440.0 * 2 ** ((NOTE[name[:-1]] + 12 * (int(name[-1]) - 4) - 9) / 12)


def tone(freq: float, seconds: float, shape: str = "sine") -> np.ndarray:
    t = np.arange(int(seconds * RATE)) / RATE
    if shape == "soft":  # a few gentle overtones: a warm pad or an electric piano
        return sum(np.sin(2 * np.pi * freq * k * t) / k ** 1.8 for k in (1, 2, 3, 4)) / 1.5
    if shape == "bright":  # more overtones: a plucked string
        return sum(np.sin(2 * np.pi * freq * k * t) / k for k in range(1, 9)) / 2.5
    return np.sin(2 * np.pi * freq * t)


def env(sound: np.ndarray, attack: float, release: float, decay: float = 0) -> np.ndarray:
    """Fade in over `attack` seconds and out over `release`; `decay` > 0 lets the whole note die away like a pluck."""
    n = len(sound)
    shape = np.ones(n)
    a, r = min(int(attack * RATE), n), min(int(release * RATE), n)
    if a:
        shape[:a] = np.linspace(0, 1, a)
    if r:
        shape[-r:] *= np.linspace(1, 0, r)
    if decay:
        shape *= np.exp(-np.arange(n) / (decay * RATE))
    return sound * shape


def lowpass(sound: np.ndarray, cutoff: float) -> np.ndarray:
    spectrum = np.fft.rfft(sound)
    freqs = np.fft.rfftfreq(len(sound), 1 / RATE)
    return np.fft.irfft(spectrum / (1 + (freqs / cutoff) ** 4), len(sound))


def highpass(sound: np.ndarray, cutoff: float) -> np.ndarray:
    return sound - lowpass(sound, cutoff)


class Track:
    """A loop of fixed length. Whatever runs past the end wraps round to the start, so the loop has no seam."""

    def __init__(self, seconds: float):
        self.n = int(seconds * RATE)
        self.left, self.right = np.zeros(self.n), np.zeros(self.n)

    def add(self, sound: np.ndarray, at: float, level: float = 1.0, pan: float = 0.0) -> None:
        start = int(at * RATE) % self.n
        index = (start + np.arange(len(sound))) % self.n
        np.add.at(self.left, index, sound * level * (1 - max(pan, 0)))
        np.add.at(self.right, index, sound * level * (1 + min(pan, 0)))

    def echo(self, delay: float, amount: float) -> None:
        shift = int(delay * RATE)
        self.left, self.right = self.left + amount * np.roll(self.right, shift), self.right + amount * np.roll(self.left, shift)

    def write(self, out: str, peak: float = 0.7) -> None:
        both = np.stack([self.left, self.right], axis=1)
        both = both / max(np.abs(both).max(), 1e-9) * peak
        save(out, both)


def save(out: str, both: np.ndarray) -> None:
    with wave.open(out, "wb") as file:
        file.setnchannels(2)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes((np.clip(both, -1, 1) * 32767).astype("<i2").tobytes())


def kick(level: float = 1.0) -> np.ndarray:
    t = np.arange(int(0.28 * RATE)) / RATE
    return level * np.sin(2 * np.pi * (48 * t + 38 * (1 - np.exp(-t * 28)) / 28 * 4)) * np.exp(-t * 14)


def hat(rng, seconds: float = 0.05) -> np.ndarray:
    return env(highpass(rng.standard_normal(int(seconds * RATE)), 7000), 0.001, seconds * 0.9, seconds / 3)


def clap(rng) -> np.ndarray:
    noise = highpass(lowpass(rng.standard_normal(int(0.18 * RATE)), 5000), 900)
    return env(noise, 0.002, 0.1, 0.05)


def chord(track: Track, names: list, at: float, seconds: float, level: float, shape: str = "soft", attack: float = 0.4) -> None:
    for i, name in enumerate(names):
        for detune, pan in ((0.997, -0.5), (1.003, 0.5)):  # two slightly different copies, left and right: width
            track.add(env(tone(hz(name) * detune, seconds + 0.6, shape), attack, 0.9), at, level / len(names), pan * (0.4 + 0.2 * i))


def pluck(track: Track, name: str, at: float, level: float, pan: float = 0.0, decay: float = 0.25, shape: str = "bright") -> None:
    track.add(env(lowpass(tone(hz(name), decay * 5, shape), 3500), 0.004, 0.05, decay), at, level, pan)


def bass(track: Track, name: str, at: float, seconds: float, level: float) -> None:
    track.add(env(lowpass(tone(hz(name), seconds, "soft"), 400), 0.01, 0.08, seconds / 1.5), at, level)


# Each style: tempo, a four-chord round (one bar each, played twice), and how it is dressed.
PROGRESSIONS = {
    "upbeat": (112, [("C3", ["C4", "E4", "G4", "B4"]), ("A2", ["A3", "C4", "E4", "G4"]),
                     ("F2", ["F3", "A3", "C4", "E4"]), ("G2", ["G3", "B3", "D4", "F4"])]),
    "calm": (72, [("D3", ["D4", "F#4", "A4"]), ("B2", ["B3", "D4", "F#4"]),
                  ("G2", ["G3", "B3", "D4"]), ("A2", ["A3", "C#4", "E4"])]),
    "corporate": (100, [("G2", ["G3", "B3", "D4"]), ("D3", ["D4", "F#4", "A4"]),
                        ("E3", ["E4", "G4", "B4"]), ("C3", ["C4", "E4", "G4"])]),
    "cinematic": (64, [("A2", ["A3", "C4", "E4"]), ("F2", ["F3", "A3", "C4"]),
                       ("C3", ["C4", "E4", "G4"]), ("G2", ["G3", "B3", "D4"])]),
}
STYLES = [*PROGRESSIONS, "indian"]


def western(style: str, out: str) -> None:
    rng = np.random.default_rng(len(style) * 7919)
    bpm, bars = PROGRESSIONS[style]
    beat = 60 / bpm
    bar = beat * 4
    track = Track(bar * len(bars) * 2)
    for index, (root, notes) in enumerate(bars * 2):
        start = index * bar
        second = index >= len(bars)  # the round's second time through carries a little more
        if style == "upbeat":
            chord(track, notes, start, bar, 0.30, attack=0.05)
            for eighth in range(8):
                pluck(track, notes[(eighth * 3 + index) % len(notes)][:-1] + "5", start + eighth * beat / 2, 0.16, pan=0.5 if eighth % 2 else -0.5)
            for step in (0, 1.5, 2, 3.5):
                bass(track, root, start + step * beat, beat * 0.9, 0.5)
            for b in range(4):
                track.add(kick(), start + b * beat, 0.55)
                track.add(hat(rng), start + (b + 0.5) * beat, 0.12, 0.3)
                if b % 2:
                    track.add(clap(rng), start + b * beat, 0.22)
        elif style == "calm":
            chord(track, notes, start, bar, 0.42, attack=1.2)
            for step, note in enumerate(notes + notes[1:2]):
                pluck(track, note[:-1] + "5", start + step * beat, 0.13, pan=(-0.4, 0.4)[step % 2], decay=0.6, shape="soft")
            bass(track, root, start, bar, 0.30)
        elif style == "corporate":
            chord(track, notes, start, bar, 0.30, attack=0.3)
            for eighth in range(8):  # the steady muted pulse of every product film
                pluck(track, notes[eighth % len(notes)], start + eighth * beat / 2, 0.15, pan=0.3 if eighth % 2 else -0.3, decay=0.12)
            bass(track, root, start, beat * 2, 0.42)
            bass(track, root, start + 2 * beat, beat * 2, 0.36)
            for b in range(4):
                track.add(kick(), start + b * beat, 0.34)
                if second:
                    track.add(hat(rng), start + (b + 0.5) * beat, 0.08, -0.3)
        else:  # cinematic: slow strings, a low pulse, a piano note that lingers
            chord(track, notes, start, bar, 0.46, attack=1.6)
            chord(track, [note[:-1] + str(int(note[-1]) + 1) for note in notes[:2]], start, bar, 0.12 if second else 0.06, shape="sine", attack=2.0)
            bass(track, root, start, bar, 0.42)
            track.add(lowpass(kick(), 120), start, 0.5)
            pluck(track, notes[2][:-1] + "5", start + beat * 2, 0.16, pan=0.2, decay=1.2, shape="soft")
    track.echo(beat * 0.75, 0.22)
    track.write(out)


def indian(out: str) -> None:
    """Raga Yaman over a tanpura drone, with a soft tabla-like pulse in an eight-beat cycle."""
    rng = np.random.default_rng(1947)
    beat = 60 / 84
    cycle = beat * 8
    track = Track(cycle * 4)
    for start in np.arange(0, cycle * 4, beat * 4):  # the drone: Pa, Sa, Sa, low Sa, over and over
        for step, name in enumerate(("G3", "C4", "C4", "C3")):
            string = env(lowpass(tone(hz(name), beat * 2.6, "bright"), 2600), 0.02, 0.6, 1.1)
            track.add(string, start + step * beat, 0.26, pan=(-0.3, 0.3, 0.1, -0.1)[step])
    yaman = ["C5", "D5", "E5", "F#5", "G5", "A5", "B5", "C6"]
    phrases = [[2, 3, 4, 6, 7, 6, 4, 3], [4, 3, 2, 1, 0, 1, 2, 4], [2, 4, 6, 7, 6, 4, 3, 2], [4, 3, 2, 1, 2, 1, 0, 0]]
    for bar, phrase in enumerate(phrases):
        for step, degree in enumerate(phrase):
            if step == 7 and bar % 2 == 0:
                continue  # leave a breath at the end of every other phrase
            pluck(track, yaman[degree], bar * cycle + step * beat, 0.24, pan=0.25, decay=0.5)
    for bar in range(4):
        for step, (kind, level) in enumerate((("low", 0.5), ("high", 0.22), ("high", 0.28), ("low", 0.34),
                                              ("high", 0.22), ("low", 0.4), ("high", 0.28), ("high", 0.22))):
            t = np.arange(int(0.3 * RATE)) / RATE
            hit = (np.sin(2 * np.pi * (70 * t + 30 * (1 - np.exp(-t * 20)) / 20 * 3)) * np.exp(-t * 11) if kind == "low"
                   else np.sin(2 * np.pi * 392 * t) * np.exp(-t * 30) + 0.3 * hat(rng, 0.3))
            track.add(hit, bar * cycle + step * beat, level, pan=-0.2 if kind == "low" else 0.15)
    track.echo(beat * 0.5, 0.2)
    track.write(out)


def effect(name: str, out: str) -> None:
    rng = np.random.default_rng(len(name) * 104729)
    if name == "whoosh":  # air rushing past: noise whose brightness rises and falls
        n = int(0.7 * RATE)
        noise = rng.standard_normal(n)
        sweep = np.concatenate([lowpass(noise[i:i + 2048], 500 + 5500 * np.sin(np.pi * i / n) ** 2) for i in range(0, n, 2048)])[:n]
        sound = sweep * np.sin(np.pi * np.arange(n) / n) ** 2
        left, right = sound * np.linspace(1, 0.3, n), sound * np.linspace(0.3, 1, n)
    elif name == "pop":
        t = np.arange(int(0.12 * RATE)) / RATE
        left = right = np.sin(2 * np.pi * (420 * t + 500 * (1 - np.exp(-t * 40)) / 40)) * np.exp(-t * 38)
    elif name == "click":
        left = right = env(highpass(rng.standard_normal(int(0.03 * RATE)), 2500), 0.0005, 0.02, 0.006)
    elif name == "ding":  # a small bell: a note and its octave-and-a-bit, dying away
        t = np.arange(int(1.4 * RATE)) / RATE
        left = right = (np.sin(2 * np.pi * 1568 * t) + 0.5 * np.sin(2 * np.pi * 3136 * t) + 0.25 * np.sin(2 * np.pi * 4699 * t)) * np.exp(-t * 4.5)
    elif name == "alert":  # two quick notes, the second lower: something needs attention
        t = np.arange(int(0.16 * RATE)) / RATE
        note = lambda f: np.sin(2 * np.pi * f * t) * np.exp(-t * 14) * np.minimum(t * 400, 1)
        left = right = np.concatenate([note(988), np.zeros(int(0.05 * RATE)), note(784), np.zeros(int(0.2 * RATE))])
    elif name == "rise":  # a note climbing into what comes next
        n = int(1.2 * RATE)
        t = np.arange(n) / RATE
        climb = np.sin(2 * np.pi * np.cumsum(200 + 900 * (t / 1.2) ** 2) / RATE)
        left = right = (climb * 0.6 + lowpass(rng.standard_normal(n), 3000) * 0.4) * (t / 1.2) ** 2 * np.minimum((1.2 - t) * 40, 1)
    elif name == "impact":  # a deep hit with a short tail
        t = np.arange(int(1.1 * RATE)) / RATE
        thud = np.sin(2 * np.pi * (40 * t + 60 * (1 - np.exp(-t * 18)) / 18 * 3)) * np.exp(-t * 5)
        left = right = thud + 0.35 * lowpass(rng.standard_normal(len(t)), 700) * np.exp(-t * 9)
    elif name == "chime":  # three rising notes: something went right
        parts = []
        for f in (784, 988, 1319):
            t = np.arange(int(0.5 * RATE)) / RATE
            parts.append((np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)) * np.exp(-t * 7))
        n = int(0.9 * RATE)
        left = np.zeros(n)
        for i, part in enumerate(parts):
            start = int(i * 0.11 * RATE)
            left[start:start + len(part)] += part[:n - start]
        right = left
    else:
        sys.exit(f"unknown effect: {name}")
    both = np.stack([left, right], axis=1)
    save(out, both / max(np.abs(both).max(), 1e-9) * 0.8)


EFFECTS = ["whoosh", "pop", "click", "ding", "alert", "rise", "impact", "chime"]

if __name__ == "__main__":
    kind, name, out = sys.argv[1:4]
    if kind == "music":
        if name not in STYLES:
            sys.exit(f"unknown music style: {name}")
        indian(out) if name == "indian" else western(name, out)
    else:
        effect(name, out)
