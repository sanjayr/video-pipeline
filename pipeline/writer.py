"""Draft a video script from a short brief, using Claude Code on this computer.

Claude writes; the result is checked against the same rules as any project file before
it reaches the form. Nothing is generated or spent on voice or video here.
"""
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

import yaml

from jsonschema import Draft202012Validator

from .settings import cache_dir

CHARS_PER_SECOND = 14  # comfortable narration pace

SCRIPT_SCHEMA = {
    "type": "object", "additionalProperties": False, "required": ["title", "scenes"],
    "properties": {
        "title": {"type": "string", "minLength": 1},
        "scenes": {"type": "array", "minItems": 1, "maxItems": 40, "items": {
            "type": "object", "additionalProperties": False, "required": ["narration", "visual"],
            "properties": {"narration": {"type": "string", "minLength": 1},
                           "spoken": {"type": "string", "minLength": 1},
                           "visual": {"type": "string", "minLength": 1}}}},
        "pronunciation": {"type": "object", "additionalProperties": {"type": "string"}},
    },
}

PROMPT = """You are writing the script for a short marketing video. Reply with ONE JSON object and nothing else: no code fence, no commentary. Do not use any tools.

Brief from the user:
{brief}

Requirements:
- Narration language: {language_name} ({language}). {script_rule}
- Total narration length: about {chars} characters, so it takes about {seconds} seconds to speak. Stay within 15 percent.
- Split it into {scene_count} scenes, each one or two short spoken sentences. Open with a hook, end with a clear call to action.
- Write the way people speak. No stage directions, no emoji, no hashtags. Use only facts given in the brief; do not invent statistics, customer names or claims.
- "visual": one sentence in English describing what the viewer sees in that scene, concrete enough for an AI video model or an editor. No on-screen text, no logos, no speaking people.
{spoken_rule}- "pronunciation": optional. For abbreviations or brand names a text-to-speech voice may misread, map the written form to how it should be spoken (for example "GST": "G S T"). Leave it out if none are needed.

JSON shape:
{{"title": "...", "scenes": [{{"narration": "...", "visual": "..."}}], "pronunciation": {{"WRITTEN": "spoken"}}}}
"""


class WriterError(Exception):
    pass


def _ask_claude(prompt: str) -> str:
    claude = shutil.which("claude")
    if not claude:
        raise WriterError("Claude Code is not installed on this computer.")
    cache_dir().mkdir(parents=True, exist_ok=True)
    env = {k: v for k, v in os.environ.items() if not k.startswith("CLAUDE")}  # run as a fresh session
    with tempfile.TemporaryDirectory(prefix="writer-", dir=cache_dir()) as folder:  # an empty folder: nothing to read
        try:
            result = subprocess.run([claude, "-p", "--output-format", "text", "--model", "sonnet"],
                                    input=prompt, cwd=folder, env=env, capture_output=True, text=True,
                                    encoding="utf-8", errors="replace", timeout=240)
        except subprocess.TimeoutExpired:
            raise WriterError("Claude took too long to answer. Try again.") from None
    if result.returncode != 0:
        raise WriterError("Claude Code could not write the script: " + (result.stderr or result.stdout).strip()[-300:])
    return result.stdout


def _parse(answer: str) -> dict:
    start, end = answer.find("{"), answer.rfind("}")
    if start < 0 or end <= start:
        raise WriterError("Claude did not return a script. Try again.")
    try:
        data = json.loads(answer[start:end + 1])
    except json.JSONDecodeError:
        raise WriterError("Claude returned a script that could not be read. Try again.") from None
    problems = [e.message for e in Draft202012Validator(SCRIPT_SCHEMA).iter_errors(data)]
    if problems:
        raise WriterError("Claude's script was not in the expected form: " + "; ".join(problems[:3]))
    return data


MIX_NAMES = {"hi-IN": "Hinglish", "kn-IN": "Kanglish", "ta-IN": "Tanglish", "te-IN": "Tenglish",
             "ml-IN": "Manglish", "mr-IN": "Minglish", "bn-IN": "Benglish", "gu-IN": "Gujlish", "pa-IN": "Punglish"}


