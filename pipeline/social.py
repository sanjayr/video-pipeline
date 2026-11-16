"""Posting a finished video to YouTube, Instagram and LinkedIn, straight from the studio.

Each platform is reached through its own official interface, with the owner's own developer app:

- YouTube: the owner signs in with Google once (a "Desktop app" OAuth client; keys YOUTUBE_CLIENT_ID and
  YOUTUBE_CLIENT_SECRET). The studio keeps the refresh token and uploads with the resumable protocol.
- LinkedIn: the owner signs in once (keys LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET; products "Share on
  LinkedIn" and "Sign In with LinkedIn using OpenID Connect"), or pastes a token from the Developer Portal as
  LINKEDIN_TOKEN. Tokens last 60 days. Posts go to the owner's own profile.
- Instagram: the owner pastes a long-lived token from the Meta App Dashboard as INSTAGRAM_TOKEN (Instagram's
  sign-in will not return to an http address on this computer). The video is posted as a Reel.

Client ids, secrets and pasted tokens live in the keys file; what a sign-in returns is kept beside it in
social-tokens.json, never in the repository. Nothing here prints a secret. Every network call goes through
`_http`, so the tests can stand in for the three services.
"""
import base64
import hashlib
import json
import os
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

from .settings import load_keys, load_settings, save_keys

PLATFORMS = {"youtube": "YouTube", "instagram": "Instagram", "linkedin": "LinkedIn"}
NEEDS = {
    "youtube": ["YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET"],
    "linkedin": ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"],
    "instagram": ["INSTAGRAM_TOKEN"],
}
YOUTUBE_SCOPES = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.force-ssl"
LINKEDIN_SCOPES = "openid profile w_member_social"
PENDING = {}  # sign-ins that have been started: state -> {"platform", "verifier", "redirect"}


class SocialError(Exception):
    pass


def _http(method: str, url: str, headers: dict | None = None, data=None, length: int | None = None, timeout: int = 120):
    """One request. `data` is bytes or an open file. Returns (status, headers with lower-case names, body bytes);
    an answer that is an error still comes back, so the caller can say what the service said."""
    headers = dict(headers or {})
    if length is not None:
        headers["Content-Length"] = str(length)
    request = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return response.status, {k.lower(): v for k, v in response.headers.items()}, response.read()
    except urllib.error.HTTPError as error:
        return error.code, {k.lower(): v for k, v in error.headers.items()}, error.read()
    except (urllib.error.URLError, TimeoutError, OSError) as error:
        raise SocialError(f"The internet connection failed while talking to {urllib.parse.urlparse(url).netloc}: {error}") from None


def _json(body: bytes) -> dict:
    try:
        found = json.loads(body.decode("utf-8", "replace") or "{}")
        return found if isinstance(found, dict) else {}
    except json.JSONDecodeError:
        return {}


def _why(status: int, body: bytes) -> str:
    """What a service said went wrong, in its own words, without anything secret."""
    data = _json(body)
    error = data.get("error")
    said = (error.get("message") if isinstance(error, dict) else error) or data.get("error_description") or data.get("message") \
        or (data.get("debug_info") or {}).get("message") or body.decode("utf-8", "replace")[:200]
    return f"{said} (code {status})".strip()


def _form(fields: dict) -> bytes:
    return urllib.parse.urlencode(fields).encode()


def _keys() -> dict:
    try:
        return load_keys(load_settings())
    except OSError:
        return {}


def tokens_file() -> Path:
    return Path(os.environ.get("VIDPIPE_SOCIAL") or Path(os.environ.get("VIDPIPE_KEYS") or load_settings()["keys_file"]).with_name("social-tokens.json"))


def _tokens() -> dict:
    try:
        return json.loads(tokens_file().read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def _remember(platform: str, values: dict | None) -> None:
    kept = _tokens()
    if values is None:
        kept.pop(platform, None)
    else:
        kept[platform] = {**kept.get(platform, {}), **values}
    path = tokens_file()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(kept, indent=2), encoding="utf-8")


def _mark(token: str) -> str:
    """A fingerprint of a pasted token, to notice when the owner has replaced it."""
    return hashlib.sha256(token.encode()).hexdigest()[:16]


# ---- which accounts are connected ------------------------------------------------------------------------------

