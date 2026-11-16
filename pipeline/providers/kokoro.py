"""The built-in voice: Kokoro, a speech model that runs on this computer. Free, no key, no internet.

It speaks English and Hindi. The model and the Python that runs it live outside the studio (see
`providers.kokoro` in config/settings.yaml); each line is spoken by a short helper, kokoro_say.py.
"""
import subprocess
from pathlib import Path

from .. import ff


class KokoroVoice:
    def __init__(self, settings: dict):
        self.config = settings["providers"]["kokoro"]
        self.rate = settings["voice"]["sample_rate"]

    def cost(self, request: dict) -> dict:
        return {"usd": 0, "inr": 0}

    def synthesize(self, request: dict, out: Path) -> None:
        language = self.config["languages"].get(request["language"])
        if not language:
            raise ValueError("The built-in voice speaks English and Hindi only. Choose Sarvam AI for "
                             f"{request['language']}, or the test tone to check timing.")
        python = Path(self.config["python"])
        if not python.is_file() or not Path(self.config["model"]).is_file():
            raise RuntimeError(f"The built-in voice is not installed on this computer ({python} or its model is missing).")
        params = request["params"]
        voice = params.get("speaker") or language["voices"][0]
        raw = out.with_name(out.stem + ".kokoro.wav")
        try:
            done = subprocess.run(
                [str(python), str(Path(__file__).with_name("kokoro_say.py")), self.config["model"], self.config["voices"],
                 voice, language["code"], str(params.get("pace", 1.0)), str(raw)],
                input=request["text"].encode("utf-8"), capture_output=True, timeout=600)
            if done.returncode != 0 or not raw.is_file():
                raise RuntimeError("The built-in voice could not say this line: "
                                   + done.stderr.decode("utf-8", errors="replace").strip()[-300:])
            ff.ffmpeg(["-i", raw, "-ar", self.rate, "-ac", 1, "-c:a", "pcm_s16le", out])
        finally:
            raw.unlink(missing_ok=True)
