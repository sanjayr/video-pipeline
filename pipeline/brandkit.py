"""Work out a brand kit from a website: from its address, or from a screenshot of it.

Claude Code looks at a picture of the site (and, for an address, the page's own words and colours) and
proposes the kit: name, colours for video, end-card words and the brand's guidelines. The logo comes from
the site's own logo file when it offers one, otherwise it is cut out of the picture. Nothing is saved here:
the proposal goes to the brand kit form, where the owner changes what they like and saves.
"""
import base64
import io
import json
import os
import re
import shutil
import subprocess
import tempfile
import urllib.parse
from collections import Counter
from pathlib import Path

from PIL import Image

from . import sources
from .settings import cache_dir, load_settings
from .writer import WriterError, readable_colours

GUIDELINES = ["tagline", "about", "audience", "tone", "fonts", "palette"]

PROMPT = """You are a brand designer. Work out the brand kit of the company whose website is pictured in the file site.png in this folder. Open site.png with the Read tool and look at it carefully. {facts}

Reply with ONE JSON object and nothing else: no code fence, no commentary.

- "name": the brand or product name as the site writes it.
- "tagline": the site's main headline or tagline, word for word. Empty if none is visible.
- "about": what the company or product does, in one plain sentence, using only what the site says.
- "audience": who the site is talking to, in one line.
- "tone": the brand's tone of voice in a few words (for example "calm, expert, plain-spoken").
- "fonts": the kind of typeface the site uses, in a few words (for example "geometric sans-serif, bold headlines").
- "palette": the brand's colours as the site uses them, up to six hex codes, most important first.
- "colours": three colours for this brand's VIDEOS, as six-digit hex codes: "background" (the brand's main page colour: dark if the site is dark, light if it is light), "accent" (the colour of its main button or highlight), "text" (the colour of headlines on that background; it must be easy to read on the background).
- "end_card": the closing screen of a video: "headline" (a call to action of at most six words, taken from the site's main button or offer), "subline" (one short supporting line), "cta" (the website address or contact shown on the site; empty if none).
- "logo_box": where the logo sits in site.png, as four fractions of the picture's width and height [left, top, right, bottom], tight around the logo mark and name. null if no logo is visible.

Use only what the picture{and_facts} shows. Do not invent.

JSON shape:
{{"name": "", "tagline": "", "about": "", "audience": "", "tone": "", "fonts": "", "palette": ["#000000"], "colours": {{"background": "#000000", "accent": "#000000", "text": "#ffffff"}}, "end_card": {{"headline": "", "subline": "", "cta": ""}}, "logo_box": [0.02, 0.01, 0.2, 0.08]}}
"""


def ask_about_picture(prompt: str, picture: Path) -> str:
    """Claude Code, allowed only to read the one picture put in an otherwise empty folder."""
    claude = shutil.which("claude")
    if not claude:
        raise WriterError("The writer is not installed on this computer.")
    cache_dir().mkdir(parents=True, exist_ok=True)
    env = {k: v for k, v in os.environ.items() if not k.startswith("CLAUDE")}
    with tempfile.TemporaryDirectory(prefix="brand-", dir=cache_dir()) as folder:
        shutil.copyfile(picture, Path(folder) / "site.png")
        try:
            result = subprocess.run([claude, "-p", "--output-format", "text", "--model", "sonnet", "--allowedTools", "Read"],
                                    input=prompt, cwd=folder, env=env, capture_output=True, text=True,
                                    encoding="utf-8", errors="replace", timeout=240)
        except subprocess.TimeoutExpired:
            raise WriterError("The writer took too long to look at the website. Try again.") from None
    if result.returncode != 0:
        raise WriterError("The writer could not look at the website: " + (result.stderr or result.stdout).strip()[-300:])
    return result.stdout


def _hex(value) -> str | None:
    value = str(value or "").strip()
    if re.fullmatch(r"#[0-9a-fA-F]{3}", value):
        value = "#" + "".join(c * 2 for c in value[1:])
    return value.upper() if re.fullmatch(r"#[0-9a-fA-F]{6}", value) else None