def language_rule(language: str, language_name: str, mixed: bool) -> str:
    """How the narration should be written, for the prompts."""
    if language == "en-IN":
        return "Write in natural Indian English."
    if mixed:
        return (f"Write in {MIX_NAMES.get(language, language_name + ' mixed with English')}: everyday {language_name} "
                f"mixed naturally with common English words, the way urban Indians actually speak. Write it all in "
                f"Latin (English) letters, the way people type it in chat. Do not translate English words that "
                f"people normally say in English.")
    return (f"Write {language_name} in its own script; keep English brand names and abbreviations in Latin letters. "
            "Do not romanise.")


def spoken_rule(language_name: str) -> str:
    """Extra instruction for mixed-language scripts: the voice engine needs native script."""
    return (f'- "spoken": the SAME sentence as "narration", word for word, but with every {language_name} word '
            f"written in {language_name}'s own script and every English word left in Latin letters. A "
            f'text-to-speech voice reads this, so do not romanise {language_name} here. Required for every scene.\n')


def draft(brief: str, language: str, language_name: str, seconds: int, ask=_ask_claude, mixed: bool = False) -> dict:
    """Returns {"title", "scenes": [{"id", "narration", "visual": {"prompt"}}], "pronunciation"}."""
    if not brief.strip():
        raise WriterError("Describe the video first.")
    seconds = max(10, min(int(seconds), 240))
    script_rule = language_rule(language, language_name, mixed)
    mixed = mixed and language != "en-IN"
    prompt = PROMPT.format(brief=brief.strip(), language=language, language_name=language_name,
                           spoken_rule=spoken_rule(language_name) if mixed else "",
                           script_rule=script_rule, seconds=seconds, chars=seconds * CHARS_PER_SECOND,
                           scene_count=max(2, round(seconds / 6)))
    data = _parse(ask(prompt))
    if mixed and not all(s.get("spoken") for s in data["scenes"]):
        raise WriterError("Claude left out the voice text for some scenes. Try again.")
    return {
        "title": data["title"],
        "scenes": [{"id": f"s{i:02d}", "narration": s["narration"].strip(),
                    **({"tts_text": s["spoken"].strip()} if mixed else {}),
                    "visual": {"prompt": s["visual"].strip()}}
                   for i, s in enumerate(data["scenes"], 1)],
        "pronunciation": data.get("pronunciation", {}),
    }


TRANSLATE_PROMPT = """Translate the narration of a short marketing video into {language_name} ({language}). Reply with ONE JSON object and nothing else: no code fence, no commentary. Do not use any tools.

Rules:
- Natural spoken {language_name}, the way a professional voice-over artist in India would say it. Not word-for-word.
- {rule} Keep brand names, product names, email addresses, web addresses and common English abbreviations (CRM, GST, WhatsApp) in Latin letters.
- Keep each line about as long to speak as the original, and keep the same number of lines in the same order.
- Do not add or drop facts.

Lines to translate (JSON array):
{lines}

{spoken_rule}JSON shape: {{"narrations": ["...", "..."]{spoken_shape}}}
"""


def translate(narrations: list, language: str, language_name: str, ask=_ask_claude, mixed: bool = False) -> list:
    answer = ask(TRANSLATE_PROMPT.format(language=language, language_name=language_name,
                                         rule=language_rule(language, language_name, mixed),
                                         spoken_rule=('Also return "spoken": one entry per line, in the same order. '
                                                      + spoken_rule(language_name)[len('- "spoken": '):]) if mixed else "",
                                         spoken_shape=', "spoken": ["...", "..."]' if mixed else "",
                                         lines=json.dumps(narrations, ensure_ascii=False, indent=1)))
    start, end = answer.find("{"), answer.rfind("}")
    try:
        reply = json.loads(answer[start:end + 1])
        lines, spoken = reply["narrations"], reply.get("spoken") if mixed else None
    except (json.JSONDecodeError, KeyError, TypeError):
        raise WriterError("Claude returned a translation that could not be read. Try again.") from None
    for group in (lines, spoken) if mixed else (lines,):
        if not isinstance(group, list) or len(group) != len(narrations) \
                or not all(isinstance(line, str) and line.strip() for line in group):
            raise WriterError("Claude's translation did not match the scenes one for one. Try again.")
    return [line.strip() for line in lines], [line.strip() for line in spoken] if mixed else None