def status() -> list:
    """For the website: each platform, whether it can post, as whom, and what is missing. No network calls."""
    keys, kept = _keys(), _tokens()
    result = []
    for platform, name in PLATFORMS.items():
        saved = kept.get(platform, {})
        missing = [key for key in NEEDS[platform] if not keys.get(key)]
        pasted = keys.get(f"{platform.upper()}_TOKEN") if platform != "youtube" else None
        if platform == "youtube":
            connected = bool(saved.get("refresh_token")) and not missing
        elif platform == "linkedin":
            connected = bool(pasted) or (bool(saved.get("access_token")) and saved.get("expires_at", 0) > time.time())
            missing = [] if pasted else missing
        else:
            connected = bool(pasted)
        expires = None if platform == "youtube" or pasted or not connected else saved.get("expires_at")
        result.append({"id": platform, "name": name, "connected": connected, "account": saved.get("account") if connected else None,
                       "missing": [] if connected else missing, "signs_in": platform != "instagram" and not pasted,
                       "expires": datetime.fromtimestamp(expires, timezone.utc).date().isoformat() if expires else None})
    return result


def set_keys(platform: str, values: dict) -> None:
    """Keep the keys the owner pasted on the Settings page for one platform. Only that platform's own key names are
    taken, each a single line of ordinary characters; nothing is echoed back."""
    allowed = set(NEEDS.get(platform, [])) | ({"LINKEDIN_TOKEN"} if platform == "linkedin" else set())
    kept = {}
    for name, value in (values or {}).items():
        value = str(value).strip()
        if name not in allowed or not value:
            continue
        if len(value) > 2000 or any(ch.isspace() or ord(ch) < 33 for ch in value):
            raise SocialError(f"{name} should be one line with no spaces. Copy it again from the platform's page.")
        kept[name] = value
    if not kept:
        raise SocialError("Paste the keys first.")
    save_keys(load_settings(), kept)


def disconnect(platform: str) -> None:
    if platform in PLATFORMS:
        _remember(platform, None)


# ---- signing in (YouTube and LinkedIn) -------------------------------------------------------------------------

def connect_url(platform: str, port: int = 8765) -> str:
    """The address to send the owner's browser to. They sign in there and come back to /oauth/<platform>."""
    keys = _keys()
    missing = [key for key in NEEDS.get(platform, ["?"]) if not keys.get(key)]
    if platform not in ("youtube", "linkedin") or missing:
        raise SocialError(f"Add {' and '.join(missing) or 'the keys'} to the keys file first, then restart the studio.")
    state = secrets.token_urlsafe(16)
    if platform == "youtube":
        verifier = secrets.token_urlsafe(48)
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
        redirect = f"http://127.0.0.1:{port}/oauth/youtube"
        PENDING[state] = {"platform": platform, "verifier": verifier, "redirect": redirect}
        return "https://accounts.google.com/o/oauth2/v2/auth?" + urllib.parse.urlencode({
            "client_id": keys["YOUTUBE_CLIENT_ID"], "redirect_uri": redirect, "response_type": "code", "scope": YOUTUBE_SCOPES,
            "state": state, "code_challenge": challenge, "code_challenge_method": "S256", "access_type": "offline", "prompt": "consent"})
    redirect = f"http://localhost:{port}/oauth/linkedin"
    PENDING[state] = {"platform": platform, "redirect": redirect}
    return "https://www.linkedin.com/oauth/v2/authorization?" + urllib.parse.urlencode({
        "response_type": "code", "client_id": keys["LINKEDIN_CLIENT_ID"], "redirect_uri": redirect, "state": state,
        "scope": LINKEDIN_SCOPES}, quote_via=urllib.parse.quote)


