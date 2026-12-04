"""The studio's own music and sound effects: which one a script's words ask for, and making it.

Both are synthesised on this computer by providers/synth.py (free, nothing downloaded, no licence to track), so a
video can have music and effects without the owner supplying any. The script's audio direction is free text; the
words in it choose from what the studio can make. An owner's own music file always wins over studio music.
"""
import re
import subprocess
from pathlib import Path

RECIPE = 1  # bump when providers/synth.py changes what a name sounds like

# Shown on the website in this order. The first style whose words appear in the script's direction is used.
MUSIC = {
    "corporate": ("Corporate and optimistic", "corporate optimistic business professional product tech technology confident motivational modern-corporate bright"),
    "upbeat": ("Upbeat and modern", "upbeat energetic energy modern pop dance fun lively happy playful fast electronic youthful punchy"),
    "calm": ("Calm and minimal", "calm minimal ambient soft gentle peaceful relaxed soothing warm reassuring light piano acoustic mellow"),
    "cinematic": ("Cinematic and emotional", "cinematic emotional epic dramatic orchestral strings inspiring inspirational documentary serious suspense tension moving"),
    "indian": ("Indian classical fusion", "indian classical fusion sitar tabla raga carnatic hindustani flute bansuri veena traditional folk devotional"),
}
# Beats a minute of each studio style (set in providers/synth.py): scenes can land their moves on the beat.
BPM = {"upbeat": 112, "calm": 72, "corporate": 100, "cinematic": 64, "indian": 84}


def bpm_of(music_file: str | None) -> int | None:
    """The tempo of a video's music when it is one of the studio's own styles; None for the owner's own file or none."""
    found = re.search(r"music-studio-([a-z]+)\.wav$", str(music_file or ""))
    return BPM.get(found.group(1)) if found else None


NO_MUSIC = re.compile(r"\b(no music|without music|no background music)\b", re.I)
NOTHING = re.compile(r"\W*(none|no|nil|silence|silent)\W*", re.I)

# Effect -> the words in a scene's sound or transition notes that ask for it.
EFFECTS = {
    "alert": "alert alarm warning notification notify buzz beep siren",
    "ding": "ding bell ping tick success-tone coin",
    "chime": "chime success confirm confirmation sparkle positive reward achievement tada",
    "click": "click tap typing keyboard button switch",
    "pop": "pop bubble appear pops",
    "rise": "riser rise rising swell build build-up crescendo",
    "impact": "impact hit boom thud slam bass-drop drop",
    "whoosh": "whoosh swoosh swish swipe sweep slide wipe transition",
}


def _words(text: str) -> set:
    return set(re.findall(r"[a-z][a-z-]+", str(text).lower()))


def pick_music(direction) -> str | None:
    """The studio style a script's audio direction asks for: a dict of its audio fields, or plain text. None when it
    asks for no music; "corporate" when it names nothing the studio knows. A video has music unless its direction
    says "no music" in words or gives "none" as the genre: "none" under ambient sounds is not a wish for silence."""
    text = " ".join(str(v) for v in direction.values()) if isinstance(direction, dict) else str(direction or "")
    if not text.strip():
        return None
    genre = str(direction.get("genre") or "") if isinstance(direction, dict) else text
    if NO_MUSIC.search(text) or NOTHING.fullmatch(genre):
        return None
    said = _words(text)
    score = {style: len(said & set(words.split())) for style, (_, words) in MUSIC.items()}
    best = max(score, key=score.get)
    return best if score[best] else "corporate"


def pick_effects(plan: dict | None) -> list:
    """What a scene's notes ask to hear: [(effect, "start", "mid" or "end")]. Its sound design plays as the scene
    begins; a second, different sound named there plays at the scene's moment (`moment`); a sound named in its
    transition plays as it gives way to the next. At most three a scene."""
    plan = plan or {}
    found = []
    for field, places in (("sound", ("start", "mid")), ("transition", ("end",))):
        text = str(plan.get(field, "")).lower()
        said = _words(text)
        asked = [effect for effect, words in EFFECTS.items() if said & set(words.split()) and effect not in [name for name, _ in found]]
        asked.sort(key=lambda effect: min(text.find(word) for word in EFFECTS[effect].split() if word in said))  # in the order written
        found += list(zip(asked, places))
    return found


def moment(narration: str) -> float:
    """The share of the way through a scene (0 to 1) at which its moment falls: where its last sentence begins, since
    the line a scene ends on is its point. A scene of one sentence has it half way."""
    text = str(narration or "").strip()
    starts = [found.end() for found in re.finditer(r"[.!?\u0964]+\s+", text)]
    share = starts[-1] / len(text) if starts and text else 0.5
    return round(min(0.8, max(0.3, share)), 3)


def when(where: str, narration: str, seconds: float) -> float:
    """Seconds into a scene of `seconds` at which an effect placed "start", "mid" or "end" is heard."""
    if where == "start":
        return 0.15
    return max(seconds - 0.3, 0) if where == "end" else round(seconds * moment(narration), 3)


def make(kind: str, name: str, out: Path, settings: dict) -> None:
    """Synthesise one music loop ("music") or effect ("sfx") into `out` (WAV)."""
    python = Path(settings["sound"]["python"])
    if not python.is_file():
        raise RuntimeError(f"The studio's music maker needs Python with numpy at {python}; it is not there.")
    done = subprocess.run([str(python), str(Path(__file__).parent / "providers" / "synth.py"), kind, name, str(out)],
                          capture_output=True, text=True, timeout=600)
    if done.returncode != 0 or not Path(out).is_file():
        raise RuntimeError((done.stderr or "").strip()[-300:] or "the sound could not be made")
