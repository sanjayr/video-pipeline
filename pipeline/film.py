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

from .settings import ROOT, cache_dir, load_settings
from .writer import CHARS_PER_SECOND, PLAN, WriterError

DESIGNED = ROOT / "designed"
FILMS = DESIGNED / "films"
PICTURES = {".png", ".jpg", ".jpeg", ".webp", ".svg"}
CHECK = "node ../../check.mjs"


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
                                         "voice": voice_times(project_dir, data)}, indent=1))
    lines = ['import { registerRoot } from "remotion"', "", 'import { filmRoot } from "../../src/Film"',
             'import about from "./film.json"']
    lines += [f'import {scene.upper()} from "./{scene}"' for scene in scenes]
    lines += ["", "registerRoot(filmRoot({ scenes: { " + ", ".join(f"{s}: {s.upper()}" for s in scenes)
              + " }, planned: about.planned, look: about.look, voice: about.voice }))", ""]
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
        spoken = (data.get("_voice") or {}).get(scene["id"])
        if spoken:
            lines.append("- When each word is spoken (seconds): " + " ".join(f"{word['w']}@{word['s']:.1f}" for word in spoken))
        lines += [f"- {label}: {detail[field]}" for field, label in (
            ("purpose", "Purpose"), ("prompt", "What the picture shows"), ("progression", "How it develops"),
            ("shot_type", "Shot"), ("camera_angle", "Camera angle"), ("composition", "Composition"),
            ("movement", "Camera movement (move the whole picture this way, slowly: a push-in is a gentle scale-up, "
                         "a pan a sideways drift, a tilt a vertical one; \"static\" means none)"),
            ("lower_third", "Lower third")) if detail.get(field)]
        lines.append("")
    return "\n".join(lines)


TASK = """You are the motion designer of a short marketing video. Animate ONE scene: {scene}.

Start by reading KIT.md (the rules and the tools) and BRIEF.md (the video and every scene). Then read the other
sNN.tsx files in this folder, if there are any, so this scene matches them.

{work}

Then check it exactly as KIT.md says: run `{check} . {scene}`, open the four pictures in _check/ with Read, and fix
what is wrong (two rounds of fixes at most). Work only inside this folder. Do not create any file other than
{scene}.tsx and, if several scenes need the same piece, shared.tsx. Do not change other scenes.

When the scene is right, reply with one line saying what the scene shows."""

REVIEW = """You are the design director of a film studio known for international corporate and product films. A motion
designer has just finished scene {scene} of a film. Judge it as the client's creative director would on first
sight. Do not edit any file.

Read KIT.md (the studio's standard), then the scene's part of BRIEF.md, then {scene}.tsx, then open all six
pictures in _check/ whose names start with {scene}- (wide and tall stage; early, middle and end of the scene).

Look for what makes a film look amateur:
- no single large hero in a shot; small things floating in an empty frame; nothing aligned
- boxes, cards, pills, tiles or icons standing in for a picture; rows of identical cards
- heavy type everywhere; more than three sizes of type; long text on screen
- the three moments showing one layout with more things on it, instead of different shots
- the tall stage squeezed from the wide one, or its lower part left empty
- anything cut off, overlapping, in the keep-clear areas, or too small to read on a phone
- words or numbers that are not in BRIEF.md

If the scene meets the standard, reply with the single word PASS.
Otherwise reply with at most six notes, most important first, one line each, each saying where, what is wrong
and the exact change to make. No praise, no score, nothing else."""

DIRECTED = """{scene}.tsx exists. The studio's design director reviewed its pictures and asked for these changes:

{note}

Make every one of them. Keep what was not mentioned. The scene still lasts {seconds} seconds."""

FIRST = "Write {scene}.tsx. It lasts {seconds} seconds. Make it a scene a viewer remembers: build the real thing the narration talks about and make it move."
CHANGE = """{scene}.tsx already exists and the owner has watched it. They asked for this change:

{note}

Make that change and nothing else: keep everything they did not mention exactly as it is."""
REPAIR = """{scene}.tsx exists but could not be drawn. The check reported:

{error}

Fix it."""


def run_agent(prompt: str, cwd: Path, say, model: str, minutes: int) -> str:
    """Claude Code as an agent in `cwd`: it may read and write files there and run the still-picture check.
    Says what it is doing as it goes; returns its last words."""
    claude = shutil.which("claude")
    if not claude:
        raise WriterError("Claude Code is not installed on this computer.")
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
                        say(f"claude    {block.get('name', '').lower():5} {what}")
            elif event.get("type") == "result":
                last, cost = str(event.get("result") or ""), event.get("total_cost_usd")
                if event.get("is_error"):
                    raise WriterError("Claude Code stopped with an error: " + last[-300:])
        process.wait()
    finally:
        timer.cancel()
        if process.poll() is None:
            process.kill()
    if late:
        raise WriterError(f"Claude Code took longer than {minutes} minutes and was stopped.")
    if cost is None and process.returncode != 0:
        raise WriterError("Claude Code did not finish: " + ("".join(errors).strip()[-300:] or "no reason given"))
    if cost is not None:
        say(f"claude    done  (worth about ${cost:.2f} of Claude usage)")
    return last.strip()


def check(work: Path, scene_id: str) -> str:
    """Draw the scene's still pictures. Returns "" when they were drawn, otherwise what went wrong."""
    result = subprocess.run(["node", str(DESIGNED / "check.mjs"), str(work), scene_id], cwd=DESIGNED,
                            capture_output=True, text=True, encoding="utf-8", errors="replace")
    return "" if result.returncode == 0 else (result.stderr or result.stdout).strip()[-1500:] or "the check failed"


def preview(project_dir: Path, scene_id: str, brand: dict, language: str, seconds: float, say=print) -> None:
    """Small clips of one coded scene, wide and tall, to watch on the website before the video is built."""
    project_dir = Path(project_dir).resolve()
    work = sync(project_dir, brand, language)
    out = project_dir / "film" / "preview"
    out.mkdir(parents=True, exist_ok=True)
    for shape, (width, height) in {"wide": (960, 540), "tall": (540, 960)}.items():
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
        source.write_text("export default function Scene() {\n  return null\n}\n", encoding="utf-8")  # a place in the film
    work = sync(project_dir, brand, data["language"])
    if before is None or not note.strip():  # new, or being written again from nothing
        (work / f"{scene_id}.tsx").unlink(missing_ok=True)  # the agent writes it; the page that ties scenes together already names it
    shutil.copyfile(DESIGNED / "KIT.md", work / "KIT.md")
    pictures = sorted(p.name for p in (work / "public").iterdir()) if (work / "public").is_dir() else []
    planned = {s["id"]: about["planned"].get(s["id"]) or planned_seconds(project_dir, s) for s in data["scenes"]}
    _put(work / "BRIEF.md", brief({**data, "_look": look_of(project_dir, data), "_voice": voice_times(project_dir, data)},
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
        say(f"animate   {scene_id}  Claude Code is {'changing' if note.strip() else 'writing'} the scene ({seconds} s)")
        work_text = (CHANGE.format(scene=scene_id, note=note.strip()) if note.strip()
                     else FIRST.format(scene=scene_id, seconds=seconds))
        said = agent(TASK.format(scene=scene_id, work=work_text, check=CHECK), work, say, model, minutes)
        problem = "it wrote no scene" if not written.is_file() else check(work, scene_id)
        if problem and written.is_file():
            say(f"animate   {scene_id}  the scene could not be drawn; asking Claude Code to fix it")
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
                say(f"animate   {scene_id}  the review asked for changes; Claude Code is making them")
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