def finish(platform: str, code: str, state: str) -> str:
    """The owner has come back from signing in: swap the code for tokens and keep them. Returns the account's name."""
    started = PENDING.pop(state, None)
    if not started or started["platform"] != platform or not code:
        raise SocialError("That sign-in was not started from this studio, or was already used. Press Connect again.")
    keys = _keys()
    if platform == "youtube":
        status_code, _, body = _http("POST", "https://oauth2.googleapis.com/token", {"Content-Type": "application/x-www-form-urlencoded"}, _form({
            "client_id": keys["YOUTUBE_CLIENT_ID"], "client_secret": keys["YOUTUBE_CLIENT_SECRET"], "code": code,
            "code_verifier": started["verifier"], "grant_type": "authorization_code", "redirect_uri": started["redirect"]}))
        data = _json(body)
        if status_code != 200 or not data.get("refresh_token"):
            raise SocialError("Google did not complete the sign-in: " + _why(status_code, body))
        _remember("youtube", {"refresh_token": data["refresh_token"], "access_token": data["access_token"],
                              "expires_at": time.time() + int(data.get("expires_in", 3600)) - 60, "account": None})
        _, _, body = _http("GET", "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
                           {"Authorization": f"Bearer {data['access_token']}"})
        items = _json(body).get("items") or []
        account = items[0]["snippet"]["title"] if items else "your YouTube channel"
        _remember("youtube", {"account": account})
        return account
    status_code, _, body = _http("POST", "https://www.linkedin.com/oauth/v2/accessToken", {"Content-Type": "application/x-www-form-urlencoded"}, _form({
        "grant_type": "authorization_code", "code": code, "client_id": keys["LINKEDIN_CLIENT_ID"],
        "client_secret": keys["LINKEDIN_CLIENT_SECRET"], "redirect_uri": started["redirect"]}))
    data = _json(body)
    if status_code != 200 or not data.get("access_token"):
        raise SocialError("LinkedIn did not complete the sign-in: " + _why(status_code, body))
    person, account = _linkedin_person(data["access_token"])
    _remember("linkedin", {"access_token": data["access_token"], "expires_at": time.time() + int(data.get("expires_in", 5184000)) - 3600,
                           "person": person, "account": account, "mark": None})
    return account


# ---- YouTube ---------------------------------------------------------------------------------------------------

def _youtube_token() -> str:
    keys, saved = _keys(), _tokens().get("youtube", {})
    if not saved.get("refresh_token"):
        raise SocialError("YouTube is not connected. Connect it under Settings.")
    if saved.get("access_token") and saved.get("expires_at", 0) > time.time():
        return saved["access_token"]
    status_code, _, body = _http("POST", "https://oauth2.googleapis.com/token", {"Content-Type": "application/x-www-form-urlencoded"}, _form({
        "client_id": keys.get("YOUTUBE_CLIENT_ID", ""), "client_secret": keys.get("YOUTUBE_CLIENT_SECRET", ""),
        "refresh_token": saved["refresh_token"], "grant_type": "refresh_token"}))
    data = _json(body)
    if status_code != 200 or not data.get("access_token"):
        raise SocialError("Google no longer accepts the saved sign-in. Connect YouTube again under Settings. (" + _why(status_code, body) + ")")
    _remember("youtube", {"access_token": data["access_token"], "expires_at": time.time() + int(data.get("expires_in", 3600)) - 60})
    return data["access_token"]


def post_youtube(video: Path, title: str, text: str, privacy: str = "private", language: str = "en", short: bool = False,
                 captions: Path | None = None, thumbnail: Path | None = None, say=print) -> dict:
    token = _youtube_token()
    size = video.stat().st_size
    body = json.dumps({"snippet": {"title": title[:100], "description": text[:4900], "categoryId": "22", "defaultLanguage": language},
                       "status": {"privacyStatus": privacy if privacy in ("private", "unlisted", "public") else "private",
                                  "selfDeclaredMadeForKids": False}}).encode()
    status_code, headers, answer = _http(
        "POST", "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
        {"Authorization": f"Bearer {token}", "Content-Type": "application/json; charset=UTF-8",
         "X-Upload-Content-Length": str(size), "X-Upload-Content-Type": "video/mp4"}, body)
    if status_code != 200 or not headers.get("location"):
        raise SocialError("YouTube did not accept the upload: " + _why(status_code, answer))
    say(f"youtube   ..   uploading {size / 1e6:.0f} MB")
    with open(video, "rb") as stream:
        status_code, _, answer = _http("PUT", headers["location"], {"Authorization": f"Bearer {token}", "Content-Type": "video/mp4"},
                                       stream, length=size, timeout=3600)
    video_id = _json(answer).get("id")
    if status_code not in (200, 201) or not video_id:
        raise SocialError("YouTube stopped the upload: " + _why(status_code, answer))
    # Extras never undo a finished upload: each is tried and, if refused, mentioned.
    if thumbnail and thumbnail.is_file() and not short:
        with open(thumbnail, "rb") as stream:
            status_code, _, answer = _http("POST", f"https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId={video_id}",
                                           {"Authorization": f"Bearer {token}", "Content-Type": "image/jpeg"}, stream,
                                           length=thumbnail.stat().st_size)
        say("youtube   ok   thumbnail set" if status_code == 200 else f"youtube   --   thumbnail not set: {_why(status_code, answer)}")
    if captions and captions.is_file():
        boundary = "studio" + secrets.token_hex(8)
        meta = json.dumps({"snippet": {"videoId": video_id, "language": language, "name": ""}})
        payload = (f"--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{meta}\r\n"
                   f"--{boundary}\r\nContent-Type: application/octet-stream\r\n\r\n").encode() + captions.read_bytes() + f"\r\n--{boundary}--\r\n".encode()
        status_code, _, answer = _http("POST", "https://www.googleapis.com/upload/youtube/v3/captions?uploadType=multipart&part=snippet",
                                       {"Authorization": f"Bearer {token}", "Content-Type": f"multipart/related; boundary={boundary}"}, payload)
        say("youtube   ok   captions added" if status_code == 200 else f"youtube   --   captions not added: {_why(status_code, answer)}")
    return {"id": video_id, "url": f"https://www.youtube.com/shorts/{video_id}" if short else f"https://youtu.be/{video_id}"}


