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


def caption_band(width: int, height: int, settings: dict) -> int:
    """Height of the transparent strip every caption image shares, so they can be swapped in place."""
    return round(min(width, height) * settings["graphics"]["caption"]["size"]) * 6


def blank_band(out: Path, width: int, band: int) -> None:
    Image.new("RGBA", (width, band), (0, 0, 0, 0)).save(out)


def caption_tone(brand: dict | None) -> dict:
    """How captions are coloured for a video: on a light video a pale box with the video's own dark text and its
    accent for the spoken word; on a dark video (or when the colours are unknown) a dark box with white text."""
    if brand and not is_dark(brand["background"]):
        return {"box": "255,255,255", "opacity": 0.86, "text": brand["text"], "highlight": brand["accent"]}
    return {}


def render_captions(items: list, width: int, height: int, settings: dict, out_dir: Path, tone: dict | None = None) -> dict:
    """Draw each caption as a transparent strip, the box sitting on its bottom edge.

    items: [(text, index of the word to highlight or None)]. Returns {item: path}.
    """
    style = settings["graphics"]["caption"]
    tone = tone or {}
    size = round(min(width, height) * style["size"])
    row = caption_band(width, height, settings)
    css = (f"body{{margin:0;width:{width}px;background:transparent}}"
           f".row{{height:{row}px;display:flex;align-items:flex-end;justify-content:center}}"
           f".hl{{color:{tone.get('highlight', style['highlight'])}}}"
           f".cap{{max-width:{style['max_width'] * 100:.0f}%;background:rgba({tone.get('box', '0,0,0')},{tone.get('opacity', style['box_opacity'])});"
           f"color:{tone.get('text', '#fff')};font:600 {size}px/1.28 {FONTS};letter-spacing:-.005em;padding:.32em .75em;border-radius:.5em;"
           "text-align:center;text-wrap:balance}")
    out_dir.mkdir(parents=True, exist_ok=True)
    result = {}
    def marked(text: str, highlight) -> str:
        words = [html.escape(w) for w in text.split()]
        if highlight is not None:
            words[highlight] = f'<span class="hl">{words[highlight]}</span>'
        return " ".join(words)

    for first in range(0, len(items), ROWS_PER_SHEET):
        batch = items[first:first + ROWS_PER_SHEET]
        rows = "".join(f'<div class="row"><div class="cap">{marked(*item)}</div></div>' for item in batch)
        sheet = out_dir / f"sheet{first}.png"
        _screenshot(f"<!doctype html><meta charset='utf-8'><style>{css}</style>{rows}",
                    width, row * len(batch), sheet, settings, transparent=True)
        with Image.open(sheet) as image:
            image = image.convert("RGBA")
            for i, item in enumerate(batch):
                piece = image.crop((0, i * row, width, (i + 1) * row))
                if not piece.getchannel("A").getbbox():
                    raise RuntimeError(f"Caption came out empty: {item[0]}")
                path = out_dir / f"cue{first + i}.png"
                piece.save(path)
                result[item] = path
        sheet.unlink()
    return result


def is_dark(colour: str) -> bool:
    """True for a colour dark enough that white reads on it."""
    value = colour.lstrip("#")
    value = "".join(ch * 2 for ch in value) if len(value) == 3 else value
    red, green, blue = (int(value[i:i + 2], 16) for i in (0, 2, 4))
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue < 128


def clean_logo(image: Image.Image, on_dark: bool) -> Image.Image:
    """A logo saved on a white rectangle, made fit to sit on the video: the white becomes see-through, and on a
    dark video its black or grey parts become white (its coloured parts are left alone). A logo that already has
    see-through parts, or is not on white, is returned as it is: its owner made it the way they want it."""
    image = image.convert("RGBA")
    if image.getchannel("A").getextrema()[0] < 250:
        return image
    corners = [image.getpixel(spot) for spot in ((0, 0), (image.width - 1, 0), (0, image.height - 1), (image.width - 1, image.height - 1))]
    if not all(min(pixel[:3]) >= 244 for pixel in corners):
        return image
    if image.width * image.height > 4_000_000:  # far larger than a logo is ever shown: work on a smaller copy
        image.thumbnail((2400, 2400), Image.LANCZOS)
    cleaned = []
    for r, g, b, _ in image.getdata():
        dark = 255 - min(r, g, b)
        # White is see-through, black or any full colour solid. The faint smudges a JPEG leaves around letters go too.
        cover = 0 if dark < 26 else min(255, round((dark - 26) * 1.9))
        if cover == 0:
            cleaned.append((255, 255, 255, 0))
            continue
        # What is left of the colour once the white behind it is taken away.
        r, g, b = (max(0, min(255, round(255 - (255 - v) * 255 / cover))) for v in (r, g, b))
        if on_dark and max(r, g, b) - min(r, g, b) < 46:      # black and grey parts turn white; colours stay
            r = g = b = 255
        cleaned.append((r, g, b, cover))
    image.putdata(cleaned)
    return image


