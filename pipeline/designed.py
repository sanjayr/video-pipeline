"""Designed scenes: short animations drawn in code from a template and a few words.

The drawing is done by the Remotion project in `designed/` through one command
(`node designed/render.mjs job.json out.mp4`). Each format gets its own native layout,
so nothing is cropped. A designed scene costs nothing.
"""
import json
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
                 for field in design if field not in ("template", *required, *optional)]
    if template == "bullets" and not problems:
        items = design["items"]
        if not isinstance(items, list) or not 2 <= len(items) <= 5 or not all(isinstance(i, str) and i.strip() for i in items):
            problems.append("items must be 2 to 5 lines of text")
    return problems


def render(out: Path, design: dict, width: int, height: int, fps: int, seconds: float, brand: dict,
           logo: Path | None, language: str, project_dir: Path) -> None:
    props = {k: v for k, v in design.items() if k != "template"}
    if design["template"] == "screenshot":
        props["image"] = str((project_dir / design["image"]).resolve())
    job = out.with_name(out.stem + ".job.json")
    job.write_text(json.dumps({
        "template": design["template"], "props": props, "width": width, "height": height, "fps": fps,
        "seconds": seconds, "brand": brand, "logo": str(logo) if logo else None, "language": language,
    }, ensure_ascii=False), encoding="utf-8")
    try:
        result = subprocess.run(["node", str(ROOT / "designed" / "render.mjs"), str(job), str(out)],
                                cwd=ROOT / "designed", capture_output=True, text=True,
                                encoding="utf-8", errors="replace")
    finally:
        job.unlink(missing_ok=True)
    if result.returncode != 0 or not out.is_file():
        out.unlink(missing_ok=True)
        raise RuntimeError("could not draw the designed scene: " + (result.stderr or result.stdout).strip()[-300:])