# ---- LinkedIn --------------------------------------------------------------------------------------------------

def _linkedin_person(token: str) -> tuple:
    status_code, _, body = _http("GET", "https://api.linkedin.com/v2/userinfo", {"Authorization": f"Bearer {token}"})
    data = _json(body)
    if status_code != 200 or not data.get("sub"):
        raise SocialError("LinkedIn would not say whose account this is: " + _why(status_code, body)
                          + ". The app needs the product \"Sign In with LinkedIn using OpenID Connect\".")
    return f"urn:li:person:{data['sub']}", data.get("name") or "your LinkedIn profile"


def _linkedin() -> tuple:
    """(token, person URN) from a pasted token, or from the saved sign-in."""
    keys, saved = _keys(), _tokens().get("linkedin", {})
    pasted = keys.get("LINKEDIN_TOKEN")
    if pasted:
        if saved.get("mark") != _mark(pasted) or not saved.get("person"):
            person, account = _linkedin_person(pasted)
            _remember("linkedin", {"mark": _mark(pasted), "person": person, "account": account})
            return pasted, person
        return pasted, saved["person"]
    if not saved.get("access_token"):
        raise SocialError("LinkedIn is not connected. Connect it under Settings.")
    if saved.get("expires_at", 0) <= time.time():
        raise SocialError("The LinkedIn sign-in has run out (it lasts 60 days). Connect LinkedIn again under Settings.")
    return saved["access_token"], saved["person"]


def post_linkedin(video: Path, title: str, text: str, say=print, wait=time.sleep) -> dict:
    token, person = _linkedin()
    version = load_settings()["social"]["linkedin_version"]
    rest = {"Authorization": f"Bearer {token}", "Linkedin-Version": version, "X-Restli-Protocol-Version": "2.0.0",
            "Content-Type": "application/json"}
    size = video.stat().st_size
    status_code, _, body = _http("POST", "https://api.linkedin.com/rest/videos?action=initializeUpload", rest, json.dumps(
        {"initializeUploadRequest": {"owner": person, "fileSizeBytes": size, "uploadCaptions": False, "uploadThumbnail": False}}).encode())
    value = _json(body).get("value") or {}
    if status_code != 200 or not value.get("uploadInstructions"):
        raise SocialError("LinkedIn did not accept the upload: " + _why(status_code, body))
    parts = []
    say(f"linkedin  ..   uploading {size / 1e6:.0f} MB in {len(value['uploadInstructions'])} parts")
    with open(video, "rb") as stream:
        for part in value["uploadInstructions"]:
            stream.seek(part["firstByte"])
            chunk = stream.read(part["lastByte"] - part["firstByte"] + 1)
            status_code, headers, body = _http("PUT", part["uploadUrl"], {"Content-Type": "application/octet-stream"}, chunk, timeout=900)
            if status_code not in (200, 201) or not headers.get("etag"):
                raise SocialError("LinkedIn stopped the upload part-way: " + _why(status_code, body))
            parts.append(headers["etag"].strip('"'))
    status_code, _, body = _http("POST", "https://api.linkedin.com/rest/videos?action=finalizeUpload", rest, json.dumps(
        {"finalizeUploadRequest": {"video": value["video"], "uploadToken": value.get("uploadToken", ""), "uploadedPartIds": parts}}).encode())
    if status_code not in (200, 201, 204):
        raise SocialError("LinkedIn could not put the upload together: " + _why(status_code, body))
    say("linkedin  ..   LinkedIn is preparing the video")
    for _ in range(60):  # up to ten minutes
        status_code, _, body = _http("GET", "https://api.linkedin.com/rest/videos/" + urllib.parse.quote(value["video"], safe=""), rest)
        state = _json(body).get("status")
        if state == "AVAILABLE":
            break
        if state == "PROCESSING_FAILED":
            raise SocialError("LinkedIn could not process the video: " + str(_json(body).get("processingFailureReason") or "no reason given"))
        wait(10)
    else:
        raise SocialError("LinkedIn was still preparing the video after ten minutes. Nothing was posted; try again later.")
    status_code, headers, body = _http("POST", "https://api.linkedin.com/rest/posts", rest, json.dumps({
        "author": person, "commentary": text[:2900], "visibility": "PUBLIC",
        "distribution": {"feedDistribution": "MAIN_FEED", "targetEntities": [], "thirdPartyDistributionChannels": []},
        "content": {"media": {"title": title[:200], "id": value["video"]}}, "lifecycleState": "PUBLISHED",
        "isReshareDisabledByAuthor": False}).encode())
    urn = headers.get("x-restli-id")
    if status_code != 201 or not urn:
        raise SocialError("LinkedIn uploaded the video but would not post it: " + _why(status_code, body))
    return {"id": urn, "url": f"https://www.linkedin.com/feed/update/{urn}/"}


