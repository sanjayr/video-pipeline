"""Turns the reference scenes into ordinary videos of the studio, so they show under Videos and can be opened,
changed and built like any other.   python designed/examples/make_projects.py   (run from D:\\VideoPipeline)

A sample that already exists as a video is left alone: the owner may have changed it.
"""
import json
import subprocess
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from pipeline.project import load  # noqa: E402
from pipeline.settings import load_settings  # noqa: E402

SAMPLES = [
    # example file, product, title, look, music, brand, narration
    ("one-click", "sampleoneclick", "Sample: One click", "minimal", "corporate", ("#0E1116", "#EF852F", "#F4F1EA"),
     "Getting paid should take one click. Open the invoice, press send, and the money is on its way. Sent, seen, paid."),
    ("moon", "samplemoon", "Sample: How far is the Moon?", "editorial", "calm", ("#F2ECDF", "#2B5FA5", "#1E2433"),
     "How far is the Moon? Not as close as the pictures suggest. Drawn to scale, the gap is about thirty Earths wide."),
    ("grow", "samplegrow", "Sample: Time did the rest", "data", "upbeat", ("#0B1220", "#34D399", "#E6EDF7"),
     "Set aside ten thousand rupees a month for twenty years. You put in twenty four lakh; it can grow to nearly a crore."),
    ("world-routes", "sampleworldmap", "Sample: From Bengaluru (world map)", "data", "cinematic", ("#0A0F1E", "#F5B83D", "#E8EDF5"),
     "From Bengaluru, the world is closer than it looks. Dubai, Singapore, Tokyo, London, Sydney and New York: six flights, one map."),
    ("city-route", "samplecitymap", "Sample: Dinner is on its way (street map)", "minimal", "upbeat", ("#F4F2EC", "#E5484D", "#1A1C20"),
     "Dinner is on its way. From the kitchen to your door, three point four kilometres in twelve minutes. Delivered."),
    ("bar-race", "samplebarchart", "Sample: Who has the most people? (bar chart)", "editorial", "corporate", ("#F4EFE4", "#D9480F", "#1F1D1A"),
     "Who has the most people? For sixty years it was China. In twenty twenty three, India moved into first place."),
    ("donut", "sampledonut", "Sample: Where does a salary go? (donut chart)", "minimal", "calm", ("#111318", "#7C5CFF", "#F2F2F5"),
     "Where does a salary go? Rent, food, travel and everything else. Keep one fifth, and it adds up over a year."),
    ("year-grid", "sampleyeargrid", "Sample: Twenty minutes a day (dot grid)", "cinematic", "cinematic", ("#0D1B1E", "#F2C14E", "#F1EFE7"),
     "Twenty minutes a day does not sound like much. Over a year it is one hundred and twenty one hours: three full work weeks."),
]


def main() -> None:
    settings = load_settings()
    for example, product, title, look, music, (background, accent, text), narration in SAMPLES:
        folder = ROOT / "projects" / f"{product}-main-en-in"
        if (folder / "project.yaml").is_file():
            print("kept     ", folder.name)
            continue
        (folder / "film").mkdir(parents=True, exist_ok=True)
        (folder / "assets").mkdir(exist_ok=True)
        scene = (ROOT / "designed" / "examples" / f"{example}.tsx").read_text(encoding="utf-8").replace('"../src/kit"', '"../../src/kit"')
        (folder / "film" / "s01.tsx").write_text(scene, encoding="utf-8", newline="\n")
        (folder / "film" / "film.json").write_text(json.dumps({"planned": {"s01": 10}}, indent=1), encoding="utf-8")
        tune = folder / "assets" / f"music-studio-{music}.wav"
        done = subprocess.run([settings["sound"]["python"], str(ROOT / "pipeline" / "providers" / "synth.py"), "music", music, str(tune)],
                              capture_output=True, text=True)
        if done.returncode != 0 or not tune.is_file():
            raise SystemExit(f"the music for {product} could not be made: {done.stderr[-300:]}")
        data = {
            "schema_version": 1, "product": product, "cut": "main", "version": 1, "title": title, "language": "en-IN",
            "formats": ["16x9"], "budget": {"inr": 0, "usd": 0},
            "voice": {"provider": "kokoro", "model": "kokoro-v1", "params": {"speaker": "af_heart"}},
            "picture": {"provider": "dryrun", "model": "card"},
            "brand": {"background": background, "accent": accent, "text": text},
            "look": look, "music": {"file": f"assets/{tune.name}"},
            "scenes": [{
                "id": "s01", "narration": narration, "min_duration": 10, "final": True,
                "plan": {"title": title.removeprefix("Sample: "), "purpose": "A reference scene: it shows what the studio's animated scenes can look like."},
                "visual": {"prompt": f"The reference scene '{example}', drawn in code.",
                           "design": {"template": "title", "headline": title.removeprefix("Sample: "), "code": "film/s01.tsx"}},
            }],
        }
        (folder / "project.yaml").write_text(yaml.safe_dump(data, sort_keys=False, allow_unicode=True, width=1000), encoding="utf-8", newline="\n")
        load(folder)  # refuses a project file the studio would not accept
        print("made     ", folder.name)


main()
