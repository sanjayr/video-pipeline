"""Sarvam AI text-to-speech (Bulbul models): Indian-accent narration.

Needs SARVAM_API_KEY in the keys file. Prices and limits live in config/settings.yaml.
"""
import base64
import json
import time
import urllib.error
import urllib.request
from pathlib import Path

from .. import ff
from ..settings import load_keys

URL = "https://api.sarvam.ai/text-to-speech"


class SarvamVoice:
    def __init__(self, settings: dict):
        self.settings = settings
        self.config = settings["providers"]["sarvam"]
        self.rate = settings["voice"]["sample_rate"]

    def cost(self, request: dict) -> dict:
        rates = self.config["inr_per_10k_chars"]
        if request["model"] not in rates:
            raise ValueError(f"No price for Sarvam model '{request['model']}' in config/settings.yaml")
        return {"usd": 0, "inr": round(len(request["text"]) / 10000 * rates[request["model"]], 4)}

    def synthesize(self, request: dict, out: Path) -> None:
        if len(request["text"]) > self.config["max_chars"]:
            raise ValueError(f"Scene {request['scene']} narration is {len(request['text'])} characters; "
                             f"Sarvam allows {self.config['max_chars']} per request. Split the scene.")
        key = load_keys(self.settings).get("SARVAM_API_KEY")
        if not key:
            raise RuntimeError(f"SARVAM_API_KEY is missing from {self.settings['keys_file']}")
        body = {"text": request["text"], "language_code": request["language"], "model": request["model"],
                "speech_sample_rate": self.rate, "output_audio_codec": "wav", **request["params"]}
        audios = self._post(body, key)["audios"]

        parts = []
        try:
            for i, audio in enumerate(audios):  # decode each piece separately, then join
                part = out.with_name(f"{out.stem}.part{i}.wav")
                part.write_bytes(base64.b64decode(audio))
                parts.append(part)
            inputs = [x for part in parts for x in ("-i", part)]
            graph = "".join(f"[{i}:a]" for i in range(len(parts))) + f"concat=n={len(parts)}:v=0:a=1[a]"
            ff.ffmpeg([*inputs, "-filter_complex", graph, "-map", "[a]",
                       "-ar", self.rate, "-ac", 1, "-c:a", "pcm_s16le", out])
        finally:
            for part in parts:
                part.unlink(missing_ok=True)

    def _post(self, body: dict, key: str) -> dict:
        data = json.dumps(body).encode("utf-8")
        for attempt in range(4):
            request = urllib.request.Request(URL, data=data, method="POST", headers={
                "api-subscription-key": key, "Content-Type": "application/json"})
            try:
                with urllib.request.urlopen(request, timeout=120) as response:
                    return json.load(response)
            except urllib.error.HTTPError as error:
                detail = error.read().decode("utf-8", errors="replace")[:300]
                if error.code == 402:
                    raise RuntimeError("Sarvam credits are exhausted. Top up, then run again.") from None
                if error.code in (429, 500, 502, 503, 504) and attempt < 3:
                    time.sleep(2 ** attempt * 2)
                    continue
                raise RuntimeError(f"Sarvam returned HTTP {error.code}: {detail}") from None
            except urllib.error.URLError as error:
                if attempt < 3:
                    time.sleep(2 ** attempt * 2)
                    continue
                raise RuntimeError(f"Could not reach Sarvam: {error.reason}") from None
