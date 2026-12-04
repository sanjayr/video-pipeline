"""Coded scenes: animated scenes written for one video by Claude Code, one scene at a time.

This is how the studio's best-looking videos are made. For a scene, Claude Code is started as an agent in a
small workspace (`designed/films/<video>/`). It reads the video's brief and the kit's rules (designed/KIT.md),
writes the scene as a React component (`sNN.tsx`), draws still pictures of it, looks at them, and fixes what
is wrong. The scene's code is kept in the project (`film/sNN.tsx`); the workspace is only a working copy.

The agent may read and write files in its workspace and run one command, the still-picture check. It cannot
install anything, reach the network or touch the rest of the computer.
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import threading
import time
from pathlib import Path

import yaml

from . import skills, sound
from .settings import ROOT, cache_dir, load_settings
from .writer import CHARS_PER_SECOND, PLAN, WriterError

DESIGNED = ROOT / "designed"
FILMS = DESIGNED / "films"
PICTURES = {".png", ".jpg", ".jpeg", ".webp", ".svg"}
CHECK = "node ../../check.mjs"
EXAMPLES = DESIGNED / "examples"  # finished scenes that set the standard; every animator gets a copy to read


def give_examples(work: Path) -> None:
    """Put the reference scenes in the workspace's examples/ folder, to be read, never built. Their import of the
    kit is rewritten to the one a scene in the workspace uses, so what the animator copies from them is right."""
    target = work / "examples"
    shutil.rmtree(target, ignore_errors=True)
    if not EXAMPLES.is_dir():
        return
    target.mkdir(parents=True)
    for example in sorted(EXAMPLES.glob("*.tsx")):
        (target / example.name).write_text(example.read_text(encoding="utf-8").replace('"../src/kit"', '"../../src/kit"'),
                                           encoding="utf-8", newline="\n")


# The looks a film can have (designed/src/lib.ts draws them): what each is, in the words the animator is given.
LOOKS = {
    "minimal": ("Minimal", "Quiet and exact. One sans face in few weights, a flat ground, hairlines, a great deal of empty space. "
                           "Think of the product page of a company that makes one thing very well."),
    "editorial": ("Editorial", "A printed feature. Serif headlines over small sans text, thin rules, generous margins, pictures given "
                               "room. Think of a magazine's cover story."),
    "data": ("Data", "A briefing. Figures in a mono face, a fine grid, charts that draw themselves to their real values, labels in "
                     "small capitals. Think of a financial terminal made beautiful."),
    "cinematic": ("Cinematic", "A title sequence. Large light type with space around it, over full-frame pictures on a deep ground, "
                               "with a slow camera. Think of the opening of a documentary."),
}
DEFAULT_LOOK = "minimal"


def look_of(project_dir: Path, data: dict) -> str:
    """The film's look. A video made before looks existed, whose scenes are already written in the old style, has
    none ("") until the owner chooses one; every other video without a choice gets the default."""
    if data.get("look") in LOOKS:
        return data["look"]
    old = any((s["visual"].get("design") or {}).get("code") for s in data.get("scenes", []))
    return "" if old else DEFAULT_LOOK


def voice_times(project_dir: Path, data: dict) -> dict:
    """{scene: [{"w", "s", "e"}]}: each scene's narration word by word with when it is spoken, for scenes whose
    recorded voice has been listened to (pipeline/align.py). Empty until the video has been built once."""
    from . import align
    from .cache import Cache, request_key
    project_dir = Path(project_dir)
    manifest = project_dir / "manifest.json"
    hearing = load_settings().get("align") or {}
    if not manifest.is_file() or not hearing.get("model"):
        return {}
    try:
        lines = json.loads(manifest.read_text(encoding="utf-8")).get("voice") or []
    except json.JSONDecodeError:
        return {}
    narration = {s["id"]: s["narration"] for s in data.get("scenes", [])}
    cache, found = Cache(cache_dir()), {}
    for line in lines:
        text = narration.get(line.get("scene"))
        if not text:
            continue
        request = {"recipe": align.RECIPE, "voice": line["key"], "model": hearing["model"],
                   "language": str(data.get("language", "en")).split("-")[0], "text": text}
        heard = cache.path("heard", request_key("heard", request), "words")
        if not heard.is_file():
            continue
        times = align.fit(text, json.loads(heard.read_text(encoding="utf-8")), float(line.get("seconds") or 0) or 1e9)
        if times:
            found[line["scene"]] = [{"w": word, "s": start, "e": end} for word, (start, end) in zip(text.split(), times)]
    return found


def beat_times(project_dir: Path, data: dict) -> dict:
    """{scene: [seconds]}: when the music's beats fall inside each scene, from the last build's timeline. Empty when
    the video has no studio music or has not been built yet. The music starts with the video, so a beat's place in
    a scene is fixed once the scenes before it have their lengths."""
    from . import sound
    bpm = sound.bpm_of((data.get("music") or {}).get("file"))
    timeline = Path(project_dir) / "build" / "timeline.json"
    if not bpm or not timeline.is_file():
        return {}
    step, found = 60 / bpm, {}
    for slot in json.loads(timeline.read_text(encoding="utf-8")).get("scenes", []):
        first = -(-slot["start"] // step)  # the first beat at or after the scene begins
        beats = [round(n * step - slot["start"], 3) for n in range(int(first), int((slot["start"] + slot["duration"]) // step) + 1)]
        found[slot["scene"]] = [beat for beat in beats if 0 <= beat < slot["duration"]]
    return found


DIRECTION = """You are the creative director of a motion design studio. Below is the script of a short film that will be
animated in code, one scene at a time, by a motion designer who sees only one scene at once. Write the film's direction:
the page that makes separate scenes one film. Reply with the direction only, as plain Markdown with exactly these
headings, each followed by two to five short lines. No preamble, no code. Do not use any tools.

