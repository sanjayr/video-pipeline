"""A link for watching a finished video on a phone (or sending to a colleague on the same Wi-Fi).

The studio itself only ever listens on this computer (127.0.0.1) and has no password, so it must not be put on the
network. This is a second, separate, tiny site: it can show one thing, the finished files of videos, and only at an
address that contains a secret made when the link is switched on. It cannot change, build, publish or delete
anything, it knows nothing of the studio's other pages, and it stops when it is switched off or the studio closes.
"""
import html
import re
import secrets
import socket
import threading
from pathlib import Path

from flask import Flask, abort, request, send_from_directory
from werkzeug.serving import make_server

PORT = 8766
_STATE = {"server": None, "secret": None, "projects": None}
_NAME = re.compile(r"^[a-z0-9][a-z0-9-]*$")

site = Flask(__name__, static_folder=None)


def _folder(secret: str, name: str) -> Path:
    """The video's finished files, for a request carrying the right secret; otherwise there is nothing here."""
    if not _STATE["secret"] or not secrets.compare_digest(secret, _STATE["secret"]) or not _NAME.match(name):
        abort(404)
    folder = _STATE["projects"]() / name / "renders"
    if not folder.is_dir():
        abort(404)
    return folder


def _label(filename: str) -> str:
    shape = re.search(r"_(\d+x\d+)_", filename)
    names = {"16x9": "Widescreen 16:9", "9x16": "Vertical 9:16", "4x5": "Portrait 4:5", "1x1": "Square 1:1"}
    return names.get(shape.group(1), "Video") + (" (WhatsApp size)" if "whatsapp" in filename else "") if shape else filename


@site.get("/r/<secret>/<name>")
def page(secret, name):
    folder = _folder(secret, name)
    videos = sorted(f.name for f in folder.glob("*.mp4"))
    if request.args.get("only") == "whatsapp":  # a link for sending on: just the small versions
        videos = [name_ for name_ in videos if "whatsapp" in name_]
    title = html.escape(name.replace("-", " "))
    cards = "".join(
        f'<section><h2>{html.escape(_label(file))}</h2>'
        f'<video controls playsinline preload="metadata" src="{html.escape(name)}/file/{html.escape(file)}"></video>'
        f'<a href="{html.escape(name)}/file/{html.escape(file)}" download>Save this file</a></section>' for file in videos)
    return (f'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>Review: {title}</title><style>body{{margin:0;padding:16px;background:#14110e;color:#f1ede6;font:16px system-ui,sans-serif}}'
            'h1{font-size:20px;margin:4px 0 2px}p{color:#a79f93;margin:0 0 16px}section{margin:0 0 24px}h2{font-size:15px;font-weight:600;margin:0 0 8px}'
            'video{width:100%;max-height:80vh;background:#000;border-radius:10px}a{display:inline-block;margin-top:8px;color:#f2a160}</style>'
            f'<h1>{title}</h1><p>Knobly Studio review copy. Watching only: nothing here can change the video.</p>'
            f'{cards or "<p>This video has no finished files yet. Build it first.</p>"}</html>')


@site.get("/r/<secret>/<name>/file/<filename>")
def file(secret, name, filename):
    if not filename.endswith(".mp4"):
        abort(404)
    return send_from_directory(_folder(secret, name), filename, conditional=True)


def address() -> str | None:
    """This computer's address on the local network, or None when it is not on one."""
    probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        probe.connect(("192.0.2.1", 9))  # nothing is sent: this only asks which network card would be used
        found = probe.getsockname()[0]
    except OSError:
        return None
    finally:
        probe.close()
    return None if found.startswith("127.") else found


def state(name: str | None = None) -> dict:
    on = _STATE["server"] is not None
    host = address() if on else None
    return {"on": on, "link": f"http://{host}:{PORT}/r/{_STATE['secret']}/{name}" if on and host and name else None,
            "network": bool(host) if on else address() is not None}


def switch(on: bool, projects) -> None:
    """Start or stop the review site. `projects` is a function giving the folder that holds the videos."""
    if on and _STATE["server"] is None:
        server = make_server("0.0.0.0", PORT, site, threaded=True)
        _STATE.update(server=server, secret=secrets.token_urlsafe(9), projects=projects)  # a new secret every time
        threading.Thread(target=server.serve_forever, daemon=True).start()
    elif not on and _STATE["server"] is not None:
        _STATE["server"].shutdown()
        _STATE["server"].server_close()
        _STATE.update(server=None, secret=None)
