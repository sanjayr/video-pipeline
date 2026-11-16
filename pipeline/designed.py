"""Designed scenes: short animations drawn in code from a template and a few words.

The drawing is done by the Remotion project in `designed/` through one command
(`node designed/render.mjs job.json out.mp4`). Each format gets its own native layout,
so nothing is cropped. A designed scene costs nothing.
"""
import json
import re
import subprocess
from pathlib import Path

from .settings import ROOT

# template -> (required fields, optional fields)
TEMPLATES = {
    "title": (["headline"], ["subline"]),
    "bullets": (["heading", "items"], []),
    "stat": (["value", "label"], ["note"]),
    "screenshot": (["image"], ["caption"]),
}


def problems_in(design: dict) -> list:
    """What is wrong with one scene's design, in plain words."""
    template = design.get("template")
    if template not in TEMPLATES:
        return [f"unknown design '{template}'"]
    required, optional = TEMPLATES[template]
    problems = [f"{field} is missing" for field in required if not design.get(field)]
    problems += [f"{field} is not used by the {template} design"
                 for field in design if field not in ("template", "code", *required, *optional)]
    if "code" in design and not re.fullmatch(r"film/s\d{2,3}\.tsx", str(design["code"])):
        problems.append("code must be the scene's own file, such as film/s01.tsx")
    if template == "bullets" and not problems:
        items = design["items"]
        if not isinstance(items, list) or not 2 <= len(items) <= 5 or not all(isinstance(i, str) and i.strip() for i in items):
            problems.append("items must be 2 to 5 lines of text")
    return problems


def coded(design: dict, project_dir: Path) -> bool:
    """True when the scene has its own animation code and the file is there."""
    return bool(design.get("code")) and (Path(project_dir) / design["code"]).is_file()


def render(out: Path, design: dict, width: int, height: int, fps: int, seconds: float, brand: dict,
           logo: Path | None, language: str, project_dir: Path) -> None:
    props = {k: v for k, v in design.items() if k not in ("template", "code")}
    if design["template"] == "screenshot":
        props["image"] = str((project_dir / design["image"]).resolve())
    job = out.with_name(out.stem + ".job.json")
    request = {"template": design["template"], "props": props, "width": width, "height": height, "fps": fps,
               "seconds": seconds, "brand": brand, "logo": str(logo) if logo else None, "language": language}
    if coded(design, project_dir):  # written for this video by Claude Code: drawn from the film's own code
        from . import film
        request.update(template="coded", props={"scene": Path(design["code"]).stem},
                       film=str(film.sync(project_dir, brand, language)))
    job.write_text(json.dumps(request, ensure_ascii=False), encoding="utf-8")
    try:
        result = subprocess.run(["node", str(ROOT / "designed" / "render.mjs"), str(job), str(out)],
                                cwd=ROOT / "designed", capture_output=True, text=True,
                                encoding="utf-8", errors="replace")
    finally:
        job.unlink(missing_ok=True)
    if result.returncode != 0 or not out.is_file():
        out.unlink(missing_ok=True)
        raise RuntimeError("could not draw the designed scene: " + (result.stderr or result.stdout).strip()[-300:])
