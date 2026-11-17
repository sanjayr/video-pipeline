"""Load and validate a project.yaml, and derive what the stages need from it."""
import json
import re
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator

from . import designed
from .settings import ROOT, brands_dir


class ProjectError(Exception):
    pass


def problems_in(data) -> list:
    """Everything wrong with a project file's contents, as readable messages."""
    schema = json.loads((ROOT / "schemas" / "project.schema.json").read_text(encoding="utf-8"))
    errors = sorted(Draft202012Validator(schema).iter_errors(data), key=lambda e: list(e.absolute_path))
    problems = ["/".join(str(p) for p in e.absolute_path) + ": " + e.message for e in errors]
    if not problems:
        ids = [s["id"] for s in data["scenes"]]
        problems += [f"scenes: duplicate id {i}" for i in sorted({i for i in ids if ids.count(i) > 1})]
        names = [c["name"] for c in data.get("characters", [])]
        problems += [f"characters: two characters are called {n}" for n in sorted({n for n in names if names.count(n) > 1})]
        problems += [f"scenes: {s['id']} casts {n}, who is not in the list of characters"
                     for s in data["scenes"] for n in s.get("cast", []) if n not in names]
        problems += [f"whatsapp_formats: {f} is not listed in formats"
                     for f in data.get("whatsapp_formats", []) if f not in data["formats"]]
        problems += [f"versions: {f} is not listed in formats" for f in data.get("versions", {}) if f not in data["formats"]]
        problems += [f"no_full: {f} is not listed in formats" for f in data.get("no_full", []) if f not in data["formats"]]
        problems += [f"no_full: {f} has no other size ticked, so its full-size file must be made"
                     for f in data.get("no_full", [])
                     if f in data["formats"] and f not in data.get("whatsapp_formats", []) and not data.get("versions", {}).get(f)]
        for scene in data["scenes"]:
            if "design" in scene["visual"]:
                problems += [f"scenes: {scene['id']} design: {p}" for p in designed.problems_in(scene["visual"]["design"])]
        problems += [f"burned_captions: {f} is not listed in formats"
                     for f in data.get("burned_captions", []) if f not in data["formats"]]
    return problems


def pronunciation_file() -> Path:
    """The dictionary shared by every video: written form -> spoken form. Kept beside the brand kits."""
    return brands_dir() / "pronunciation.yaml"


def shared_pronunciation() -> dict:
    path = pronunciation_file()
    words = yaml.safe_load(path.read_text(encoding="utf-8")) if path.is_file() else None
    return {str(k): str(v) for k, v in (words or {}).items()}


def load(project_dir: Path) -> dict:
    project_dir = Path(project_dir).resolve()
    path = project_dir / "project.yaml"
    if not path.is_file():
        raise ProjectError(f"No project.yaml in {project_dir}")
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    problems = problems_in(data)
    if problems:
        raise ProjectError("project.yaml is not valid:\n  " + "\n  ".join(problems))
    # The shared dictionary applies to every video; a video's own entry for the same word wins.
    shared = shared_pronunciation()
    if shared:
        data["pronunciation"] = {**shared, **data.get("pronunciation", {})}
    if data.get("brand_kit"):
        kit_dir = brands_dir() / data["brand_kit"]
        if not (kit_dir / "brand.yaml").is_file():
            raise ProjectError("project.yaml is not valid:" + chr(10) + f"  brand_kit: no brand kit called {data['brand_kit']}")
        kit = yaml.safe_load((kit_dir / "brand.yaml").read_text(encoding="utf-8"))
        # The kit supplies defaults; anything the project sets itself wins.
        if "logo" not in data and kit.get("logo"):
            data["logo"] = str(kit_dir / kit["logo"])
        data["brand"] = {**kit.get("colours", {}), **data.get("brand", {})}
        if "end_card" not in data and kit.get("end_card", {}).get("headline"):
            data["end_card"] = kit["end_card"]
    for scene in data["scenes"]:
        image = scene["visual"].get("design", {}).get("image")
        if image and not (project_dir / image).is_file():
            raise ProjectError("project.yaml is not valid:" + chr(10) + f"  scene {scene['id']}: file not found: {image}")
        if "still" in scene["visual"] and not (project_dir / scene["visual"]["still"]).is_file():
            raise ProjectError("project.yaml is not valid:" + chr(10)
                               + f"  scene {scene['id']}: file not found: {scene['visual']['still']}")
        if "file" in scene["visual"] and not (project_dir / scene["visual"]["file"]).is_file():
            raise ProjectError("project.yaml is not valid:" + chr(10)
                               + f"  scene {scene['id']}: file not found: {scene['visual']['file']}")
    if data.get("music") and not (project_dir / data["music"]["file"]).is_file():
        raise ProjectError("project.yaml is not valid:" + chr(10) + f"  music: file not found: {data['music']['file']}")
    if data.get("logo") and not (project_dir / data["logo"]).is_file():
        raise ProjectError("project.yaml is not valid:" + chr(10) + f"  logo: file not found: {data['logo']}")
    data["_dir"] = project_dir
    return data


