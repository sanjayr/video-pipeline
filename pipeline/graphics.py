"""On-video graphics: caption images, the logo and the end card.

Text is drawn by headless Chrome, because it shapes Hindi, Kannada and the other
Indian scripts correctly. Each page is screenshotted once and cut up with Pillow.
"""
import base64
import html
import mimetypes
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

from .settings import cache_dir

ROWS_PER_SHEET = 20
FONTS = "'Nirmala UI','Segoe UI',sans-serif"


def _screenshot(page: str, width: int, height: int, out: Path, settings: dict, transparent: bool) -> None:
    cache_dir().mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="gfx-", dir=cache_dir()) as folder:
        source = Path(folder) / "page.html"
        source.write_text(page, encoding="utf-8")
        command = [settings["graphics"]["browser"], "--headless=new", "--disable-gpu", "--hide-scrollbars",
                   "--force-device-scale-factor=1", f"--user-data-dir={Path(folder) / 'profile'}",
                   f"--window-size={width},{height}", f"--screenshot={out}", source.as_uri()]
        if transparent:
            command.insert(-1, "--default-background-color=00000000")
        result = subprocess.run(command, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if not out.is_file():
        raise RuntimeError("Chrome could not draw the graphics: " + result.stderr.strip()[-300:])


def render_captions(texts: list, width: int, height: int, settings: dict, out_dir: Path) -> dict:
    """Draw each caption as its own transparent PNG. Returns {text: path}."""
    style = settings["graphics"]["caption"]
    size = round(min(width, height) * style["size"])
    row = size * 8
    css = (f"body{{margin:0;width:{width}px;background:transparent}}"
           f".row{{height:{row}px;display:flex;align-items:center;justify-content:center}}"
           f".cap{{max-width:{style['max_width'] * 100:.0f}%;background:rgba(0,0,0,{style['box_opacity']});"
           f"color:#fff;font:700 {size}px/1.3 {FONTS};padding:.35em .7em;border-radius:.35em;"
           "text-align:center;text-wrap:balance}")
    out_dir.mkdir(parents=True, exist_ok=True)
    result = {}
    for first in range(0, len(texts), ROWS_PER_SHEET):
        batch = texts[first:first + ROWS_PER_SHEET]
        rows = "".join(f'<div class="row"><div class="cap">{html.escape(t)}</div></div>' for t in batch)
        sheet = out_dir / f"sheet{first}.png"
        _screenshot(f"<!doctype html><meta charset='utf-8'><style>{css}</style>{rows}",
                    width, row * len(batch), sheet, settings, transparent=True)
        with Image.open(sheet) as image:
            image = image.convert("RGBA")
            for i, text in enumerate(batch):
                piece = image.crop((0, i * row, width, (i + 1) * row))
                box = piece.getchannel("A").getbbox()
                if not box:
                    raise RuntimeError(f"Caption came out empty: {text}")
                path = out_dir / f"cue{first + i}.png"
                piece.crop(box).save(path)
                result[text] = path
        sheet.unlink()
    return result


def render_logo(source: Path, out: Path, target_width: int) -> None:
    with Image.open(source) as image:
        image = image.convert("RGBA")
        height = round(image.height * target_width / image.width)
        image.resize((target_width, height), Image.LANCZOS).save(out)


def render_end_card(out: Path, width: int, height: int, card: dict, brand: dict, logo: Path | None,
                    settings: dict) -> None:
    unit = min(width, height)
    picture = ""
    if logo:
        kind = mimetypes.guess_type(logo.name)[0] or "image/jpeg"
        data = base64.b64encode(logo.read_bytes()).decode("ascii")
        picture = f'<img src="data:{kind};base64,{data}">'
    lines = [f'<div class="head">{html.escape(card["headline"])}</div>']
    if card.get("subline"):
        lines.append(f'<div class="sub">{html.escape(card["subline"])}</div>')
    if card.get("cta"):
        lines.append(f'<div class="cta">{html.escape(card["cta"])}</div>')
    css = (f"body{{margin:0;width:{width}px;height:{height}px;background:{brand['background']};color:{brand['text']};"
           f"font-family:{FONTS};display:flex;flex-direction:column;align-items:center;justify-content:center;"
           f"text-align:center;gap:{unit * 0.035:.0f}px}}"
           f"img{{max-width:{unit * 0.42:.0f}px;max-height:{unit * 0.2:.0f}px}}"
           f".head{{font-weight:800;font-size:{unit * 0.072:.0f}px;line-height:1.2;max-width:84%;text-wrap:balance}}"
           f".sub{{font-size:{unit * 0.038:.0f}px;opacity:.8;max-width:80%;text-wrap:balance}}"
           f".cta{{font-weight:700;font-size:{unit * 0.04:.0f}px;background:{brand['accent']};color:#fff;"
           f"padding:.5em 1.3em;border-radius:99px;margin-top:{unit * 0.02:.0f}px}}")
    _screenshot(f"<!doctype html><meta charset='utf-8'><style>{css}</style>{picture}{''.join(lines)}",
                width, height, out, settings, transparent=False)