def render_logo(source: Path, out: Path, target_width: int, on_dark: bool | None = None) -> None:
    """The logo at the size it is shown. `on_dark` (True or False) also cleans a logo saved on white for a dark
    or a light video; None leaves it exactly as it is."""
    with Image.open(source) as image:
        image = image.convert("RGBA") if on_dark is None else clean_logo(image, on_dark)
        height = round(image.height * target_width / image.width)
        image.resize((target_width, height), Image.LANCZOS).save(out)


def save_image(source: Path, out: Path, quality: int = 90) -> None:
    """Copy an image as a JPEG (when `out` ends in .jpg) or a PNG."""
    with Image.open(source) as image:
        if out.suffix.lower() in (".jpg", ".jpeg"):
            image.convert("RGB").save(out, "JPEG", quality=quality, optimize=True)
        else:
            image.save(out, "PNG")


THUMBNAIL_STYLES = 5  # layouts 1 to 5; layout 4 uses the brand colours instead of a picture from the video


def _data_uri(path: Path) -> str:
    kind = mimetypes.guess_type(path.name)[0] or "image/jpeg"
    return f"data:{kind};base64,{base64.b64encode(path.read_bytes()).decode('ascii')}"


def _thumbnail_css(width: int, height: int, brand: dict) -> str:
    unit, tall = min(width, height), height > width
    split_picture = "left:0;top:0;width:100%;height:56%" if tall else "left:44%;top:0;width:56%;height:100%"
    split_box = ("left:0;right:0;top:56%;bottom:0;border-top:calc(var(--u)*.012) solid var(--accent)" if tall else
                 "left:0;top:0;bottom:0;width:44%;border-right:calc(var(--u)*.012) solid var(--accent)")
    return (
        f"body{{margin:0;width:{width}px;font-family:{FONTS}}}"
        f".t{{position:relative;width:{width}px;height:{height}px;overflow:hidden;background:{brand['background']};"
        f"color:#fff;--u:{unit}px;--accent:{brand['accent']};--bg:{brand['background']};--text:{brand['text']}}}"
        ".t .bg{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover}"
        ".t .logo{position:absolute;top:calc(var(--u)*.05);right:calc(var(--u)*.05);"
        "max-width:calc(var(--u)*.26);max-height:calc(var(--u)*.12)}"
        ".t .h{font-weight:800;line-height:1.14;text-wrap:balance;font-size:calc(var(--u)*.11*var(--k))}"
        ".t .c{display:inline-block;font-weight:700;font-size:calc(var(--u)*.05);background:var(--accent);color:#fff;"
        "padding:.45em 1.1em;border-radius:99px;margin-top:calc(var(--u)*.04)}"
        ".t .box{position:absolute;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;"
        "align-items:flex-start}"
        # 1: headline low on the left over the picture
        ".s1 .shade{position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,.9),rgba(0,0,0,.4) 55%,rgba(0,0,0,0) 82%)}"
        ".s1 .box{left:6%;right:12%;bottom:8%;justify-content:flex-end}"
        # 2: brand panel beside (or below) the picture
        f".s2 .bg{{{split_picture}}}"
        f".s2 .box{{{split_box};background:var(--bg);color:var(--text);padding:0 5%}}"
        ".s2 .h{font-size:calc(var(--u)*.085*var(--k))}"
        # 3: centred on a darkened picture, inside a thin frame
        ".s3 .shade{position:absolute;inset:0;background:rgba(0,0,0,.6)}"
        ".s3 .frame{position:absolute;inset:calc(var(--u)*.04);border:calc(var(--u)*.008) solid var(--accent);"
        "border-radius:calc(var(--u)*.02)}"
        ".s3 .box{inset:10%;align-items:center;text-align:center}"
        # 4: brand colours only
        ".s4{color:var(--text)}"
        ".s4 .bar{position:absolute;left:0;top:0;bottom:0;width:calc(var(--u)*.035);background:var(--accent)}"
        ".s4 .box{left:9%;right:9%;top:0;bottom:0}"
        ".s4 .h{font-size:calc(var(--u)*.125*var(--k))}"
        # 5: coloured band along the bottom, call to action as a badge
        ".s5 .box{left:0;right:0;bottom:0;background:var(--accent);padding:calc(var(--u)*.05) 6%}"
        ".s5 .h{font-size:calc(var(--u)*.088*var(--k))}"
        ".s5 .c{position:absolute;left:5%;top:calc(var(--u)*.05);margin:0;background:#fff;color:#111}"
    )


