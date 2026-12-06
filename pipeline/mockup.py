"""Style catalogue and mockup: what the owner sees and approves after the script and before any scene is animated
(the owner's request, 2026-12-05).

1. Once the script is approved, `catalogue` writes `mockup/styles.pdf`: every look the studio can draw (film.LOOKS),
   with its name, style type, what it is like, what it suits, and pictures of the video's own opening scenes drawn
   in that look. The owner picks one (`choose`), which becomes the video's `look`.
2. `make` then writes `mockup/mockup-vN.pdf`: every scene of the video in the chosen look, as a storyboard frame with
   its narration, on-screen words, motion and sound. The owner approves it (`approve`) or sends comments (`revise`):
   the writer changes the script as asked and version N+1 is drawn. Comments and versions are kept in `mockup.rounds`.
3. Only an approved mockup lets the video be produced: `blocked` is checked before animating or building on the
   website. An approval belongs to the script it was given for (`fingerprint`): changing the words, the designs, the
   look or the colours afterwards needs a fresh mockup.

The frames are `designed/src/board.tsx` drawn by `designed/stills.mjs`: no agent, nothing paid, seconds per frame.
The PDFs are printed by the same headless Chrome that draws the graphics (`graphics.browser`), so Indian scripts are
shaped. `mockup` in project.yaml is written only here: the website's save keeps whatever is on disk.
"""
import hashlib
import html
import json
import re
import shutil
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path

import yaml
from PIL import Image

from . import film, writer
from .project import load
from .settings import ROOT, cache_dir, load_settings

DESIGNED = ROOT / "designed"
FOLDER = "mockup"  # inside the project; git-ignored, every file in it can be drawn again

# How each look is offered in the catalogue, in words anyone can follow: its plain name, what it looks like, and what
# it suits. The look's own id (film.LOOKS) is what is stored in project.yaml.
STYLES = {
    "minimal": ("Clean and simple",
                "Plain background, one clear idea at a time, lots of empty space. Like the product page of a company that does one thing well.",
                "Software, apps, new products, how-it-works videos"),
    "editorial": ("Magazine article",
                  "Big serif headlines with small, calm text and room around the pictures. Like the cover story of a good magazine.",
                  "Stories, reports, opinion pieces, teaching"),
    "data": ("Charts and numbers",
             "Clear figures and charts that draw themselves in. Like a news report about money or results.",
             "Results, money, research, anything with numbers"),
    "cinematic": ("Movie opening",
                  "Big, light words over full-screen pictures that move slowly. Like the start of a film or documentary.",
                  "Brand stories, events, launches, emotional messages"),
}
_LOOK_PICTURES = 2  # sample pictures kept per look, shown on the Style step


class MockupError(Exception):
    pass


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _read(folder: Path) -> dict:
    return yaml.safe_load((folder / "project.yaml").read_text(encoding="utf-8"))


def _write(folder: Path, data: dict) -> None:
    (folder / "project.yaml").write_text(yaml.safe_dump(data, sort_keys=False, allow_unicode=True, width=1000),
                                         encoding="utf-8", newline="\n")


def designed_scenes(data: dict) -> list:
    """The scenes the studio draws itself (not footage or the owner's own clips)."""
    from . import footage
    return [s for s in data.get("scenes", []) if isinstance(s.get("visual", {}).get("design"), dict)
            and s.get("made_with") not in footage.CLIPS]