def spoken_text(scene: dict, pronunciation: dict) -> str:
    """Text sent to the voice provider: explicit tts_text, else narration with respellings."""
    if "tts_text" in scene:
        return scene["tts_text"]
    text = scene["narration"]
    for written, spoken in pronunciation.items():
        text = re.sub(rf"(?<!\w){re.escape(written)}(?!\w)", spoken, text)
    return text


DIRECTION = [("camera", "Camera"), ("movement", "Camera movement"), ("lighting", "Lighting"),
             ("environment", "Setting"), ("characters", "People")]


def picture_prompt(scene: dict) -> str:
    """Text sent to the picture provider: the description, then any storyboard direction.
    A scene without direction sends exactly its description, as before."""
    direction = scene.get("direction", {})
    extra = [f"{label}: {direction[key].strip().rstrip('.')}." for key, label in DIRECTION if direction.get(key, "").strip()]
    return " ".join([scene["visual"]["prompt"].strip(), *extra]) if extra else scene["visual"]["prompt"]


def picture_aspect(project: dict) -> str:
    """The shape AI pictures are made in: wide when the video has a wide format, otherwise tall."""
    return "16:9" if "16x9" in project["formats"] or "9x16" not in project["formats"] else "9:16"


def still_request(project: dict, scene: dict, settings: dict, take: int) -> dict:
    """What is asked of Google Flow for one scene's still image."""
    flow = settings["providers"]["flow"]
    request = {"provider": "flow", "model": flow["image_model"], "scene": scene["id"],
               "prompt": f"{picture_prompt(scene)} {flow['image_style']}".strip(),
               "aspect": picture_aspect(project), "take": take}
    if scene.get("cast"):  # only when someone is cast, so images of other scenes stay valid
        request["cast"] = list(scene["cast"])
    return request


def character_request(character: dict) -> dict:
    """What is asked of Google Flow to make one character: a front-view portrait, then a turnaround sheet of
    the same person, both from one description so they match."""
    described = character["description"].strip().rstrip(".") + "."
    return {"provider": "flow", "name": character["name"],
            "prompt": f"{described} Full body, front view, neutral standing pose, neutral expression, plain white background.",
            "body": ("Same character as the attached portrait: keep the face, colours, proportions and outfit exactly, "
                     "add or change nothing. Character turnaround sheet: front view, three-quarter view, side profile, "
                     f"back view, same scale, all views fully consistent. {described} Neutral standing pose, arms slightly "
                     "away from the body, neutral expression, plain white background, even lighting, no text or labels.")}


def _first_sentence(text: str, limit: int) -> str:
    """The opening sentence of a line, cut at a word if it is longer than `limit` characters."""
    sentence = re.split(r"(?<=[.!?।])\s+", text.strip())[0].rstrip(".।")
    if len(sentence) <= limit:
        return sentence
    return sentence[:limit].rsplit(" ", 1)[0].rstrip(",;:") + "…"


def thumbnail_texts(project: dict, count: int = 5) -> list:
    """Headline and call to action for each sample thumbnail: [{"headline", "cta"}] * count.
    The project's own texts come first; the rest are taken from the title, end card and narration."""
    card = project.get("end_card") or {}
    scenes = project["scenes"]
    last = _first_sentence(scenes[-1]["narration"], 40)
    cta = card.get("cta") or (last if len(scenes) > 1 and not last.endswith("…") else "")
    candidates = [project["title"], card.get("headline"), _first_sentence(scenes[0]["narration"], 60),
                  card.get("subline"), _first_sentence(scenes[len(scenes) // 2]["narration"], 60),
                  _first_sentence(scenes[-1]["narration"], 60)]
    headlines = list(dict.fromkeys(c.strip() for c in candidates if c and c.strip() and c.strip() != cta))
    texts = [{"headline": t["headline"], "cta": t.get("cta", cta)} for t in project.get("thumbnail", {}).get("texts", [])]
    at = 0
    while len(texts) < count:
        texts.append({"headline": headlines[at % len(headlines)], "cta": cta})
        at += 1
    return texts[:count]


def thumbnail_name(project: dict, number: int) -> str:
    """{product}_{cut}_v003_{lang}_thumb2.jpg"""
    return f"{project['product']}_{project['cut']}_v{project['version']:03d}_{language_label(project)}_thumb{number}.jpg"


def language_label(project: dict) -> str:
    """Language as used in file names and release tags: hi-IN, or hi-IN-mix for Hinglish-style narration."""
    return project["language"] + ("-mix" if project.get("english_mix") else "")


def deliverable_name(project: dict, aspect: str, height: int, variant: str = "", ext: str = "mp4") -> str:
    """{product}_{cut}_v003_{aspect}_{lang}_{height}p[_variant].ext - generated, never typed."""
    parts = [project["product"], project["cut"], f"v{project['version']:03d}", aspect,
             language_label(project), f"{height}p"]
    if variant:
        parts.append(variant)
    return "_".join(parts) + "." + ext


def caption_name(project: dict, ext: str) -> str:
    """Captions are the same for every aspect ratio: {product}_{cut}_v003_{lang}.srt"""
    return f"{project['product']}_{project['cut']}_v{project['version']:03d}_{language_label(project)}.{ext}"