def _thumbnail_html(item: dict) -> str:
    """item: {"style": 1-5, "headline", "cta", "picture": Path or None, "logo": Path or None}."""
    style, headline = item["style"], item["headline"].strip()
    shrink = 1 if len(headline) <= 22 else 0.82 if len(headline) <= 40 else 0.66 if len(headline) <= 64 else 0.54
    picture = f'<img class="bg" src="{_data_uri(item["picture"])}">' if item.get("picture") and style != 4 else ""
    cta = f'<div class="c">{html.escape(item["cta"].strip())}</div>' if item.get("cta", "").strip() else ""
    logo = f'<img class="logo" src="{_data_uri(item["logo"])}">' if item.get("logo") else ""
    extra = {1: '<div class="shade"></div>', 3: '<div class="shade"></div><div class="frame"></div>',
             4: '<div class="bar"></div>'}.get(style, "")
    head = f'<div class="h">{html.escape(headline)}</div>'
    box = f'<div class="box">{head}</div>{cta}' if style == 5 else f'<div class="box">{head}{cta}</div>'
    return f'<section class="t s{style}" style="--k:{shrink}">{picture}{extra}{box}{logo}</section>'


def render_thumbnails(items: list, width: int, height: int, brand: dict, settings: dict, out_dir: Path) -> list:
    """Draw thumbnails (see _thumbnail_html for an item) in one go. Returns one PNG path per item, in order."""
    out_dir.mkdir(parents=True, exist_ok=True)
    sheet = out_dir / "sheet.png"
    page = (f"<!doctype html><meta charset='utf-8'><style>{_thumbnail_css(width, height, brand)}</style>"
            + "".join(_thumbnail_html(item) for item in items))
    _screenshot(page, width, height * len(items), sheet, settings, transparent=False)
    paths = []
    with Image.open(sheet) as image:
        if image.size != (width, height * len(items)):
            raise RuntimeError(f"Thumbnails came out {image.size[0]}x{image.size[1]}, not {width}x{height * len(items)}")
        for i in range(len(items)):
            path = out_dir / f"thumb{i}.png"
            image.crop((0, i * height, width, (i + 1) * height)).convert("RGB").save(path)
            paths.append(path)
    sheet.unlink()
    return paths


# Cover pictures for the Videos list: (ground, accent, text). Light grounds with a strong accent of the opposite
# temperature, so neighbouring cards differ and none looks grey (the owner's request, 2026-11-16).
COVER_PALETTES = [
    ("#FFE9A8", "#2F5BD7", "#1B2340"),  # soft yellow with cobalt
    ("#DDF3E4", "#E4572E", "#1F2D2A"),  # mint with vermilion
    ("#FFD9D2", "#1F7A72", "#2A2030"),  # peach with teal
    ("#DCE9FF", "#F2762E", "#1C2540"),  # pale blue with orange
    ("#F3E3FF", "#1E8E5A", "#2B1E3D"),  # lilac with green
    ("#FFF3D6", "#C2255C", "#33222B"),  # cream with raspberry
    ("#D9F4F6", "#6C3FC4", "#1D2B3A"),  # aqua with violet
    ("#FBE2EC", "#2456A6", "#251E33"),  # pink with royal blue
]
COVER_SHAPES = 4
COVER_RECIPE = 1  # raise when the drawing changes, so old covers are drawn again