def language_version(project_dir: Path, language: str, language_name: str, ask=_ask_claude,
                     mixed: bool = False) -> Path:
    """Create a sibling project in another language: same pictures, brand and settings,
    translated narration. Returns the new project folder."""
    project_dir = Path(project_dir)
    data = yaml.safe_load((project_dir / "project.yaml").read_text(encoding="utf-8"))
    mixed = mixed and language != "en-IN"
    if language == data["language"] and mixed == bool(data.get("english_mix")):
        raise WriterError("That is the language this video is already in.")
    label = MIX_NAMES.get(language, language_name + " mixed with English") if mixed else language_name
    target = project_dir.parent / f"{data['product']}-{data['cut']}-{language.lower()}{'-mix' if mixed else ''}"
    if target.exists():
        raise WriterError(f"A {label} version already exists. Open it from Projects.")
    lines, spoken = translate([scene["narration"] for scene in data["scenes"]], language, language_name, ask, mixed)
    for i, (scene, line) in enumerate(zip(data["scenes"], lines)):
        scene["narration"] = line
        scene.pop("tts_text", None)       # spoken overrides were for the old language
        if spoken:
            scene["tts_text"] = spoken[i]  # native-script text for the voice; captions stay in Latin letters
        scene.pop("voice_take", None)
    data["language"] = language
    data.pop("english_mix", None)
    if mixed:
        data["english_mix"] = True
    data["version"] = 1
    data["title"] = f"{data['title']} ({label})"
    data["voice"].get("params", {}).pop("speaker", None)   # speakers are language-specific
    if not data["voice"].get("params"):
        data["voice"].pop("params", None)
    target.mkdir(parents=True)
    if (project_dir / "assets").is_dir():
        shutil.copytree(project_dir / "assets", target / "assets")
    (target / "project.yaml").write_text(yaml.safe_dump(data, sort_keys=False, allow_unicode=True, width=1000),
                                         encoding="utf-8", newline="\n")
    return target


_SCENE = re.compile(r"^scene\s*(\d+)\b\W*(.*)$", re.I)
_FIELD = re.compile(r"^(narration|narrator|voice[- ]?over|vo|script|dialogue|visuals?|visual guide|image|shot|picture)\s*[:\-–—]\s*(.*)$", re.I)
_CHARACTER = re.compile(r"^characters?\s*[:\-–—]\s*([^|:–—]+?)\s*[|:–—]\s*(.+)$", re.I)
_TITLE = re.compile(r"^title\s*[:\-–—]\s*(.+)$", re.I)


