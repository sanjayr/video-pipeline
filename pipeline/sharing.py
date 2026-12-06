"""Letting other people test the studio: a login, a tester's limits, and a private link to this computer.

The studio was built for one person at one computer and has no password, so it only ever listens on 127.0.0.1.
Sharing changes none of that. When the owner switches sharing on:

- every request needs a login: the owner's password gives the whole studio, the tester password a limited one;
- a tester sees and changes only videos made by testers, cannot reach keys, social accounts, GitHub, backups,
  Google Flow, paid generation or anything outside those videos, and has a daily allowance of Claude work;
- a tunnel (Cloudflare's `cloudflared`) gives this computer a web address that works from anywhere. The address
  reaches only the login page until someone signs in. It lasts until sharing is switched off or the studio closes.

Passwords are kept as salted hashes in config/studio.json (this computer only, never in git). The tester password
is made by the studio and shown to the owner; the owner chooses their own.
"""
import hashlib
import hmac
import ipaddress
import re
import secrets
import shutil
import socket
import subprocess
import threading
import time
import urllib.parse
from datetime import date
from pathlib import Path

from .settings import load_local, load_settings, save_local

TUNNEL = {"process": None, "link": None, "problem": None}
FAILED = {}  # sign-in attempts that failed, by address: [time, ...]
WORDS = ("amber", "birch", "cedar", "delta", "ember", "fjord", "grove", "harbor", "indigo", "juniper", "kelp", "lumen",
         "maple", "nectar", "opal", "pebble", "quartz", "river", "sable", "tundra", "umber", "velvet", "willow", "zephyr")

# What a tester may never reach, whatever video it concerns.
CLOSED = re.compile(r"^/(api/(social|backups|library|system|flow|dictionary|sharing|deleted)|oauth)(/|$)")
# Things a tester may not do even to a tester's own video: [the last part of /api/projects/<name>/<this>].
CLOSED_ACTIONS = {"post", "publish", "verify", "review", "footage", "images", "characters", "clips", "still", "resolve", "edited", "quick"}
# Work that spends the owner's Claude allowance, and which daily limit it counts against.
COUNTED = {"/api/write": "claude", "/api/describe": "claude", "/api/suggest": "claude", "/api/design": "claude",
           "/api/import-scenes": "claude", "/api/thumbnail-text": "claude", "/api/brands/suggest": "claude"}


FREE_VOICES = ("kokoro", "dryrun")


def spends(project) -> bool:
    """Whether a video, as a tester wants to save it, could spend the owner's money: a paid voice, or a spending
    limit above nothing (the limit is what lets a build pay for a voice or a clip)."""
    if not isinstance(project, dict):
        return False
    budget = project.get("budget") if isinstance(project.get("budget"), dict) else {}
    voice = project.get("voice") if isinstance(project.get("voice"), dict) else {}
    try:
        limit = any(float(budget.get(currency) or 0) > 0 for currency in ("usd", "inr"))
    except (TypeError, ValueError):
        limit = True
    return limit or voice.get("provider", "dryrun") not in FREE_VOICES


def _hash(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt), 200_000).hex()


def _stored() -> dict:
    return load_local().get("sharing") or {}


def _store(values: dict) -> None:
    save_local({"sharing": {**_stored(), **values}})


def on() -> bool:
    return bool(_stored().get("on"))


def secret_key() -> str:
    """Signs the login cookie. Made once and kept, so a restart does not sign everyone out."""
    key = _stored().get("cookie_key")
    if not key:
        key = secrets.token_hex(32)
        _store({"cookie_key": key})
    return key


def set_password(role: str, password: str) -> None:
    salt = secrets.token_hex(16)
    _store({role: {"salt": salt, "hash": _hash(password, salt)}})


def new_tester_password() -> str:
    """Three plain words and two digits: easy to read out, hard to guess. Returned once; only its hash is kept."""
    password = "-".join(secrets.choice(WORDS) for _ in range(3)) + "-" + str(secrets.randbelow(90) + 10)
    set_password("tester", password)
    return password


def role_for(password: str, address: str) -> str | None:
    """"owner" or "tester" for the right password, None for a wrong one. After five wrong tries from one address
    in ten minutes, nothing is accepted from it until they have passed."""
    now = time.time()
    recent = [t for t in FAILED.get(address, []) if now - t < 600]
    FAILED[address] = recent
    if len(recent) >= 5:
        raise PermissionError("Too many wrong passwords. Wait ten minutes and try again.")
    stored = _stored()
    for role in ("owner", "tester"):
        kept = stored.get(role)
        if kept and hmac.compare_digest(_hash(password, kept["salt"]), kept["hash"]):
            return role
    recent.append(now)
    return None


# ---- what a tester may do ----------------------------------------------------------------------------------