# ---- Instagram -------------------------------------------------------------------------------------------------

def _instagram() -> tuple:
    """(token, host, account id). A token from Instagram's own sign-in works on graph.instagram.com; one from
    Facebook's works on graph.facebook.com, through the Facebook Page the Instagram account is linked to."""
    token = _keys().get("INSTAGRAM_TOKEN")
    if not token:
        raise SocialError("Instagram is not connected. Add INSTAGRAM_TOKEN to the keys file and restart the studio.")
    saved = _tokens().get("instagram", {})
    if saved.get("mark") == _mark(token) and saved.get("user"):
        return token, saved["host"], saved["user"]
    version = load_settings()["social"]["instagram_version"]
    status_code, _, body = _http("GET", f"https://graph.instagram.com/{version}/me?fields=user_id,username&access_token={urllib.parse.quote(token)}")
    data = _json(body)
    data = (data.get("data") or [data])[0] if isinstance(data.get("data"), list) else data
    host, user, account = "graph.instagram.com", data.get("user_id"), data.get("username")
    if status_code != 200 or not user:
        first = _why(status_code, body)
        status_code, _, body = _http("GET", f"https://graph.facebook.com/{version}/me/accounts?fields=instagram_business_account{{id,username}}"
                                            f"&access_token={urllib.parse.quote(token)}")
        linked = [page["instagram_business_account"] for page in _json(body).get("data") or [] if page.get("instagram_business_account")]
        if status_code != 200 or not linked:
            raise SocialError("Instagram did not accept INSTAGRAM_TOKEN: " + first + ". Make a new token in the Meta App Dashboard.")
        host, user, account = "graph.facebook.com", linked[0]["id"], linked[0].get("username")
    _remember("instagram", {"mark": _mark(token), "host": host, "user": str(user), "account": "@" + account if account else "your Instagram account"})
    return token, host, str(user)


