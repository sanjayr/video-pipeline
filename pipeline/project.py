"""Load and validate a project.yaml, and derive what the stages need from it."""
import json
import re
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator

from .settings import ROOT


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
        problems += [f"whatsapp_formats: {f} is not listed in formats"
                     for f in data.get("whatsapp_formats", []) if f not in data["formats"]]
        problems += [f"burned_captions: {f} is not listed in formats"
                     for f in data.get("burned_captions", []) if f not in data["formats"]]
    return problems


def load(project_dir: Path) -> dict:
    project_dir = Path(project_dir).resolve()
    path = project_dir / "project.yaml"
    if not path.is_file():
        raise ProjectError(f"No project.yaml in {project_dir}")
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    problems = problems_in(data)
    if problems:
        raise ProjectError("project.yaml is not valid:\n  " + "\n  ".join(problems))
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


def deliverable_name(project: dict, aspect: str, height: int, variant: str = "", ext: str = "mp4") -> str:
    """{product}_{cut}_v003_{aspect}_{lang}_{height}p[_variant].ext - generated, never typed."""
    parts = [project["product"], project["cut"], f"v{project['version']:03d}", aspect,
             project["language"], f"{height}p"]
    if variant:
        parts.append(variant)
    return "_".join(parts) + "." + ext


def caption_name(project: dict, ext: str) -> str:
    """Captions are the same for every aspect ratio: {product}_{cut}_v003_{lang}.srt"""
    return f"{project['product']}_{project['cut']}_v{project['version']:03d}_{project['language']}.{ext}"