def read_scenes(text: str) -> dict | None:
    """Scenes laid out the way the studio's NotebookLM prompt asks for them, read without any guessing:

        Title: ...
        Character: NAME | what they look like
        Scene 1
        Narration: ...
        Visual: ...

    Markdown decoration, "Voiceover:" for "Narration:" and a table with one scene per row are all accepted.
    Returns None when the text is not laid out like this, or a scene has no narration."""
    title, characters, scenes, field = "", [], [], None
    for raw in text.splitlines():
        line = re.sub(r"[*_`#>]+", "", raw).strip().lstrip("-•· ").strip()
        if not line:
            continue
        cells = [cell.strip() for cell in line.strip("|").split("|")] if line.startswith("|") or line.count("|") >= 2 else []
        if len(cells) >= 3 and re.fullmatch(r"(scene\s*)?\d+", cells[0], re.I):  # a table row: number, narration, visual
            scenes.append({"narration": cells[1], "visual": cells[2]})
            field = None
        elif match := _TITLE.match(line):
            title = match.group(1).strip()
        elif match := _CHARACTER.match(line):
            characters.append({"name": match.group(1).strip(), "description": match.group(2).strip()})
        elif match := _SCENE.match(line):
            scenes.append({"narration": "", "visual": ""})
            field = None
            line = match.group(2).strip()  # "Scene 1: Narration: ..." on one line
            if inner := _FIELD.match(line):
                field = "visual" if inner.group(1).lower().startswith(("visual", "image", "shot", "picture")) else "narration"
                scenes[-1][field] = inner.group(2).strip()
        elif scenes and (match := _FIELD.match(line)):
            field = "visual" if match.group(1).lower().startswith(("visual", "image", "shot", "picture")) else "narration"
            scenes[-1][field] = (scenes[-1][field] + " " + match.group(2)).strip()
        elif scenes and field:  # a sentence carried on to the next line
            scenes[-1][field] += " " + line
    if not scenes or not all(scene["narration"].strip(' "“”') for scene in scenes):
        return None
    return {"title": title, "characters": characters,
            "scenes": [{"narration": s["narration"].strip(' "“”'), "visual": s["visual"].strip()} for s in scenes]}


IMPORT_PROMPT = """Below is a script or scene plan for a short video, copied from another tool (for example Google NotebookLM). Turn it into ONE JSON object and nothing else: no code fence, no commentary. Do not use any tools.

Rules:
- One entry per scene, in order. "narration" is what is spoken in that scene, copied word for word in its original language and script; do not translate, shorten or improve it. Leave out stage directions, timings and speaker labels.
- "visual" is one sentence in English describing what the viewer sees, taken from the text. If the text gives none for a scene, write a plain, concrete one that fits its narration.
- "characters": recurring people, each with a short NAME in capital Latin letters and a description of how they look, only if the text describes them. Otherwise an empty list.
- "title": the video's title if the text has one, otherwise a short one.
- If the text contains no script at all, reply {{"title": "", "scenes": [], "characters": []}}.

JSON shape: {{"title": "...", "characters": [{{"name": "ASHA", "description": "..."}}], "scenes": [{{"narration": "...", "visual": "..."}}]}}

The text:
{text}
"""


def import_scenes(text: str, ask=_ask_claude) -> dict:
    """Scenes pasted from another tool, as a draft script. Text in the studio's own layout is read directly;
    anything else is sorted out by Claude Code. Returns the same shape as `draft`, plus "characters" and
    "how" ("read" or "claude")."""
    if not text.strip():
        raise WriterError("Paste the scenes first.")
    how, data = "read", read_scenes(text)
    if data is None:
        how = "claude"
        answer = ask(IMPORT_PROMPT.format(text=text.strip()[:60000]))
        start, end = answer.find("{"), answer.rfind("}")
        try:
            data = json.loads(answer[start:end + 1])
            data["scenes"] = [{"narration": str(s["narration"]).strip(), "visual": str(s.get("visual", "")).strip()}
                              for s in data["scenes"] if str(s.get("narration", "")).strip()]
        except (json.JSONDecodeError, KeyError, TypeError):
            raise WriterError("Claude could not read scenes out of that text. Try again.") from None
        if not data["scenes"]:
            raise WriterError("No scenes were found in that text.")
    characters, seen = [], set()
    for person in data.get("characters") or []:
        name = re.sub(r"[^A-Za-z0-9 _-]", "", str(person.get("name", ""))).strip()[:40]
        if name and name not in seen and str(person.get("description", "")).strip():
            seen.add(name)
            characters.append({"name": name, "description": str(person["description"]).strip()})
    return {"title": str(data.get("title") or "").strip(), "how": how, "characters": characters, "pronunciation": {},
            "scenes": [{"id": f"s{i:02d}", "narration": s["narration"], "visual": {"prompt": s["visual"]}}
                       for i, s in enumerate(data["scenes"][:60], 1)]}