def tester_videos() -> set:
    return set(_stored().get("videos") or [])


def add_tester_video(name: str) -> None:
    _store({"videos": sorted(tester_videos() | {name})})


def refused(method: str, path: str) -> str | None:
    """Why a tester may not make this request, or None when they may."""
    if CLOSED.match(path):
        return "That part of the studio is not open to testers."
    if method == "POST" and path in ("/api/brands",):
        return "Brand kits can only be changed by the studio's owner."
    for prefix in ("/api/projects/", "/download/", "/media/", "/media-still/", "/asset/", "/film/", "/poster/", "/thumb/", "/edited/"):
        if path.startswith(prefix):
            parts = urllib.parse.unquote(path[len(prefix):]).split("/")
            name = parts[0].removesuffix(".jpg") if prefix == "/thumb/" else parts[0]
            if name not in tester_videos():
                return "That video belongs to the studio's owner."
            if prefix == "/api/projects/" and len(parts) > 1 and parts[1] in CLOSED_ACTIONS:
                return "That is not open to testers."
    return None


def limits() -> dict:
    return {"claude": 60, "animate": 6, **(load_settings().get("sharing") or {}).get("daily", {})}


def used() -> dict:
    kept = _stored().get("used") or {}
    return kept.get("counts", {}) if kept.get("day") == date.today().isoformat() else {}


def spend(kind: str, amount: int = 1) -> str | None:
    """Count `amount` of a tester's daily allowance. Returns why not when it would go over; nothing is counted then."""
    counts, limit = used(), limits()[kind]
    if counts.get(kind, 0) + amount > limit:
        what = "scenes animated" if kind == "animate" else "writing requests"
        return f"Today's tester allowance is used up ({limit} {what} a day). It starts again tomorrow."
    _store({"used": {"day": date.today().isoformat(), "counts": {**counts, kind: counts.get(kind, 0) + amount}}})
    return None


def public_address(link: str) -> bool:
    """False for a link to this computer or the private network around it: a tester must not be able to make the
    studio read its own pages, the router's, or anything else only reachable from here."""
    host = urllib.parse.urlparse(link if re.match(r"https?://", link, re.I) else "https://" + link).hostname or ""
    try:
        found = {info[4][0] for info in socket.getaddrinfo(host, None)}
    except OSError:
        return True  # an address that does not exist is refused later, with the right words
    return all(ipaddress.ip_address(address).is_global for address in found)


# ---- the link ------------------------------------------------------------------------------------------------

def tunnel_tool() -> str | None:
    configured = (load_settings().get("sharing") or {}).get("cloudflared")
    for candidate in (configured, shutil.which("cloudflared"), "D:/_cache/cloudflared/cloudflared.exe",
                      "C:/Program Files (x86)/cloudflared/cloudflared.exe", "C:/Program Files/cloudflared/cloudflared.exe"):
        if candidate and Path(candidate).is_file():
            return str(candidate)
    return None


def start_tunnel(port: int = 8765) -> None:
    """Ask Cloudflare for a web address that reaches this studio. The address arrives a few seconds later in
    TUNNEL["link"]; a failure is put in TUNNEL["problem"]."""
    stop_tunnel()
    tool = tunnel_tool()
    if not tool:
        TUNNEL["problem"] = "missing"
        return
    TUNNEL.update(link=None, problem=None)
    process = subprocess.Popen([tool, "tunnel", "--no-autoupdate", "--url", f"http://127.0.0.1:{port}"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
    TUNNEL["process"] = process

    def watch():
        for line in process.stderr:
            found = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", line)
            if found and not TUNNEL["link"]:
                TUNNEL["link"] = found.group(0)
        if TUNNEL["process"] is process:  # it ended by itself: the link is gone
            TUNNEL.update(process=None, link=None, problem="The link stopped. Start sharing again for a new one.")
    threading.Thread(target=watch, daemon=True).start()


def stop_tunnel() -> None:
    process = TUNNEL["process"]
    TUNNEL.update(process=None, link=None, problem=None)
    if process and process.poll() is None:
        process.terminate()


def start(owner_password: str, port: int = 8765) -> str:
    """Switch sharing on. Returns the new tester password, to show the owner once."""
    if len(owner_password) < 8:
        raise ValueError("Choose a password of at least 8 characters for yourself.")
    set_password("owner", owner_password)
    tester = new_tester_password()
    _store({"on": True})
    start_tunnel(port)
    return tester


def stop() -> None:
    stop_tunnel()
    _store({"on": False})


def status() -> dict:
    """For the owner's Settings page. Never includes a password."""
    return {"on": on(), "link": TUNNEL["link"], "problem": TUNNEL["problem"], "tool": bool(tunnel_tool()),
            "videos": len(tester_videos()), "used": used(), "limits": limits()}