def post_instagram(video: Path, text: str, say=print, wait=time.sleep) -> dict:
    token, host, user = _instagram()
    version = load_settings()["social"]["instagram_version"]
    size = video.stat().st_size
    if size > 300 * 1024 * 1024:
        raise SocialError("Instagram takes Reels up to 300 MB; this file is larger.")
    status_code, _, body = _http("POST", f"https://{host}/{version}/{user}/media", {"Content-Type": "application/x-www-form-urlencoded"}, _form(
        {"media_type": "REELS", "upload_type": "resumable", "caption": text[:2200], "access_token": token}))
    container = _json(body)
    if status_code != 200 or not container.get("id") or not container.get("uri"):
        hint = (" Instagram only lets a file be sent from this computer with a token made through Facebook Login for Business "
                "(an Instagram account linked to a Facebook Page). See the User Guide.") if host == "graph.instagram.com" else ""
        raise SocialError("Instagram did not accept the upload: " + _why(status_code, body) + "." + hint)
    say(f"instagram ..   uploading {size / 1e6:.0f} MB")
    with open(video, "rb") as stream:
        status_code, _, body = _http("POST", container["uri"], {"Authorization": f"OAuth {token}", "offset": "0", "file_size": str(size)},
                                     stream, length=size, timeout=3600)
    if status_code != 200 or _json(body).get("success") is False:
        raise SocialError("Instagram stopped the upload: " + _why(status_code, body))
    say("instagram ..   Instagram is preparing the Reel")
    for _ in range(40):  # up to ten minutes
        status_code, _, body = _http("GET", f"https://{host}/{version}/{container['id']}?fields=status_code,status&access_token={urllib.parse.quote(token)}")
        state = _json(body).get("status_code")
        if state == "FINISHED":
            break
        if state in ("ERROR", "EXPIRED"):
            raise SocialError("Instagram could not process the video: " + str(_json(body).get("status") or state))
        wait(15)
    else:
        raise SocialError("Instagram was still preparing the Reel after ten minutes. Nothing was posted; try again later.")
    status_code, _, body = _http("POST", f"https://{host}/{version}/{user}/media_publish", {"Content-Type": "application/x-www-form-urlencoded"},
                                 _form({"creation_id": container["id"], "access_token": token}))
    media = _json(body).get("id")
    if status_code != 200 or not media:
        raise SocialError("Instagram prepared the Reel but would not publish it: " + _why(status_code, body))
    _, _, body = _http("GET", f"https://{host}/{version}/{media}?fields=permalink&access_token={urllib.parse.quote(token)}")
    return {"id": media, "url": _json(body).get("permalink") or "https://www.instagram.com/"}


# ---- one video, the platforms asked for ------------------------------------------------------------------------

def history(project_dir: Path) -> list:
    """Every post made from this video, newest first."""
    path = Path(project_dir) / "posts.jsonl"
    if not path.is_file():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()][::-1]


def post(project_dir: Path, wanted: list, title: str, text: str, privacy: str = "private", say=print) -> list:
    """Post this video's finished files. wanted: [{"platform", "file"}], file being a name in renders/. Each platform
    is tried on its own, so one refusal does not stop the others. Returns the posts made; raises SocialError
    naming what failed if any did."""
    project_dir = Path(project_dir)
    renders = project_dir / "renders"
    language, choice = "en", 1
    try:
        import yaml
        saved = yaml.safe_load((project_dir / "project.yaml").read_text(encoding="utf-8"))
        language = str(saved.get("language", "en")).split("-")[0]
        choice = int((saved.get("thumbnail") or {}).get("choice") or 1)  # the thumbnail the owner picked
    except (OSError, AttributeError, ValueError):
        pass
    made, failed = [], []
    for item in wanted:
        platform, video = item.get("platform"), renders / Path(str(item.get("file", ""))).name
        if platform not in PLATFORMS or not video.is_file() or video.suffix != ".mp4":
            failed.append(f"{PLATFORMS.get(platform, platform)}: that finished file is not there. Build the video first.")
            continue
        say(f"{platform:9} ..   posting {video.name}")
        try:
            if platform == "youtube":
                captions = project_dir / "build" / "captions.srt"
                thumbs = sorted(renders.glob(f"*_thumb{choice}.jpg")) or sorted(renders.glob("*_thumb*.jpg"))
                done = post_youtube(video, title, text, privacy, language, short="_9x16_" in video.name, captions=captions,
                                    thumbnail=thumbs[0] if thumbs else None, say=say)
            elif platform == "linkedin":
                done = post_linkedin(video, title, text, say=say)
            else:
                done = post_instagram(video, text, say=say)
        except SocialError as error:
            failed.append(f"{PLATFORMS[platform]}: {error}")
            say(f"{platform:9} FAIL {error}")
            continue
        record = {"platform": platform, "url": done["url"], "id": done["id"], "file": video.name, "title": title,
                  **({"privacy": privacy} if platform == "youtube" else {}),
                  "posted": datetime.now(timezone.utc).isoformat(timespec="seconds")}
        with (project_dir / "posts.jsonl").open("a", encoding="utf-8") as log:
            log.write(json.dumps(record, ensure_ascii=False) + "\n")
        made.append(record)
        say(f"{platform:9} ok   {done['url']}")
    if failed:
        raise SocialError(" ".join(failed))
    return made