THUMBNAIL_PROMPT = """Write the words for five different thumbnail images of a short marketing video. Reply with ONE JSON object and nothing else: no code fence, no commentary. Do not use any tools.

Video title: {title}
What the narrator says:
{lines}

Rules:
- Five entries, each with a "headline" and a "cta" (call to action). Each headline takes a different angle: the benefit, a question, the problem, a bold claim, the offer.
- Headline: at most 6 words, readable at a glance on a phone. No full stop at the end, no emoji, no hashtags.
- CTA: at most 4 words, such as "Book a free demo". {cta_rule}
- Use only facts that are in the narration. Do not invent numbers, prices or claims.
- Language: {rule} Keep brand names in Latin letters.

JSON shape: {{"thumbnails": [{{"headline": "...", "cta": "..."}}]}}
"""


def thumbnails(title: str, narrations: list, language: str, language_name: str, cta: str = "", ask=_ask_claude,
               mixed: bool = False) -> list:
    """Returns five {"headline", "cta"} for the sample thumbnails of a video."""
    narrations = [line.strip() for line in narrations if line.strip()]
    if not narrations:
        raise WriterError("Write the scenes' narration first.")
    cta_rule = f'The video\'s own call to action is "{cta.strip()}": use it, or a shorter form of it, for most entries.' \
        if cta.strip() else "Take it from how the narration ends."
    answer = ask(THUMBNAIL_PROMPT.format(title=title.strip() or "(none yet)", lines=json.dumps(narrations, ensure_ascii=False, indent=1),
                                         cta_rule=cta_rule, rule=language_rule(language, language_name, mixed)))
    start, end = answer.find("{"), answer.rfind("}")
    try:
        entries = json.loads(answer[start:end + 1])["thumbnails"]
        texts = [{"headline": str(e["headline"]).strip(), "cta": str(e.get("cta", "")).strip()} for e in entries]
    except (json.JSONDecodeError, KeyError, TypeError):
        raise WriterError("Claude returned thumbnail text that could not be read. Try again.") from None
    texts = [t for t in texts if t["headline"]][:5]
    if len(texts) < 5:
        raise WriterError("Claude returned fewer than five thumbnail texts. Try again.")
    return texts


DESIGN_PROMPT = """Choose an on-screen design for one scene of a short marketing video and fill in its text. Reply with ONE JSON object and nothing else: no code fence, no commentary. Do not use any tools.

The narrator says (in {language_name}):
{narration}

Pick the design that best supports that line:
- "title": a big headline with an optional smaller line. Shape: {{"template": "title", "headline": "...", "subline": "..."}}
- "bullets": a heading with 2 to 5 short points that appear one by one. Shape: {{"template": "bullets", "heading": "...", "items": ["...", "..."]}}
- "stat": one striking number with a label. Use only if the narration states a number. Shape: {{"template": "stat", "value": "95%", "label": "...", "note": "..."}}

Rules:
- On-screen text follows the narration's language. {rule}
- Keep it short: a headline of at most 8 words, bullet points of at most 6 words. The screen supports the voice; it does not repeat it word for word.
- Use only facts and numbers that are in the narration. Do not invent any.
"""


def design(narration: str, language: str, language_name: str, ask=_ask_claude, mixed: bool = False) -> dict:
    """Returns a design such as {"template": "title", "headline": ...} for one scene."""
    from . import designed
    if not narration.strip():
        raise WriterError("Write the scene's narration first.")
    answer = ask(DESIGN_PROMPT.format(narration=narration.strip(), language_name=language_name,
                                      rule=language_rule(language, language_name, mixed)))
    start, end = answer.find("{"), answer.rfind("}")
    try:
        result = json.loads(answer[start:end + 1])
    except json.JSONDecodeError:
        raise WriterError("Claude returned a design that could not be read. Try again.") from None
    if not isinstance(result, dict) or result.get("template") == "screenshot":
        raise WriterError("Claude returned a design that could not be used. Try again.")
    result = {k: v for k, v in result.items() if v not in ("", None, [])}
    problems = designed.problems_in(result)
    if problems:
        raise WriterError("Claude's design was incomplete (" + "; ".join(problems) + "). Try again.")
    return result