_COVER_ART = {
    0: '<i style="width:calc(var(--u)*.95);height:calc(var(--u)*.95);right:calc(var(--u)*-.3);bottom:calc(var(--u)*-.2);'
       'border-radius:50%;background:var(--a)"></i>'
       '<i style="width:calc(var(--u)*.2);height:calc(var(--u)*.2);right:calc(var(--u)*.42);top:calc(var(--u)*.09);'
       'border-radius:50%;background:var(--s)"></i>',
    1: "".join(f'<i style="width:calc(var(--u)*{2 * r});height:calc(var(--u)*{2 * r});right:calc(var(--u)*-{r});'
               f'bottom:calc(var(--u)*-{r});border-radius:50%;background:var({tone})"></i>'
               for r, tone in ((0.62, "--s"), (0.44, "--a"), (0.24, "--t"))),
    2: "".join(f'<i style="width:calc(var(--u)*{w});height:calc(var(--u)*.14);right:calc(var(--u)*-.07);'
               f'top:calc(var(--u)*{top});border-radius:99px;background:var({tone})"></i>'
               for w, top, tone in ((0.6, 0.2, "--a"), (0.44, 0.43, "--s"), (0.29, 0.66, "--t"))),
    3: "".join(f'<i style="width:calc(var(--u)*.105);height:calc(var(--u)*{tall});right:calc(var(--u)*{0.07 + n * 0.14});'
               f'bottom:0;border-radius:calc(var(--u)*.02) calc(var(--u)*.02) 0 0;background:var({tone})"></i>'
               for n, (tall, tone) in enumerate(((0.8, "--a"), (0.6, "--s"), (0.43, "--t"), (0.28, "--s")))),
}


def cover(folder: Path, title: str, size: tuple, settings: dict) -> Path:
    """The default picture of a video in the Videos list: its title on a light ground with one bold shape.
    The colours are one of COVER_PALETTES and the shape one of four, the same every time for the same title.
    Kept in `folder` under a name made from what was drawn, so it is drawn once."""
    import hashlib
    title = " ".join(str(title).split()) or "Untitled"
    seed = hashlib.sha256(title.encode("utf-8")).digest()
    ground, accent, text = COVER_PALETTES[seed[0] % len(COVER_PALETTES)]
    shape, (width, height) = seed[1] % COVER_SHAPES, size
    key = hashlib.sha256(repr((COVER_RECIPE, title, ground, accent, text, shape, width, height)).encode("utf-8")).hexdigest()[:16]
    out = folder / f".cover-{key}.jpg"
    if out.is_file():
        return out
    unit, tall = min(width, height), height > width
    shrink = 1 if len(title) <= 18 else 0.8 if len(title) <= 34 else 0.64 if len(title) <= 56 else 0.5
    box = "left:8%;right:8%;top:6%;height:40%" if tall else "left:7%;width:54%;top:0;bottom:0"
    page = (
        "<!doctype html><meta charset='utf-8'><style>"
        f"body{{margin:0;font-family:{FONTS}}}"
        f".k{{position:relative;width:{width}px;height:{height}px;overflow:hidden;background:{ground};color:{text};"
        f"--u:{unit}px;--a:{accent};--t:{text};--s:color-mix(in srgb,{accent} 38%,{ground})}}"
        ".art{position:absolute;right:0;bottom:0;width:var(--u);height:var(--u)}.art i{position:absolute;display:block}"
        f".box{{position:absolute;{box};display:flex;flex-direction:column;justify-content:center;align-items:flex-start}}"
        ".rule{width:calc(var(--u)*.13);height:calc(var(--u)*.022);border-radius:99px;background:var(--a);margin-bottom:calc(var(--u)*.045)}"
        f".h{{font-weight:800;line-height:1.12;letter-spacing:-.01em;text-wrap:balance;font-size:calc(var(--u)*.15*{shrink})}}"
        f"</style><section class='k'><div class='art'>{_COVER_ART[shape]}</div>"
        f"<div class='box'><div class='rule'></div><div class='h'>{html.escape(title)}</div></div></section>"
    )
    folder.mkdir(parents=True, exist_ok=True)
    cache_dir().mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="cover-", dir=cache_dir()) as work:
        drawn = Path(work) / "cover.png"
        _screenshot(page, width, height, drawn, settings, transparent=False)
        with Image.open(drawn) as image:
            image.convert("RGB").crop((0, 0, width, height)).save(out, "JPEG", quality=88, optimize=True)
    for old in folder.glob(".cover-*.jpg"):  # the title or colours changed: the earlier cover is no longer this video's
        if old != out:
            try:
                old.unlink(missing_ok=True)
            except OSError:  # still being sent to a browser: the next cover drawn clears it
                pass
    return out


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