def _data_url(image: Image.Image) -> str:
    held = io.BytesIO()
    image.save(held, "PNG")
    return "data:image/png;base64," + base64.b64encode(held.getvalue()).decode()


def tidy(answer: str, picture: Path) -> dict:
    """Claude's proposal as the form takes it: {"kit": {name, colours, end_card, guidelines}, "logo": data URL or None}."""
    start, end = answer.find("{"), answer.rfind("}")
    try:
        data = json.loads(answer[start:end + 1])
        if not isinstance(data, dict):
            raise TypeError
    except (json.JSONDecodeError, TypeError):
        raise WriterError("The writer's reading of the website could not be understood. Try again.") from None
    words = lambda value, limit=300: " ".join(str(value or "").split())[:limit] if isinstance(value, (str, int, float)) else ""
    given = data.get("colours") if isinstance(data.get("colours"), dict) else {}
    colours = {key: _hex(given.get(key)) for key in ("background", "accent", "text")}
    if colours["background"] and colours["accent"]:
        if not readable_colours(colours):  # the text would be hard to read: use plain white or near-black instead
            red, green, blue = (int(colours["background"][i:i + 2], 16) for i in (1, 3, 5))
            colours["text"] = "#FFFFFF" if 0.2126 * red + 0.7152 * green + 0.0722 * blue < 140 else "#111827"
    else:
        colours = {}
    palette = [c for c in (_hex(item) for item in data["palette"]) if c][:6] if isinstance(data.get("palette"), list) else []
    card = data.get("end_card") if isinstance(data.get("end_card"), dict) else {}
    guidelines = {key: words(data.get(key)) for key in ("tagline", "about", "audience", "tone", "fonts")}
    guidelines["palette"] = ", ".join(palette)
    logo = None
    box = data.get("logo_box")
    if isinstance(box, list) and len(box) == 4 and all(isinstance(v, (int, float)) for v in box):
        with Image.open(picture) as image:
            width, height = image.size
            left, top, right, bottom = (max(0.0, min(1.0, float(v))) for v in box)
            # a little air around the mark; never a sliver, never most of the page
            pad = 0.008
            area = (round(max(0, left - pad) * width), round(max(0, top - pad) * height),
                    round(min(1, right + pad) * width), round(min(1, bottom + pad) * height))
            if area[2] - area[0] >= 24 and area[3] - area[1] >= 12 and (right - left) * (bottom - top) < 0.25:
                logo = _data_url(image.convert("RGB").crop(area))
    return {"kit": {"name": words(data.get("name"), 60), "colours": colours,
                    "end_card": {key: words(card.get(key), 120) for key in ("headline", "subline", "cta") if words(card.get(key))},
                    "guidelines": {key: value for key, value in guidelines.items() if value}},
            "logo": logo}


def from_picture(picture: Path, facts: str = "", ask=ask_about_picture) -> dict:
    with Image.open(picture) as image:
        if max(image.size) > 1800:  # large enough to read, small enough to look at quickly
            image.thumbnail((1800, 1800))
        ready = picture.with_name(picture.stem + ".site.png")
        image.convert("RGB").save(ready, "PNG")
    try:
        answer = ask(PROMPT.format(facts=("\n\nAlso known about the site, taken from its own page:\n" + facts) if facts else "",
                                   and_facts=" and those facts" if facts else ""), ready)
        return tidy(answer, ready)
    finally:
        ready.unlink(missing_ok=True)


