"""The animation techniques the studio knows, and which of them each scene of a film gets.

A technique is a page in designed/skills/ (`<id>.md`: when to use it, its tools in the kit, its rules) and, for
most, a finished scene beside it (`<id>.tsx`) that shows it done. The film's director chooses one or two for each
scene when the direction is written (the "Techniques" heading of film/DIRECTION.md, which the owner may edit);
a scene the direction does not cover is given techniques from the words of its script. The scene's animator is
then told to read only those pages. Adding a technique is adding its page: nothing else lists them.
"""
import re
import shutil
from pathlib import Path

from .settings import ROOT

FOLDER = ROOT / "designed" / "skills"
MOST = 2  # techniques for one scene: more than two and a scene is a showreel, not a shot


def catalogue() -> list:
    """Every technique: [{"id", "name", "when", "kinds", "words", "example"}], in the order of their ids."""
    found = []
    for page in sorted(FOLDER.glob("*.md")):
        text = page.read_text(encoding="utf-8")
        if not text.startswith("---"):
            continue
        head = dict(line.split(":", 1) for line in text.split("---", 2)[1].strip().splitlines() if ":" in line)
        head = {key.strip(): value.strip() for key, value in head.items()}
        found.append({"id": page.stem, "name": head.get("name", page.stem), "when": head.get("when", ""),
                      "kinds": [k.strip() for k in head.get("kinds", "explainer").split(",") if k.strip()],
                      "words": [w.strip().lower() for w in head.get("words", "").split(",") if w.strip()],
                      "example": head.get("example", "")})
    return found


def listing() -> str:
    """The techniques as the director is shown them: one line each, its id, the kinds of film it suits and when."""
    return "\n".join(f"- `{skill['id']}` ({', '.join(skill['kinds'])}): {skill['when']}" for skill in catalogue())


def kind_of(direction: str) -> str:
    """The film's kind as its direction states it ("advert" or "explainer"; a film without one is an explainer)."""
    return "advert" if re.search(r"^\s*Kind:\s*advert", direction or "", re.I | re.M) else "explainer"


def _words(scene: dict) -> str:
    plan, visual = scene.get("plan") or {}, scene.get("visual") or {}
    design = visual.get("design") or {}
    parts = [scene.get("narration"), plan.get("title"), plan.get("prompt"), plan.get("purpose"), visual.get("prompt"),
             design.get("headline"), design.get("heading"), design.get("value"), design.get("label"), *(design.get("items") or [])]
    return " ".join(str(part) for part in parts if part).lower()


def guess(scene: dict, kind: str = "explainer") -> list:
    """Techniques for a scene from the words of its script alone: those whose signal words appear most, at most
    two, only ones that suit the film's kind. A scene with a picture gets `photo`; an advert with nothing else
    gets `type`."""
    text = _words(scene)
    scores = {}
    for skill in catalogue():
        if kind not in skill["kinds"]:
            continue
        hits = sum(1 for word in skill["words"] if re.search(r"(?<![a-z])" + re.escape(word) + (r"(?![a-z])" if word[-1].isalpha() else ""), text))
        if skill["id"] == "charts" and len(re.findall(r"\d+(?:\.\d+)?\s*(?:%|percent|crore|lakh|million|billion)", text)) >= 2:
            hits += 2  # two figures in one scene is a chart whatever the other words are
        if hits:
            scores[skill["id"]] = hits
    visual = scene.get("visual") or {}
    if (visual.get("backdrop") or visual.get("still")) and any(s["id"] == "photo" for s in catalogue()):
        scores["photo"] = 99
    picked = sorted(scores, key=lambda name: (-scores[name], name))[:MOST]
    known = {skill["id"] for skill in catalogue()}
    return picked or (["type"] if kind == "advert" and "type" in known else [])


def chosen(direction: str, data: dict) -> dict:
    """{scene id: [technique ids]} for every scene of a film: the director's choice under "Techniques" in the
    film's direction where it names the scene, otherwise the guess from the scene's own words."""
    known = {skill["id"]: skill for skill in catalogue()}
    kind = kind_of(direction)
    stated = {}
    section = re.search(r"^#{2,3}\s*Techniques\s*$(.*?)(?=^#{2,3}\s|\Z)", direction or "", re.S | re.M)
    if section:
        for line in section.group(1).splitlines():
            row = re.match(r"\s*[-*]?\s*`?(s\d{2,3})`?\s*[:\-]\s*(.+)", line)
            if row:
                names = [name for name in re.findall(r"[a-z][a-z-]*", row.group(2).lower()) if name in known]
                stated[row.group(1)] = list(dict.fromkeys(names))[:MOST]
    found, before = {}, None
    for scene in data.get("scenes", []):
        picked = stated.get(scene["id"]) or guess(scene, kind)
        # variety: a scene does not lead with the technique the scene before it led with, when it has another
        if len(picked) > 1 and picked[0] == before and picked[0] != "sketch":
            picked = picked[::-1]
        if len(picked) > 1 and picked[0] == "light":  # light is the surface under another technique, never the lead
            picked = picked[::-1]
        found[scene["id"]] = picked
        before = picked[0] if picked else None
    return found


def names(ids: list) -> list:
    """The techniques' names for people, in the order given."""
    known = {skill["id"]: skill["name"] for skill in catalogue()}
    return [known[one] for one in ids if one in known]


def give(work: Path) -> None:
    """Put the technique pages and their finished scenes in the workspace's skills/ folder, to be read, never
    built. Their import of the kit is rewritten to the one a scene in the workspace uses."""
    target = Path(work) / "skills"
    shutil.rmtree(target, ignore_errors=True)
    if not FOLDER.is_dir():
        return
    target.mkdir(parents=True)
    for file in sorted(FOLDER.iterdir()):
        if file.suffix in (".md", ".tsx"):
            (target / file.name).write_text(file.read_text(encoding="utf-8").replace('"../src/kit"', '"../../src/kit"'),
                                            encoding="utf-8", newline="\n")