def fingerprint(data: dict) -> str:
    """What an approval is given for: the words and the designs (not their animation), and the look. Colour tweaks do not
    re-open an approved mockup; choosing another look does, through `choose`."""
    scenes = [{"id": s["id"], "narration": s["narration"],
               "design": {k: v for k, v in s["visual"]["design"].items() if k != "code"}} for s in designed_scenes(data)]
    text = json.dumps({"look": data.get("look"), "scenes": scenes}, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def state(folder: Path, data: dict) -> dict:
    """Where the video is on the style and mockup steps, for the website."""
    saved = data.get("mockup") if isinstance(data.get("mockup"), dict) else {}
    version = int(saved.get("version") or 0)
    approved = bool(saved.get("approved")) and saved.get("approved") == fingerprint(data)
    out = Path(folder) / FOLDER
    return {
        "needed": needed(data),
        "styles": (out / "styles.pdf").is_file(),
        "look": data.get("look") if saved.get("chosen") else None,
        "version": version,
        "file": f"mockup-v{version}.pdf" if version and (out / f"mockup-v{version}.pdf").is_file() else None,
        "approved": approved,
        # approved once, but the script, look or colours changed since: the mockup must be drawn again
        "stale": bool(saved.get("approved")) and not approved,
        "rounds": saved.get("rounds") or [],
        "looks": [{"id": look, "name": STYLES[look][0], "about": STYLES[look][1], "suits": STYLES[look][2],
                   "pictures": [f"look-{look}-{k}.jpg" for k in range(_LOOK_PICTURES)
                                if (out / f"look-{look}-{k}.jpg").is_file()]}
                  for look in film.LOOKS],
    }


def needed(data: dict) -> bool:
    """A video goes through the mockup when the studio draws its scenes and none has been animated yet. Videos that
    were animated before this step existed carry on as they were."""
    scenes = designed_scenes(data)
    return bool(scenes) and not any(s["visual"]["design"].get("code") for s in scenes)


def blocked(folder: Path, data: dict) -> str:
    """Why the video may not be produced yet, in the owner's words, or "" when it may."""
    if not needed(data):
        return ""
    now = state(folder, data)
    if now["approved"]:
        return ""
    if not now["look"]:
        return "Choose a style first: open the Style step and pick one from the catalogue."
    if now["stale"]:
        return "The script, style or colours changed after the mockup was approved. Make the mockup again and approve it."
    return "Approve the mockup first: open the Mockup step, check it and press Approve."


# ---- drawing ----------------------------------------------------------------------------------------------------

def _brand(folder: Path, data: dict) -> dict:
    settings = load_settings()
    return {**settings["graphics"]["brand"], **(data.get("brand") or {})}


def _shape(data: dict) -> str:
    """The stage the frames are drawn on: tall when the video's first shape is upright, else wide."""
    first = (data.get("formats") or ["16x9"])[0]
    width, height = (int(n) for n in first.split("x"))
    return "tall" if height > width else "wide"


def _board(scene: dict, look: str, number: str, brand: dict) -> dict:
    design = {k: v for k, v in scene["visual"]["design"].items() if k != "code"}
    return {"look": look, "number": number, "fallback": (scene.get("plan") or {}).get("title", ""), "brand": brand, **design}


def _film(name: str, boards: list, language: str, brand: dict) -> Path:
    """A film folder in designed/films whose scenes are storyboard frames. Returns the folder."""
    work = DESIGNED / "films" / name
    if work.exists():
        shutil.rmtree(work)
    work.mkdir(parents=True)
    ids = [f"s{i:02d}" for i in range(1, len(boards) + 1)]
    for scene_id, design in zip(ids, boards):
        (work / f"{scene_id}.tsx").write_text('import { board } from "../../src/board"\n\nexport default board('
                                              + json.dumps(design, ensure_ascii=False) + ")\n", encoding="utf-8", newline="\n")
    (work / "film.json").write_text(json.dumps({"planned": {s: 4 for s in ids}, "brand": brand, "language": language,
                                                "look": "minimal"}), encoding="utf-8", newline="\n")
    lines = ['import { registerRoot } from "remotion"', "", 'import { filmRoot } from "../../src/Film"', 'import about from "./film.json"']
    lines += [f'import {s.upper()} from "./{s}"' for s in ids]
    lines += ["", "registerRoot(filmRoot({ scenes: { " + ", ".join(f"{s}: {s.upper()}" for s in ids)
              + " }, planned: about.planned, look: about.look }))", ""]
    (work / "index.tsx").write_text("\n".join(lines), encoding="utf-8", newline="\n")
    return work


def _draw(work: Path, shape: str, count: int, say) -> list:
    """Draws every frame of a board film; returns the pictures in order."""
    ids = [f"s{i:02d}" for i in range(1, count + 1)]
    say(f"draw      {count} storyboard {'frame' if count == 1 else 'frames'}")
    result = subprocess.run(["node", str(DESIGNED / "stills.mjs"), str(work), shape, *ids], cwd=DESIGNED,
                            capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=900)
    pictures = [work / "_stills" / f"{s}.png" for s in ids]
    if result.returncode != 0 or not all(p.is_file() for p in pictures):
        problem = [line for line in (result.stderr or result.stdout).splitlines() if line.strip() and "glibc" not in line]
        raise MockupError("The storyboard frames could not be drawn: " + (problem[-1] if problem else "no reason given"))
    return pictures


def _scratch(prefix: str) -> tempfile.TemporaryDirectory:
    cache_dir().mkdir(parents=True, exist_ok=True)
    return tempfile.TemporaryDirectory(prefix=prefix, dir=cache_dir())


def _jpeg(picture: Path, out: Path, width: int) -> str:
    """A smaller JPEG of a frame, so the PDF stays light; returns its file name."""
    with Image.open(picture) as image:
        image = image.convert("RGB")
        image.thumbnail((width, width * 2))
        image.save(out, "JPEG", quality=86)
    return out.name


def _pdf(page: str, out: Path, pictures: Path) -> None:
    """Prints an HTML page to PDF with the studio's headless Chrome. `pictures` is the folder its images are in."""
    settings = load_settings()
    source = pictures / "page.html"
    source.write_text(page, encoding="utf-8")
    out = out.resolve()  # the browser writes the file itself, so it needs the whole path, not one relative to this folder
    with _scratch("pdf-") as profile:
        fresh = out.with_suffix(".part.pdf")
        result = subprocess.run([settings["graphics"]["browser"], "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                                 f"--user-data-dir={profile}", f"--print-to-pdf={fresh}", source.as_uri()],
                                capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=180)
    if not fresh.is_file() or fresh.stat().st_size < 1000:
        raise MockupError("The PDF could not be printed: " + (result.stderr.strip()[-300:] or "no reason given"))
    fresh.replace(out)


def _e(value) -> str:
    return html.escape(str(value or ""))


CSS = """
@page { size: A4 landscape; margin: 14mm 16mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: 'Segoe UI', 'Nirmala UI', 'Noto Sans', Arial, sans-serif; color: #1f2329; font-size: 10.5pt; line-height: 1.45; }
h1 { font-size: 26pt; margin: 0 0 4mm; letter-spacing: -0.02em; }
h2 { font-size: 17pt; margin: 0 0 2mm; letter-spacing: -0.01em; }
.kicker { text-transform: uppercase; letter-spacing: 0.18em; font-size: 8pt; color: #c2410c; font-weight: 600; margin-bottom: 2mm; }
.muted { color: #5b6370; }
.page { page-break-after: always; break-after: page; }
.page:last-child { page-break-after: auto; break-after: auto; }
.cover { display: flex; flex-direction: column; justify-content: center; height: 175mm; }
.facts { display: grid; grid-template-columns: 38mm 1fr; gap: 2mm 6mm; margin-top: 8mm; max-width: 200mm; }
.facts b { font-weight: 600; color: #5b6370; }
.swatch { display: inline-block; width: 9mm; height: 9mm; border-radius: 2mm; border: 0.3mm solid #d0d4da; vertical-align: middle; margin-right: 2mm; }
.style { display: grid; grid-template-columns: 1fr; gap: 3mm; }
.style .head { display: flex; align-items: baseline; gap: 5mm; }
.tag { border: 0.3mm solid #c2410c; color: #c2410c; border-radius: 10mm; padding: 0.6mm 3mm; font-size: 8.5pt; font-weight: 600; }
.frames { display: flex; gap: 5mm; }
.frames img { border-radius: 2mm; border: 0.3mm solid #d9dde3; display: block; }
.wide .frames img { width: 128mm; }
.tall .frames img { height: 136mm; }
.scene { display: grid; gap: 6mm; padding: 4mm 0; border-bottom: 0.3mm solid #e4e7eb; break-inside: avoid; }
.wide .scene { grid-template-columns: 120mm 1fr; }
.tall .scene { grid-template-columns: 46mm 1fr; }
.wide .scene img { width: 120mm; }
.tall .scene img { width: 46mm; }
.scene img { border-radius: 2mm; border: 0.3mm solid #d9dde3; display: block; }
.scene h3 { margin: 0 0 1.5mm; font-size: 12.5pt; }
.say { font-size: 11pt; border-left: 0.8mm solid #c2410c; padding-left: 3mm; margin: 2mm 0 3mm; }
dl { display: grid; grid-template-columns: 26mm 1fr; gap: 1mm 4mm; margin: 0; font-size: 9.5pt; }
dt { color: #5b6370; font-weight: 600; }
dd { margin: 0; }
.rounds li { margin-bottom: 2mm; }
"""


def _doc(title: str, body: str, shape: str) -> str:
    return (f'<!DOCTYPE html><html><head><meta charset="utf-8"><title>{_e(title)}</title><style>{CSS}</style></head>'
            f'<body class="{shape}">{body}</body></html>')


def _samples(data: dict) -> list:
    """The two scenes the catalogue shows in every look: the opening, and the first list or figure after it (or the
    second scene), so each look is seen with a headline and with a body."""
    scenes = designed_scenes(data)
    if len(scenes) < 2:
        return scenes
    rich = next((s for s in scenes[1:] if s["visual"]["design"].get("template") in ("bullets", "stat")), scenes[1])
    return [scenes[0], rich]


def catalogue(folder: Path, say=print) -> Path:
    """mockup/styles.pdf: every look with its name, type, description and the video's own scenes drawn in it."""
    folder = Path(folder)
    data = load(folder)
    samples = _samples(data)
    if not samples:
        raise MockupError("This video has no scenes the studio draws, so there are no styles to choose from.")
    brand, shape = _brand(folder, data), _shape(data)
    looks = list(film.LOOKS)
    boards = [_board(scene, look, scene["id"][1:], brand) for look in looks for scene in samples]
    work = _film(f"{folder.name}--styles", boards, data["language"], brand)
    pictures = _draw(work, shape, len(boards), say)
    out = folder / FOLDER
    out.mkdir(exist_ok=True)
    with _scratch("styles-") as temp:
        temp = Path(temp)
        names = [_jpeg(p, temp / f"f{i:02d}.jpg", 1400 if shape == "wide" else 700) for i, p in enumerate(pictures)]
        pages = [f'<section class="page cover"><div class="kicker">Knobly Studio · Style catalogue</div><h1>{_e(data.get("title"))}</h1>'
                 f'<p class="muted" style="font-size:13pt;max-width:210mm">The script is approved. Choose the style the video will be made in. '
                 f'Each page shows the video\'s own opening scenes drawn in that style, in the video\'s colours.</p>'
                 f'<div class="facts">' + "".join(f"<b>{_e(STYLES[look][0])}</b><span>{_e(film.LOOKS[look][0])}</span>" for look in looks)
                 + '</div><p class="muted" style="margin-top:10mm">Pick one on the Style step in the studio. A mockup of the whole video in that style comes next.</p></section>']
        for index, look in enumerate(looks):
            name, about, suits = STYLES[look]
            shown = [names[index * len(samples) + k] for k in range(len(samples))]
            for k, picture in enumerate(shown[:_LOOK_PICTURES]):  # kept beside the PDF, so the Style step can show them
                shutil.copy(temp / picture, out / f"look-{look}-{k}.jpg")
            frames = "".join(f'<img src="{picture}" alt="">' for picture in shown)
            pages.append(f'<section class="page style"><div class="kicker">Style {index + 1} of {len(looks)}</div>'
                         f'<div class="head"><h2>{_e(name)}</h2><span class="tag">{_e(film.LOOKS[look][0])}</span></div>'
                         f'<p style="margin:0;max-width:230mm">{_e(about)}</p><p class="muted" style="margin:0"><b>Suits:</b> {_e(suits)}</p>'
                         f'<div class="frames">{frames}</div></section>')
        _pdf(_doc(f"{data.get('title')} - styles", "".join(pages), shape), out / "styles.pdf", temp)
    say(f"styles    {out / 'styles.pdf'}")
    return out / "styles.pdf"


def choose(folder: Path, look: str) -> dict:
    """The owner picked a style: it becomes the video's look. Any approval given before is for another look."""
    if look not in film.LOOKS:
        raise MockupError(f"Unknown style: {look}")
    folder = Path(folder)
    data = _read(folder)
    data["look"] = look
    saved = data.get("mockup") if isinstance(data.get("mockup"), dict) else {}
    saved["chosen"] = True
    saved.pop("approved", None)
    data["mockup"] = saved
    _write(folder, data)
    return state(folder, data)


def _scene_block(scene: dict, picture: str, seconds: float) -> str:
    plan = scene.get("plan") or {}
    design = scene["visual"]["design"]
    words = {"title": " — ".join(filter(None, [design.get("headline"), design.get("subline")])),
             "bullets": f"{design.get('heading', '')}: " + " · ".join(design.get("items") or []),
             "stat": " ".join(filter(None, [design.get("value"), design.get("label"), f"({design['note']})" if design.get("note") else ""])),
             "screenshot": f"Screenshot. {design.get('caption', '')}"}.get(design.get("template"), "")
    rows = [("On screen", words), ("Motion", plan.get("animation") or plan.get("progression") or plan.get("movement")),
            ("Content", plan.get("content")), ("Sound", plan.get("sound")), ("Transition", plan.get("transition"))]
    details = "".join(f"<dt>{_e(k)}</dt><dd>{_e(v)}</dd>" for k, v in rows if str(v or "").strip())
    return (f'<div class="scene"><img src="{picture}" alt=""><div><div class="kicker">Scene {_e(scene["id"][1:])} · about {seconds:.0f} s</div>'
            f'<h3>{_e(plan.get("title") or words)}</h3><div class="say">“{_e(scene["narration"])}”</div><dl>{details}</dl></div></div>')


def make(folder: Path, say=print) -> Path:
    """mockup/mockup-vN.pdf: the whole video in its chosen look, one storyboard frame per scene. Raises the version."""
    folder = Path(folder)
    data = load(folder)
    saved = data.get("mockup") if isinstance(data.get("mockup"), dict) else {}
    look = data.get("look")
    if not saved.get("chosen") or look not in film.LOOKS:
        raise MockupError("Choose a style first.")
    scenes = designed_scenes(data)
    if not scenes:
        raise MockupError("This video has no scenes the studio draws, so there is nothing to mock up.")
    brand, shape = _brand(folder, data), _shape(data)
    work = _film(f"{folder.name}--mockup", [_board(s, look, s["id"][1:], brand) for s in scenes], data["language"], brand)
    pictures = _draw(work, shape, len(scenes), say)
    raw = _read(folder)  # the file as saved, without the shared dictionary load() merges in
    record = raw.get("mockup") if isinstance(raw.get("mockup"), dict) else {}
    version = int(record.get("version") or 0) + 1
    rounds = record.get("rounds") or []
    seconds = [max(2.0, len(s["narration"]) / writer.CHARS_PER_SECOND) for s in scenes]
    out = folder / FOLDER
    out.mkdir(exist_ok=True)
    about = STYLES[look][1]
    overview = (data.get("script") or {}).get("overview") or {}
    with _scratch("mockup-") as temp:
        temp = Path(temp)
        names = [_jpeg(p, temp / f"f{i:02d}.jpg", 1200 if shape == "wide" else 500) for i, p in enumerate(pictures)]
        swatches = "".join(f'<span class="swatch" style="background:{_e(brand[k])}"></span>' for k in ("background", "accent", "text"))
        facts = [("Style", STYLES[look][0]), ("Scenes", f"{len(scenes)}, about {sum(seconds):.0f} seconds"),
                 ("Shapes", ", ".join(f.replace("x", ":") for f in data.get("formats", []))), ("Objective", overview.get("objective")),
                 ("Audience", overview.get("audience"))]
        cover = (f'<section class="page cover"><div class="kicker">Knobly Studio · Mockup, version {version}</div><h1>{_e(data.get("title"))}</h1>'
                 f'<p class="muted" style="font-size:12pt;max-width:220mm">{_e(about)}</p><div class="facts">'
                 + "".join(f"<b>{_e(k)}</b><span>{_e(v)}</span>" for k, v in facts if str(v or "").strip())
                 + f'<b>Colours</b><span>{swatches}</span></div><p class="muted" style="margin-top:10mm">Each frame shows how a scene looks once '
                 f'everything in it has arrived; in the video it moves and is timed to the voice. Approve the mockup on the Mockup step, or write '
                 f'what to change and a new version is made. The video is produced only from an approved mockup.</p></section>')
        # the scenes flow from page to page, each kept whole, so short ones share a page and long ones get their own
        blocks = [_scene_block(s, names[i], seconds[i]) for i, s in enumerate(scenes)]
        pages = [cover, f'<section class="page">{"".join(blocks)}</section>']
        if rounds:
            pages.append('<section class="page"><div class="kicker">Changes asked for</div><h2>Earlier versions</h2><ol class="rounds">'
                         + "".join(f'<li><b>Version {r["version"]}:</b> {_e(r.get("notes"))}</li>' for r in rounds if r.get("notes")) + "</ol></section>")
        target = out / f"mockup-v{version}.pdf"
        _pdf(_doc(f"{data.get('title')} - mockup v{version}", "".join(pages), shape), target, temp)
    record.update(version=version, made=_now())
    record.pop("approved", None)
    raw["mockup"] = record
    _write(folder, raw)
    say(f"mockup    {target}")
    return target


def approve(folder: Path, version: int) -> dict:
    """The owner approved this version of the mockup: the video may be produced from the script as it now stands."""
    folder = Path(folder)
    data = _read(folder)
    record = data.get("mockup") if isinstance(data.get("mockup"), dict) else {}
    if not record.get("version") or int(version) != int(record["version"]):
        raise MockupError("That is not the latest mockup. Open the newest version and approve that one.")
    if not (folder / FOLDER / f"mockup-v{record['version']}.pdf").is_file():
        raise MockupError("Make the mockup first.")
    record["approved"] = fingerprint(data)
    record["approved_at"] = _now()
    data["mockup"] = record
    _write(folder, data)
    return state(folder, data)


def revise(folder: Path, notes: str, say=print, ask=None) -> Path:
    """The owner's comments on the latest mockup: the writer changes the script as asked, then the next version is
    drawn. The comments are kept with the version they were about."""
    folder = Path(folder)
    notes = " ".join(str(notes).split())[:2000]
    if not notes:
        raise MockupError("Write what you would like changed.")
    data = _read(folder)
    record = data.get("mockup") if isinstance(data.get("mockup"), dict) else {}
    if not record.get("version"):
        raise MockupError("Make the mockup first.")
    say("revise    the writer is changing the script as you asked")
    changed = writer.revise(data, notes, **({"ask": ask} if ask else {}))
    data = writer.apply_revision(data, changed)
    record = data.get("mockup") if isinstance(data.get("mockup"), dict) else record
    record.setdefault("rounds", []).append({"version": record["version"], "notes": notes, "at": _now(),
                                            **({"summary": changed["summary"]} if changed.get("summary") else {})})
    record.pop("approved", None)
    data["mockup"] = record
    _write(folder, data)
    if changed.get("summary"):
        say(f"revise    {changed['summary']}")
    return make(folder, say)