def _site_logo(page: str, base: str) -> str | None:
    """The site's own logo as a data URL: an image it marks as its logo, else its app icon. None when it offers
    neither in a form the studio can use (PNG, JPG or WebP)."""
    found = []
    for tag in re.findall(r"<img\b[^>]*>", page, re.I):
        if re.search(r"logo", tag, re.I):
            source = re.search(r'\bsrc\s*=\s*["\']([^"\']+)', tag, re.I)
            if source:
                found.append(source.group(1))
    for tag in re.findall(r"<link\b[^>]*>", page, re.I):
        if re.search(r'rel\s*=\s*["\'][^"\']*apple-touch-icon', tag, re.I):
            source = re.search(r'\bhref\s*=\s*["\']([^"\']+)', tag, re.I)
            if source:
                found.append(source.group(1))
    for address in found[:6]:
        if address.startswith("data:"):
            continue
        try:
            data, _, _ = sources._fetch(urllib.parse.urljoin(base, address))
            with Image.open(io.BytesIO(data)) as image:
                if image.format in ("PNG", "JPEG", "WEBP") and min(image.size) >= 48:
                    return _data_url(image.convert("RGBA"))
        except Exception:  # an SVG, a broken file, a blocked address: try the next one
            continue
    return None


def from_website(link: str, ask=ask_about_picture, shoot=None) -> dict:
    """The brand kit of the site at `link`: its page is read for facts and pictured for Claude to look at."""
    link = link.strip()
    if not re.match(r"https?://", link, re.I):
        link = "https://" + link
    address = urllib.parse.urlparse(link)
    if not address.netloc or "." not in address.netloc:
        raise WriterError("That does not look like a website address.")
    try:
        data, _, _ = sources._fetch(link)
    except sources.SourceError as error:
        raise WriterError(str(error)) from None
    page = sources._decode(data)
    title, text = sources._page(data)
    meta = lambda name: next((m.group(1).strip() for m in [re.search(
        rf'<meta[^>]+(?:name|property)\s*=\s*["\']{name}["\'][^>]*content\s*=\s*["\']([^"\']+)', page, re.I)] if m), "")
    counted = Counter(c.upper() for c in re.findall(r"#[0-9a-fA-F]{6}\b", page))
    for sheet in re.findall(r'<link[^>]+rel\s*=\s*["\']stylesheet["\'][^>]*href\s*=\s*["\']([^"\']+)', page, re.I)[:3]:
        try:
            counted.update(c.upper() for c in re.findall(r"#[0-9a-fA-F]{6}\b", sources._decode(
                sources._fetch(urllib.parse.urljoin(link, sheet))[0])))
        except sources.SourceError:
            continue
    facts = "\n".join(line for line in (
        f"- Address: {address.netloc}",
        f"- Page title: {title}" if title else "",
        f"- Site name: {meta('og:site_name')}" if meta("og:site_name") else "",
        f"- Description: {meta('description') or meta('og:description')}" if meta("description") or meta("og:description") else "",
        f"- Theme colour: {meta('theme-color')}" if meta("theme-color") else "",
        "- Colours most used in its style sheets: " + ", ".join(c for c, _ in counted.most_common(12)) if counted else "",
        "- Opening words of the page: " + " ".join(text.split())[:700] if text.strip() else "") if line)

    cache_dir().mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="site-", dir=cache_dir()) as folder:
        picture = Path(folder) / "shot.png"
        (shoot or _shoot)(link, picture)
        result = from_picture(picture, facts, ask)
    if not result["kit"]["end_card"].get("cta"):
        result["kit"]["end_card"]["cta"] = address.netloc.removeprefix("www.")
    logo = _site_logo(page, link)
    return {**result, "logo": logo or result["logo"]}


def _shoot(link: str, out: Path) -> None:
    """A picture of the top of a web page, taken by the studio's own headless browser."""
    browser = load_settings()["graphics"]["browser"]
    with tempfile.TemporaryDirectory(prefix="shot-", dir=cache_dir()) as profile:
        subprocess.run([browser, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                        f"--user-data-dir={profile}", "--window-size=1440,1000", "--virtual-time-budget=9000",
                        f"--screenshot={out}", link], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=90)
    if not out.is_file():
        raise WriterError("The website could not be opened to look at it. Upload a screenshot of it instead.")