First decide the film's kind, because the two are directed differently:
- An EXPLAINER tells how something works or what the figures are (a product, a process, a market, a report). It is
  one object transforming, with the real thing drawn large: screens, charts, maps, diagrams.
- An ADVERT asks a person to do something (register, join, book, buy, visit, apply) and speaks to them as "you": a
  webinar, a course, an event, an offer, a school, a sale. It is led by very large type and real offer details, one
  full-frame composition for each beat. It never draws people (a person is a photograph or their name in type),
  never charts a feeling, and never invents a diagram, a mock screen or a calendar to fill a scene. Its motif may be
  a colour block or a way of setting type rather than an object: say so plainly instead of forcing a dot through it.
  Its last scene is the call to action, which stays on screen.

## Concept
Begin with the line "Kind: explainer" or "Kind: advert". Then the whole film in one line: a single visual idea that
carries from the first frame to the last (for an explainer: "a dot becomes the button that is pressed, then the tip
of every chart, then the pin on the map"; for an advert: "the parent's worry set huge in navy, answered scene by
scene in coral, ending on the price").

## The motif
The one object that is on screen in every scene and turns into the next thing instead of being replaced. It must
have body: a solid shape in the accent colour that can be small (a dot, a block) and can grow to carry a scene
(a button, a bar, a ring, a carrier on a line). Never a hairline, a rule or a row of ticks: those are furniture,
not a motif. Say what it is at the start, what it becomes in each scene (by scene id), and what it is at the end.

## What each scene builds
One line for each scene id: the real thing that scene draws large and makes work, taken from what its narration is
about (the production line with its carriers and the one empty place; the three stations joined by a pipe; a bar
chart of the figures; the dotted world map with arcs). It fills at least half the frame. Name the kind of picture:
a product screen, a diagram of a thing, a line chart, a bar chart, a ring of shares, a grid of counted dots, a
world map, a street map. A scene that has a number gets a chart of it; a scene with a place gets a map.
No two scenes in a row are the same kind of picture, and the scale changes from scene to scene (one very large
thing, then many small ones; a close view, then the whole). The first scene is the hook: say what is fully on
screen within its first two seconds.
For an advert, instead: one line for each scene id naming its full-frame composition: which word or figure is set
huge, what the ground is (page colour, a flood of the accent, a photograph), and which real offer detail appears
(the date block, the time, the price with the later price struck through, the button). An advert set in type
throughout still changes from scene to scene: the ground (page, then a flood of the accent), where the type sits,
and its size, so that no two scenes in a row could be mistaken for each other. If a scene is about a named
person, say that it needs their photograph and that without one their name is set large in type.

## Techniques
One line for each scene id, in the form "- s01: charts, morph": one or two technique ids from the list below, the
ones that will draw what that scene builds best. Choose from what the scene is about, not for variety: a scene
with figures gets `charts`, places on the Earth get `maps` or `space`, the motif changing into another object
gets `morph`, an advert's offer gets `type`. Use only ids from the list, only ones that suit this film's kind,
and give `space` to at most one scene in three. Use `sketch` for every scene or for none. A film needs variety
the eye can feel: the first technique named is the scene's lead, and no two scenes in a row have the same lead,
unless the film is an advert led by `type` or is drawn in `sketch` throughout. `light` is never a lead: it is
the surface under another technique.
{techniques}

## Type
How the film's faces are used: what is set large, what small, what is in capitals, and the one kind of word that
takes the accent colour. At most three sizes.

## Colour
The role of each of the film's three colours (ground, text, accent): where the accent appears and where it never does.

## Camera
One rule for the whole film (for example: "always a slow push; never a pan"), and what moves instead when it is still.

## Entrances and hand-overs
The two or three ways things arrive in this film, and how one shot gives way to the next (a morph of the motif, a
flood of colour from the thing the eye is on, an iris, a line of type rising through a mask). Never a plain swap.

## Banned
Eight to twelve things this film never does, chosen for this subject. Always include: glows, particle bursts, bouncy
easing, crossfades, anything that looks like a template, rows of identical cards, text that pops in, dead time, and
empty frames (a small or thin picture in a mostly bare frame). Ban ways of drawing badly, never the subject itself:
do not forbid drawing the factory, the product or the chart the script is about, and do not forbid filled shapes.

Rules: use only what the script says; invent no facts, names or numbers. Make it specific to this film: a direction
that would fit any film is useless. The look is "{look}": {look_note}

The film: {title}
Colours: ground {background}, accent {accent}, text {text}

{plan}

Scenes:
{scenes}
"""


def direction(project_dir: Path, data: dict, brand: dict, ask=None, say=print) -> str:
    """The film's written direction (film/DIRECTION.md), made once from the script and then kept: the page every
    scene's animator reads, so separately written scenes share one idea. The owner may edit the file; it is only
    written again if they delete it. Returns its text, or "" when it could not be written (the scenes still animate)."""
    from . import writer
    file = Path(project_dir) / "film" / "DIRECTION.md"
    if file.is_file():
        return file.read_text(encoding="utf-8")
    look = look_of(project_dir, data)
    if not look:
        return ""  # a film in the earlier style is finished the way it was begun
    plan = data.get("script") or {}
    notes = [f"{title}: " + "; ".join(f"{label} - {plan[key][field]}" for field, label in fields if plan[key].get(field))
             for key, title, fields in PLAN if key in ("overview", "creative", "story", "style") and plan.get(key)]
    scenes = [f"- {s['id']} ({(s.get('plan') or {}).get('title', '')}): says \"{s['narration']}\"; shows: "
              f"{(s.get('plan') or {}).get('prompt') or s['visual'].get('prompt') or ''}" for s in data["scenes"]]
    try:
        say("animate   --   writing the film's direction, once (about half a minute)")
        text = (ask or writer._ask_claude)(DIRECTION.format(
            look=LOOKS[look][0], look_note=LOOKS[look][1], techniques=skills.listing(), title=data["title"], plan="\n".join(notes), scenes="\n".join(scenes),
            **{key: brand[key] for key in ("background", "accent", "text")})).strip()
    except WriterError as error:
        say(f"animate   --   the film's direction could not be written ({str(error)[:100]}); animating without it")
        return ""
    if "## Concept" not in text or len(text) < 300:
        return ""
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(text[text.index("## Concept"):] + "\n", encoding="utf-8", newline="\n")
    return file.read_text(encoding="utf-8")


def workspace(name: str) -> Path:
    return FILMS / name


def scene_file(project_dir: Path, scene_id: str) -> Path:
    return Path(project_dir) / "film" / f"{scene_id}.tsx"


def _about(project_dir: Path) -> dict:
    file = Path(project_dir) / "film" / "film.json"
    return json.loads(file.read_text(encoding="utf-8")) if file.is_file() else {"planned": {}}


def _put(path: Path, text: str) -> None:
    """Write only when the words differ, so an unchanged film keeps its built page."""
    if not path.is_file() or path.read_text(encoding="utf-8") != text:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8", newline="\n")


def fingerprint(project_dir: Path) -> str | None:
    """Changes whenever any coded scene of the video changes; None when it has none."""
    folder = Path(project_dir) / "film"
    files = sorted(folder.glob("*.tsx")) + [folder / "film.json"] if folder.is_dir() else []
    files = [f for f in files if f.is_file()]
    if not any(f.suffix == ".tsx" for f in files):
        return None
    digest = hashlib.sha256()
    for file in files:
        digest.update(file.name.encode() + b"\0" + file.read_bytes() + b"\0")
    return digest.hexdigest()


def sync(project_dir: Path, brand: dict, language: str) -> Path:
    """Bring the workspace in line with the project's coded scenes and return it. The project is the master
    copy; the workspace also gets the page that ties the scenes together and the pictures scenes may use."""
    project_dir = Path(project_dir)
    work = workspace(project_dir.name)
    work.mkdir(parents=True, exist_ok=True)
    kept = {file.name for file in (project_dir / "film").glob("*.tsx")} if (project_dir / "film").is_dir() else set()
    for old in work.glob("*.tsx"):
        if old.name not in kept and old.name != "index.tsx":
            old.unlink()
    for name in kept:
        _put(work / name, (project_dir / "film" / name).read_text(encoding="utf-8"))
    scenes = sorted(name[:-4] for name in kept if re.fullmatch(r"s\d{2,3}\.tsx", name))
    planned = _about(project_dir)["planned"]
    try:
        data = yaml.safe_load((project_dir / "project.yaml").read_text(encoding="utf-8")) or {}
    except OSError:
        data = {}
    _put(work / "film.json", json.dumps({"planned": {s: planned.get(s, 5) for s in scenes}, "brand": brand,
                                         "language": language, "look": look_of(project_dir, data),
                                         "voice": voice_times(project_dir, data), "beats": beat_times(project_dir, data)}, indent=1))
    lines = ['import { registerRoot } from "remotion"', "", 'import { filmRoot } from "../../src/Film"',
             'import about from "./film.json"']
    lines += [f'import {scene.upper()} from "./{scene}"' for scene in scenes]
    lines += ["", "registerRoot(filmRoot({ scenes: { " + ", ".join(f"{s}: {s.upper()}" for s in scenes)
              + " }, planned: about.planned, look: about.look, voice: about.voice, beats: about.beats }))", ""]
    _put(work / "index.tsx", "\n".join(lines))
    assets = project_dir / "assets"
    if assets.is_dir():
        (work / "public").mkdir(exist_ok=True)
        for picture in assets.iterdir():
            target = work / "public" / picture.name
            if picture.suffix.lower() in PICTURES and (not target.is_file() or target.stat().st_size != picture.stat().st_size):
                shutil.copyfile(picture, target)
    return work


def _on_screen(design: dict) -> str:
    parts = [design.get("headline"), design.get("subline"), design.get("heading"),
             *(design.get("items") or []), design.get("value"), design.get("label"), design.get("note")]
    return " / ".join(str(part) for part in parts if part)


def brief(data: dict, brand: dict, planned: dict, pictures: list) -> str:
    """BRIEF.md: what the video is, how it should look, and every scene, for the agent to read."""
    plan = data.get("script") or {}
    lines = [f"# {data['title']}", "", f"Language of on-screen words: {data['language']}",
             f"Colours: page {brand['background']}, accent {brand['accent']}, text {brand['text']} (use `c`, not these codes)", ""]
    for key, title, fields in PLAN:
        if key in ("overview", "creative", "messaging", "style", "consistency", "editing") and plan.get(key):
            lines += [f"## {title}"] + [f"- {label}: {plan[key][field]}" for field, label in fields if plan[key].get(field)] + [""]
    look = data.get("_look") or ""
    if look in LOOKS:
        lines += ["## The look", "", f"**{LOOKS[look][0]}.** {LOOKS[look][1]} Every scene of the film is in this look.", ""]
    if data.get("_direction"):
        lines += ["# The film's direction", "", "Every scene follows this. It is what makes separate scenes one film.", "",
                  data["_direction"].replace("\n## ", "\n### ").replace("## Concept", "### Concept", 1).strip(), "", "# The film", ""]
    lines += ["## Pictures you can use", ""]
    lines += [f"- `{name}`" for name in pictures] or ["None. Draw everything."]
    lines += ["", "## The scenes", ""]
    for scene in data["scenes"]:
        detail, design = scene.get("plan") or {}, scene["visual"].get("design") or {}
        lines += [f"### {scene['id']}" + (f": {detail['title']}" if detail.get("title") else "")
                  + f" (about {planned.get(scene['id'], '?')} seconds)",
                  f"- Narration (spoken, not shown): {scene['narration']}",
                  f"- On-screen text: {_on_screen(design) or '(none given: write a headline of at most 8 words)'}"]
        backdrop = scene["visual"].get("backdrop") or scene["visual"].get("still")
        if backdrop:
            lines.append(f"- Backdrop picture: `{Path(backdrop).name}`. Fill the frame with it (`Backdrop`) and set the type over it.")
        techniques = (data.get("_techniques") or {}).get(scene["id"])
        if techniques:
            lines.append("- Techniques chosen for this scene (read each page, and the finished scene it names, before writing): "
                         + ", ".join(f"`skills/{one}.md`" for one in techniques))
        if scene is data["scenes"][0]:
            lines.append("- This scene opens the film: it is the hook. Its strongest picture (the largest word or the thing itself) "
                         "is fully on screen within the first second and a half and something has already changed by two "
                         "seconds. No slow build from an empty frame, no logo first, no title card.")
        heard = sound.pick_effects(detail) if data.get("sound_effects") else []
        if heard and planned.get(scene["id"]):
            lines.append("- Sound effects are heard at (seconds): " + ", ".join(
                f"{name}@{sound.when(where, scene['narration'], float(planned[scene['id']])):.1f}" for name, where in heard)
                + ". Land a move on each: a sound with nothing happening is a mistake.")
        beats = (data.get("_beats") or {}).get(scene["id"])
        if beats:
            lines.append("- The music's beats fall at (seconds): " + " ".join(f"{beat:.2f}" for beat in beats))
        spoken = (data.get("_voice") or {}).get(scene["id"])
        if spoken:
            lines.append("- When each word is spoken (seconds): " + " ".join(f"{word['w']}@{word['s']:.1f}" for word in spoken))
        lines += [f"- {label}: {detail[field]}" for field, label in (
            ("purpose", "Purpose"), ("content", "Content (the facts this scene may draw on)"),
            ("animation", "Animation (the script's plan for this scene: follow it unless the film's direction says otherwise)"),
            ("continuity", "Continuity (what it takes from the scene before and leaves for the next)"),
            ("prompt", "What the picture shows"), ("progression", "How it develops"),
            ("shot_type", "Shot"), ("camera_angle", "Camera angle"), ("composition", "Composition"),
            ("movement", "Camera movement (move the whole picture this way, slowly: a push-in is a gentle scale-up, "
                         "a pan a sideways drift, a tilt a vertical one; \"static\" means none)"),
            ("lower_third", "Lower third")) if detail.get(field)]
        lines.append("")
    return "\n".join(lines)


TASK = """You are the motion designer of a short marketing video. Animate ONE scene: {scene}.

Start by reading KIT.md (the rules and the tools) and BRIEF.md (the video and every scene). Then read, in full, at
least two of the finished scenes in examples/ that KIT.md lists under "The reference scenes": the one nearest to
what this scene shows, and one other. They are the standard this scene is judged against: how it is built, how much
happens in it, how one thing turns into the next. Take their method, not their subjects, words or layouts. Then
read the technique pages BRIEF.md names for this scene (in skills/), each with the finished scene it points to:
they are the tools chosen for it. Then read the other sNN.tsx files in this folder, if there are any, so this
scene matches them.

{work}

Then check it exactly as KIT.md says: run `{check} . {scene}`, open the six pictures in _check/ with Read, and fix
what is wrong (two rounds of fixes at most; no line starting TOO EMPTY or TOO STILL may remain). Work only inside this folder. Do not create any file other than
{scene}.tsx and, if several scenes need the same piece, shared.tsx. Do not change other scenes or the examples.

When the scene is right, reply with one line saying what the scene shows."""

REVIEW = """You are the design director of a film studio known for international corporate and product films. A motion
designer has just finished scene {scene} of a film. Judge it as the client's creative director would on first
sight. Do not edit any file.

Read KIT.md (the studio's standard), then the scene's part of BRIEF.md, then {scene}.tsx, then open all six
pictures in _check/ whose names start with {scene}- (wide and tall stage; early, middle and end of the scene).
Read one finished scene in examples/ (the one KIT.md lists as nearest to this scene's subject): the scene must be
built to that standard, with one motif from its first frame to its last and something changing all the way through.

Look for what makes a film look amateur, and for anything the film's direction at the top of BRIEF.md forbids
or asks for and the scene does not do (its motif, its camera rule, its entrances, its banned list):
- no single large hero in a shot; small things floating in an empty frame; nothing aligned
- boxes, cards, pills, tiles or icons standing in for a picture; rows of identical cards
- heavy type everywhere; more than three sizes of type; long text on screen
- the three moments showing one layout with more things on it, instead of different shots
- one shot replacing another by a plain swap, when the motif could have turned into the next thing
- an empty frame: in the middle picture of either stage, the drawing (not counting the headline) covers less than
  about 40% of the frame, or more than a third of the frame is bare ground with nothing meant by it
- a picture made of hairlines, ticks, dots and small outlines, with no filled shapes and nothing large: thin and
  small is not elegant here, it is unfinished. The examples fill the frame with solid, worked things
- fewer than about eight separately drawn parts, or fewer than one thing happening each second
- no motif: nothing that is on screen from the first frame to the last and that the scene ends on, alone
- a headline with a small picture beside it, where the examples would have built the thing and made it work
- an attempt to draw a photograph (perspective rooms, lighting, reflections) instead of a flat, exact drawing
- a chart or map sketched by eye instead of worked out from its figures or its longitudes and latitudes
- glows, particle bursts, lens flares, gradients on interface chrome, mismatched icon strokes, fake dashboard filler
  (the soft ground light, single sweep and grain of `skills/light.md` are none of these when the brief chose it)
- in the film's first scene only: the early picture not yet showing the scene's strongest word or thing at full
  size (the opening is the hook: it may not build slowly from an empty frame)
- a sound effect listed for the scene in BRIEF.md with nothing landing at that moment
- a product screen that changes by itself with no pointer driving it
- the tall stage squeezed from the wide one, or its lower part left empty
- anything cut off, overlapping, in the keep-clear areas, or too small to read on a phone
- words or numbers that are not in BRIEF.md

If the scene meets the standard, reply with the single word PASS.
Otherwise reply with at most six notes, most important first, one line each, each saying where, what is wrong
and the exact change to make. No praise, no score, nothing else."""

DIRECTED = """{scene}.tsx exists. The studio's design director reviewed its pictures and asked for these changes:

{note}

Make every one of them. Keep what was not mentioned. The scene still lasts {seconds} seconds."""

FIRST = ("Write {scene}.tsx. It lasts {seconds} seconds. Make it a scene a viewer remembers: build the real thing the "
         "narration talks about and make it move. Build it large and solid: in its main shot the picture covers at least "
         "half the frame, as it does in the examples (see \"Size and substance\" in KIT.md). Before any code, decide and "
         "write as the comment at the top of the file, as the examples do: the motif, what it turns into shot by shot, "
         "and how the scene ends on it.")
CHANGE = """{scene}.tsx already exists and the owner has watched it. They asked for this change:

{note}

Make that change and nothing else: keep everything they did not mention exactly as it is."""
REPAIR = """{scene}.tsx exists but could not be drawn. The check reported:

{error}

Fix it."""


PLACEHOLDER = "export default function Scene() {\n  return null\n}\n"

TASK_ALL = """You are the motion designer of a short marketing video. Animate these scenes, in this order, as one film:

{scenes}

Start by reading KIT.md (the rules and the tools) and BRIEF.md (the video and every scene). Then read, in full, at
least two of the finished scenes in examples/ that KIT.md lists under "The reference scenes". They are the standard
every scene is judged against: how it is built, how much happens in it, how one thing turns into the next. Take
their method, not their subjects, words or layouts. Read them once; they serve for all the scenes. Before each
scene, read the technique pages BRIEF.md names for it (in skills/), each with the finished scene it points to: they
are the tools chosen for that scene. Then read the
other sNN.tsx files in this folder that are already animated, if there are any, so the new scenes match them.

Each file named above holds an empty placeholder for now: replace it. Make each a scene a viewer remembers: build
the real thing the narration talks about and make it move. Build it large and solid: in its main shot the picture
covers at least half the frame, as it does in the examples (see "Size and substance" in KIT.md). Before any code,
decide and write as the comment at the top of each file, as the examples do: the motif, what it turns into shot by
shot, and how the scene ends on it. Put a piece that several scenes need in shared.tsx.

Work one scene at a time: write it, check it exactly as KIT.md says (run `{check} . sNN`, open its six pictures in
_check/ with Read), fix what is wrong (two rounds of fixes at most; no line starting TOO EMPTY or TOO STILL may remain), then go on to the next. Finish every scene: a
plain finished scene is worth more than a missing one. Work only inside this folder. Do not create any file other
than the scenes named above and shared.tsx. Do not change other scenes or the examples.

When every scene is right, reply with one line for each: its name, then what it shows."""


def run_agent(prompt: str, cwd: Path, say, model: str, minutes: int) -> str:
    """Claude Code as an agent in `cwd`: it may read and write files there and run the still-picture check.
    Says what it is doing as it goes; returns its last words."""
    claude = shutil.which("claude")
    if not claude:
        raise WriterError("The writer is not installed on this computer.")
    env = {k: v for k, v in os.environ.items() if not k.startswith("CLAUDE")}  # run as a fresh session
    process = subprocess.Popen(
        [claude, "-p", "--model", model, "--permission-mode", "acceptEdits", "--output-format", "stream-json", "--verbose",
         "--allowedTools", "Read", "Write", "Edit", "Glob", "Grep", f"Bash({CHECK}:*)", f"PowerShell({CHECK}:*)"],
        cwd=cwd, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        text=True, encoding="utf-8", errors="replace")
    late = []
    timer = threading.Timer(minutes * 60, lambda: (late.append(True), process.kill()))
    timer.start()
    errors = []
    threading.Thread(target=lambda: errors.extend(process.stderr), daemon=True).start()
    last, cost = "", None
    try:
        process.stdin.write(prompt)
        process.stdin.close()
        for line in process.stdout:
            try:
                event = json.loads(line)
            except json.JSONDecodeError:
                continue
            if event.get("type") == "assistant":
                for block in event.get("message", {}).get("content", []):
                    if block.get("type") == "tool_use":
                        given = block.get("input", {})
                        what = Path(str(given.get("file_path") or given.get("pattern") or "")).name or str(given.get("command", ""))[:60]
                        say(f"animator  {block.get('name', '').lower():5} {what}")
            elif event.get("type") == "result":
                last, cost = str(event.get("result") or ""), event.get("total_cost_usd")
                if event.get("is_error"):
                    raise WriterError("The writer stopped with an error: " + last[-300:])
        process.wait()
    finally:
        timer.cancel()
        if process.poll() is None:
            process.kill()
    if late:
        raise WriterError(f"The writer took longer than {minutes} minutes and was stopped.")
    if cost is None and process.returncode != 0:
        raise WriterError("The writer did not finish: " + ("".join(errors).strip()[-300:] or "no reason given"))
    if cost is not None:
        say(f"animator  done  (worth about ${cost:.2f} of usage)")
    return last.strip()


def check(work: Path, scene_id: str) -> str:
    """Draw the scene's still pictures. Returns "" when they were drawn, otherwise what went wrong."""
    result = subprocess.run(["node", str(DESIGNED / "check.mjs"), str(work), scene_id], cwd=DESIGNED,
                            capture_output=True, text=True, encoding="utf-8", errors="replace")
    return "" if result.returncode == 0 else (result.stderr or result.stdout).strip()[-1500:] or "the check failed"


def preview(project_dir: Path, scene_id: str, brand: dict, language: str, seconds: float, say=print,
            shapes=("wide", "tall")) -> None:
    """Small clips of one coded scene, wide and tall, to watch on the website before the video is built."""
    project_dir = Path(project_dir).resolve()
    work = sync(project_dir, brand, language)
    out = project_dir / "film" / "preview"
    out.mkdir(parents=True, exist_ok=True)
    for shape, (width, height) in {"wide": (960, 540), "tall": (540, 960)}.items():
        if shape not in shapes:
            continue
        job = out / f"{scene_id}-{shape}.job.json"
        job.write_text(json.dumps({"template": "coded", "film": str(work), "props": {"scene": scene_id}, "width": width,
                                   "height": height, "fps": 30, "seconds": seconds, "brand": brand, "language": language}),
                       encoding="utf-8")
        target, fresh = out / f"{scene_id}-{shape}.mp4", out / f"{scene_id}-{shape}.new.mp4"
        try:
            result = subprocess.run(["node", str(DESIGNED / "render.mjs"), str(job), str(fresh)], cwd=DESIGNED,
                                    capture_output=True, text=True, encoding="utf-8", errors="replace")
        finally:
            job.unlink(missing_ok=True)
        if result.returncode != 0:
            raise WriterError("The scene's preview could not be drawn: " + (result.stderr or result.stdout).strip()[-300:])
        for attempt in range(8):  # the old clip may be playing in the browser: wait for it to be let go
            try:
                os.replace(fresh, target)
                break
            except PermissionError:
                if attempt == 7:
                    fresh.unlink(missing_ok=True)
                    raise WriterError("The scene's old preview is open in another program. Close it and try again.") from None
                time.sleep(1)
        say(f"preview   {scene_id}  {shape}")


def planned_seconds(project_dir: Path, scene: dict) -> float:
    """How long the scene lasts: from the last build's timeline when there is one, else from its narration."""
    timeline = Path(project_dir) / "build" / "timeline.json"
    if timeline.is_file():
        for slot in json.loads(timeline.read_text(encoding="utf-8")).get("scenes", []):
            if slot.get("scene") == scene["id"] and slot.get("narration", scene["narration"]) == scene["narration"]:
                return round(float(slot["duration"]), 1)
    return round(max(3.0, len(scene["narration"]) / CHARS_PER_SECOND + 0.6), 1)


def animate(project_dir: Path, scene_id: str, note: str = "", say=print, agent=run_agent, reviewer=None) -> None:
    """Have Claude Code write (or, with `note`, change) one scene's animation, then draw its previews.
    On success the scene's design points at the code and is no longer marked final. On failure the scene is
    left exactly as it was."""
    project_dir = Path(project_dir).resolve()  # the drawing tools run from their own folder: a relative path would mislead them
    settings = load_settings()
    file = project_dir / "project.yaml"
    data = yaml.safe_load(file.read_text(encoding="utf-8"))
    scene = next((s for s in data["scenes"] if s["id"] == scene_id), None)
    if not scene or not isinstance(scene["visual"].get("design"), dict):
        raise WriterError("That scene cannot be animated: it has no on-screen design.")
    from .project import load
    brand = {**settings["graphics"]["brand"], **load(project_dir).get("brand", {})}
    source = scene_file(project_dir, scene_id)
    before = source.read_text(encoding="utf-8") if source.is_file() else None
    if note.strip() and before is None:
        raise WriterError("Animate the scene first; then ask for changes.")

    about = _about(project_dir)
    seconds = about["planned"].get(scene_id) if before is not None else None
    seconds = seconds or planned_seconds(project_dir, scene)
    about["planned"][scene_id] = seconds
    source.parent.mkdir(exist_ok=True)
    _put(source.parent / "film.json", json.dumps(about, indent=1))
    if before is None:
        source.write_text(PLACEHOLDER, encoding="utf-8")  # a place in the film
    work = sync(project_dir, brand, data["language"])
    if before is None or not note.strip():  # new, or being written again from nothing
        (work / f"{scene_id}.tsx").unlink(missing_ok=True)  # the agent writes it; the page that ties scenes together already names it
    shutil.copyfile(DESIGNED / "KIT.md", work / "KIT.md")
    give_examples(work)
    pictures = sorted(p.name for p in (work / "public").iterdir()) if (work / "public").is_dir() else []
    planned = {s["id"]: about["planned"].get(s["id"]) or planned_seconds(project_dir, s) for s in data["scenes"]}
    skills.give(work)
    directed = direction(project_dir, data, brand, say=say) if agent is run_agent else ""
    techniques = skills.chosen(directed, data) if look_of(project_dir, data) else {}  # a film in the earlier style keeps its ways
    _put(work / "BRIEF.md", brief({**data, "_look": look_of(project_dir, data), "_voice": voice_times(project_dir, data),
                                   "_beats": beat_times(project_dir, data), "_direction": directed, "_techniques": techniques},
                                  brand, planned, pictures))
    # The second pair of eyes: only for a real run in a film that has a look, and never when the owner asked for one change.
    if reviewer is None and agent is run_agent and settings["film"].get("review") and look_of(project_dir, data) and not note.strip():
        reviewer = run_agent
    shutil.rmtree(work / "_check", ignore_errors=True)

    def restore() -> None:
        if before is None:
            source.unlink(missing_ok=True)
            about["planned"].pop(scene_id, None)
            _put(source.parent / "film.json", json.dumps(about, indent=1))
        else:
            source.write_text(before, encoding="utf-8", newline="\n")
        sync(project_dir, brand, data["language"])

    model, minutes = settings["film"]["model"], settings["film"]["minutes"]
    written = work / f"{scene_id}.tsx"
    try:
        say(f"animate   {scene_id}  the writer is {'changing' if note.strip() else 'writing'} the scene ({seconds} s)")
        work_text = (CHANGE.format(scene=scene_id, note=note.strip()) if note.strip()
                     else FIRST.format(scene=scene_id, seconds=seconds))
        said = agent(TASK.format(scene=scene_id, work=work_text, check=CHECK), work, say, model, minutes)
        problem = "it wrote no scene" if not written.is_file() else check(work, scene_id)
        if problem and written.is_file():
            say(f"animate   {scene_id}  the scene could not be drawn; asking the writer to fix it")
            agent(TASK.format(scene=scene_id, work=REPAIR.format(scene=scene_id, error=problem), check=CHECK),
                  work, say, model, minutes)
            problem = check(work, scene_id)
        if problem:
            raise WriterError(f"Scene {scene_id} could not be animated: {problem.splitlines()[-1][:300]}")
        if reviewer:  # a design director looks at the pictures; the designer makes the changes asked for, once
            say(f"animate   {scene_id}  the design review is looking at the scene")
            good = written.read_text(encoding="utf-8")
            try:
                notes = reviewer(REVIEW.format(scene=scene_id), work, say, model, minutes).strip()
            except WriterError as error:
                notes = "PASS"
                say(f"animate   {scene_id}  the design review could not run ({str(error)[:120]}); keeping the scene")
            if notes and not notes.upper().startswith("PASS"):
                say(f"animate   {scene_id}  the review asked for changes; the writer is making them")
                try:
                    agent(TASK.format(scene=scene_id, work=DIRECTED.format(scene=scene_id, note=notes[:3000], seconds=seconds),
                                      check=CHECK), work, say, model, minutes)
                    if check(work, scene_id):
                        raise WriterError("the revised scene could not be drawn")
                except WriterError as error:  # the reviewed version was good enough to draw: keep it
                    say(f"animate   {scene_id}  the changes did not hold ({str(error)[:120]}); keeping the first version")
                    written.write_text(good, encoding="utf-8", newline="\n")
                    check(work, scene_id)
            else:
                say(f"animate   {scene_id}  the design review passed the scene")
        if before is not None:  # the version being replaced is kept, in case the new one is worse
            history = source.parent / "history"
            history.mkdir(exist_ok=True)
            (history / f"{scene_id}-{len(list(history.glob(scene_id + '-*.tsx'))) + 1}.tsx").write_text(before, encoding="utf-8", newline="\n")
        source.write_text(written.read_text(encoding="utf-8"), encoding="utf-8", newline="\n")
        if (work / "shared.tsx").is_file():
            _put(source.parent / "shared.tsx", (work / "shared.tsx").read_text(encoding="utf-8"))
        preview(project_dir, scene_id, brand, data["language"], seconds, say)
    except BaseException:
        restore()
        raise
    # Re-read: the owner may have saved other changes while Claude worked.
    data = yaml.safe_load(file.read_text(encoding="utf-8"))
    for item in data["scenes"]:
        if item["id"] == scene_id and isinstance(item["visual"].get("design"), dict):
            item["visual"]["design"]["code"] = f"film/{scene_id}.tsx"
            item.pop("final", None)
    file.write_text(yaml.safe_dump(data, sort_keys=False, allow_unicode=True, width=1000), encoding="utf-8", newline="\n")
    say(f"animate   {scene_id}  ready to watch" + (f": {said.splitlines()[-1][:160]}" if said else ""))


def animate_all(project_dir: Path, scene_ids: list, say=print, agent=run_agent) -> None:
    """Have Claude Code write several scenes from nothing in ONE sitting: it reads the rules, the brief and the
    examples once and writes the scenes one after another, as a film. Much quicker than a fresh sitting for each
    scene, and there is no design review. Scenes that came out right are kept even when others did not; a scene
    that failed is left exactly as it was."""
    scene_ids = list(scene_ids)
    if len(scene_ids) < 2:
        for one in scene_ids:
            animate(project_dir, one, "", say, agent)
        return
    project_dir = Path(project_dir).resolve()
    settings = load_settings()
    file = project_dir / "project.yaml"
    data = yaml.safe_load(file.read_text(encoding="utf-8"))
    scenes = {s["id"]: s for s in data["scenes"]}
    for one in scene_ids:
        if one not in scenes or not isinstance(scenes[one]["visual"].get("design"), dict):
            raise WriterError(f"Scene {one} cannot be animated: it has no on-screen design.")
    from .project import load
    brand = {**settings["graphics"]["brand"], **load(project_dir).get("brand", {})}
    folder = project_dir / "film"
    folder.mkdir(exist_ok=True)
    before = {one: (scene_file(project_dir, one).read_text(encoding="utf-8") if scene_file(project_dir, one).is_file() else None)
              for one in scene_ids}
    about = _about(project_dir)
    for one in scene_ids:
        about["planned"][one] = (about["planned"].get(one) if before[one] is not None else None) or planned_seconds(project_dir, scenes[one])
        if before[one] is None:
            scene_file(project_dir, one).write_text(PLACEHOLDER, encoding="utf-8")  # a place in the film
    _put(folder / "film.json", json.dumps(about, indent=1))
    work = sync(project_dir, brand, data["language"])
    for one in scene_ids:  # written from nothing; the empty scene keeps the film drawable until its turn comes
        (work / f"{one}.tsx").write_text(PLACEHOLDER, encoding="utf-8", newline="\n")
    shutil.copyfile(DESIGNED / "KIT.md", work / "KIT.md")
    give_examples(work)
    pictures = sorted(p.name for p in (work / "public").iterdir()) if (work / "public").is_dir() else []
    planned = {s["id"]: about["planned"].get(s["id"]) or planned_seconds(project_dir, s) for s in data["scenes"]}
    skills.give(work)
    directed = direction(project_dir, data, brand, say=say) if agent is run_agent else ""
    techniques = skills.chosen(directed, data) if look_of(project_dir, data) else {}  # a film in the earlier style keeps its ways
    _put(work / "BRIEF.md", brief({**data, "_look": look_of(project_dir, data), "_voice": voice_times(project_dir, data),
                                   "_beats": beat_times(project_dir, data), "_direction": directed, "_techniques": techniques},
                                  brand, planned, pictures))
    shutil.rmtree(work / "_check", ignore_errors=True)

    def restore(ids) -> None:
        for one in ids:
            if before[one] is None:
                scene_file(project_dir, one).unlink(missing_ok=True)
                about["planned"].pop(one, None)
            else:
                scene_file(project_dir, one).write_text(before[one], encoding="utf-8", newline="\n")
        _put(folder / "film.json", json.dumps(about, indent=1))
        sync(project_dir, brand, data["language"])

    model, minutes = settings["film"]["model"], settings["film"]["minutes"]
    made, failed, placed = {}, {}, False
    try:
        say(f"animate   --   the writer is writing {len(scene_ids)} scenes in one sitting: {', '.join(scene_ids)}")
        listed = "\n".join(f"- {one}.tsx lasts {about['planned'][one]} seconds" for one in scene_ids)
        try:
            agent(TASK_ALL.format(scenes=listed, check=CHECK), work, say, model, min(minutes * len(scene_ids), 15 + 8 * len(scene_ids)))
        except WriterError as error:  # what it finished before stopping is still worth keeping
            say(f"animate   --   {str(error)[:160]}; keeping the scenes it finished")
        for one in scene_ids:
            written = work / f"{one}.tsx"
            if not written.is_file() or written.read_text(encoding="utf-8").strip() == PLACEHOLDER.strip():
                failed[one] = "it was not written"
                continue
            problem = check(work, one)
            if problem:
                say(f"animate   {one}  the scene could not be drawn; asking the writer to fix it")
                try:
                    agent(TASK.format(scene=one, work=REPAIR.format(scene=one, error=problem), check=CHECK), work, say, model, minutes)
                except WriterError:
                    pass
                problem = check(work, one)
            if problem:
                failed[one] = problem.splitlines()[-1][:200]
            else:
                made[one] = written.read_text(encoding="utf-8")
        if not made:
            raise WriterError("No scene could be animated: " + "; ".join(f"{one}: {why}" for one, why in failed.items()))
        shared = (work / "shared.tsx").read_text(encoding="utf-8") if (work / "shared.tsx").is_file() else None
        for one, text in made.items():
            if before[one] is not None:  # the version being replaced is kept, in case the new one is worse
                history = folder / "history"
                history.mkdir(exist_ok=True)
                (history / f"{one}-{len(list(history.glob(one + '-*.tsx'))) + 1}.tsx").write_text(before[one], encoding="utf-8", newline="\n")
            scene_file(project_dir, one).write_text(text, encoding="utf-8", newline="\n")
        if shared is not None:
            _put(folder / "shared.tsx", shared)
        placed = True
        restore(list(failed))
        for one in made:
            preview(project_dir, one, brand, data["language"], about["planned"][one], say)
            # Re-read: the owner may have saved other changes while Claude worked.
            saved = yaml.safe_load(file.read_text(encoding="utf-8"))
            for item in saved["scenes"]:
                if item["id"] == one and isinstance(item["visual"].get("design"), dict):
                    item["visual"]["design"]["code"] = f"film/{one}.tsx"
                    item.pop("final", None)
            file.write_text(yaml.safe_dump(saved, sort_keys=False, allow_unicode=True, width=1000), encoding="utf-8", newline="\n")
            say(f"animate   {one}  ready to watch")
    except BaseException:
        if not placed:
            restore(scene_ids)
        raise
    if failed:
        raise WriterError(f"{len(made)} of {len(scene_ids)} scenes are ready to watch. Not animated: "
                          + "; ".join(f"{one} ({why})" for one, why in failed.items()))
