import json
import shutil
from pathlib import Path

import pytest
import yaml

from pipeline import backup, captions, media, release
from pipeline.project import ProjectError, deliverable_name, load, spoken_text
from pipeline.run import Stop, run
from pipeline.settings import ROOT

FIXTURE = ROOT / "projects" / "fixture-5s"


@pytest.fixture
def project(tmp_path, monkeypatch):
    """A private copy of the fixture project with its own empty cache."""
    monkeypatch.setenv("VIDPIPE_CACHE", str(tmp_path / "cache"))
    target = tmp_path / "fixture-5s"
    target.mkdir()
    shutil.copy(FIXTURE / "project.yaml", target / "project.yaml")
    return target


def edit(project: Path, change) -> None:
    path = project / "project.yaml"
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    change(data)
    path.write_text(yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")


def quiet(*_):
    pass


def test_second_run_is_all_cache_hits(project):
    first = run(project, say=quiet)
    assert first["run"]["cache_misses"] == 10 and first["run"]["cache_hits"] == 0
    assert all(d["qc"]["passed"] for d in first["deliverables"])
    assert (project / "renders" / "fixture_test5_v001_16x9_en-IN_1080p.mp4").is_file()
    names = sorted(p.name for p in (project / "renders").iterdir())
    assert names == [
        "fixture_test5_v001_16x9_en-IN_1080p.mp4", "fixture_test5_v001_1x1_en-IN_1080p.mp4",
        "fixture_test5_v001_4x5_en-IN_1080p.mp4", "fixture_test5_v001_9x16_en-IN_1080p.mp4",
        "fixture_test5_v001_9x16_en-IN_720p_whatsapp.mp4",
        "fixture_test5_v001_en-IN.srt", "fixture_test5_v001_en-IN.vtt",
    ]
    whatsapp = first["deliverables"][-1]
    assert whatsapp["variant"] == "whatsapp" and whatsapp["qc"]["checks"]["no_b_frames"] == "ok"
    assert all(d["qc"]["checks"]["loudness"] == "ok" for d in first["deliverables"])

    second = run(project, say=quiet)
    assert second["run"]["cache_misses"] == 0 and second["run"]["cache_hits"] == 10
    assert [d["sha256"] for d in second["deliverables"]] == [d["sha256"] for d in first["deliverables"]]


def test_editing_one_scene_regenerates_only_that_scene(project):
    run(project, say=quiet)
    edit(project, lambda d: d["scenes"][1].update(narration="Call us today."))
    again = run(project, say=quiet)
    assert [v["cached"] for v in again["voice"]] == [True, False]
    assert [c["cached"] for c in again["clips"]] == [True, True]


def test_new_take_does_not_overwrite_the_old_one(project):
    first = run(project, until="picture", say=quiet)
    edit(project, lambda d: d["scenes"][0].update(picture_take=2))
    second = run(project, until="picture", say=quiet)
    assert second["clips"][0]["key"] != first["clips"][0]["key"]
    edit(project, lambda d: d["scenes"][0].update(picture_take=1))
    assert run(project, until="picture", say=quiet)["clips"][0]["cached"]


def test_budget_blocks_before_spending(project):
    edit(project, lambda d: d["picture"].update(params={"fake_usd_per_second": 0.1}))
    with pytest.raises(Stop, match="Over budget"):
        run(project, say=quiet)
    assert not list((project.parent / "cache").glob("clip/*/*.mp4"))


def test_paid_generation_needs_approval(project):
    def priced(d):
        d["picture"]["params"] = {"fake_usd_per_second": 0.1}
        d["budget"]["usd"] = 5
    edit(project, priced)
    with pytest.raises(Stop, match="--approve"):
        run(project, say=quiet)
    manifest = run(project, approve=True, say=quiet)
    assert manifest["run"]["spent"]["usd"] == 0.5


def test_invalid_project_is_rejected(project):
    edit(project, lambda d: d.update(language="english", product="Fin Shield"))
    with pytest.raises(ProjectError) as error:
        load(project)
    assert "language" in str(error.value) and "product" in str(error.value)


def test_whatsapp_format_must_be_a_listed_format(project):
    edit(project, lambda d: d.update(formats=["16x9"], whatsapp_formats=["9x16"]))
    with pytest.raises(ProjectError, match="whatsapp_formats: 9x16"):
        load(project)


def test_duplicate_scene_ids_are_rejected(project):
    edit(project, lambda d: d["scenes"][1].update(id="s01"))
    with pytest.raises(ProjectError, match="duplicate id s01"):
        load(project)


def test_pronunciation_changes_speech_not_captions():
    table = {"GST": "gee ess tee", "CA": "chartered accountant"}
    scene = {"narration": "Your CA files GST for CAs."}
    assert spoken_text(scene, table) == "Your chartered accountant files gee ess tee for CAs."
    assert spoken_text({"narration": "x", "tts_text": "spoken"}, table) == "spoken"


def test_deliverable_names():
    project = {"product": "finshield", "cut": "promo60", "version": 3, "language": "kn-IN"}
    assert deliverable_name(project, "9x16", 1080, "whatsapp") == "finshield_promo60_v003_9x16_kn-IN_1080p_whatsapp.mp4"


CAPTIONS = {"max_chars_per_line": 42, "max_lines": 2}


def test_long_narration_is_split_into_timed_cues():
    narration = ("FinShield watches every bank login, flags unusual activity within seconds, "
                 "and sends your chartered accountant a clear report before the month closes.")
    cues = captions.build_cues([{"start": 10.0, "voice_seconds": 9.0, "narration": narration}], CAPTIONS)
    assert len(cues) == 2 and all(len(line) <= 42 for c in cues for line in c["lines"])
    assert " ".join(line for c in cues for line in c["lines"]) == narration
    assert cues[0]["start"] == 10.0 and cues[0]["end"] == cues[1]["start"] and cues[1]["end"] == 19.0
    assert captions.check(cues, 20.0, CAPTIONS) == []
    assert captions.check(cues, 16.0, CAPTIONS) == ["cue 2 ends after the video"]


def test_caption_files():
    cues = [{"start": 0.0, "end": 2.2, "lines": ["ನಮಸ್ಕಾರ", "second line"]}, {"start": 3661.5, "end": 3662.0, "lines": ["x"]}]
    assert captions.to_srt(cues).splitlines() == [
        "1", "00:00:00,000 --> 00:00:02,200", "ನಮಸ್ಕಾರ", "second line", "",
        "2", "01:01:01,500 --> 01:01:02,000", "x"]
    assert captions.to_vtt(cues).splitlines()[:4] == [
        "WEBVTT", "", "00:00:00.000 --> 00:00:02.200", "ನಮಸ್ಕಾರ"]


def test_whatsapp_bitrate_shrinks_with_length():
    config = {"short_side": 720, "max_mb": 16, "fill": 0.92, "max_video_kbps": 2500, "audio_kbps": 96}
    short = media.whatsapp_plan(1080, 1920, 20, config)
    long = media.whatsapp_plan(1920, 1080, 240, config)
    assert (short["width"], short["height"], short["video_kbps"]) == (720, 1280, 2500)
    assert (long["width"], long["height"]) == (1280, 720)
    assert (long["video_kbps"] + long["audio_kbps"]) * 1000 / 8 * 240 < 16 * 1024 * 1024 * 0.93


def test_backup_copies_verifies_and_detects_corruption(project, tmp_path):
    run(project, until="picture", say=quiet)
    destination = tmp_path / "disk"
    destination.mkdir()
    first = backup.backup_to(destination, say=quiet)
    assert first["copied"] == 10 and first["problems"] == []          # 5 media files + 5 sidecars
    assert (destination / "repo" / f"{ROOT.name}.bundle").is_file()

    second = backup.backup_to(destination, verify_all=True, say=quiet)
    assert second["copied"] == 0 and second["present"] == 10 and second["problems"] == []

    clip = next((destination / "cache" / "clip").rglob("*.mp4"))
    data = bytearray(clip.read_bytes())
    data[-1] ^= 0xFF                                                   # same size, different bytes
    clip.write_bytes(bytes(data))
    third = backup.backup_to(destination, verify_all=True, say=quiet)
    assert len(third["problems"]) == 1 and "corrupt" in third["problems"][0]


def test_unconnected_backup_drive_is_reported(project):
    assert backup.backup(["Q:/nowhere"], say=quiet) is False


def test_logo_captions_and_end_card(project):
    from PIL import Image
    (project / "assets").mkdir()
    Image.new("RGBA", (300, 100), (255, 120, 0, 255)).save(project / "assets" / "logo.png")
    edit(project, lambda d: d.update(
        formats=["9x16"], whatsapp_formats=[], burned_captions=["9x16"], logo="assets/logo.png",
        end_card={"headline": "Book a free demo", "cta": "sales@knobly.in", "seconds": 2}))
    manifest = run(project, say=quiet)
    video = manifest["deliverables"][0]
    assert video["qc"]["passed"]
    assert json.loads((project / "build" / "timeline.json").read_text())["duration"] == 7.0   # 5 s + 2 s end card
    overlays = list((project.parent / "cache" / "overlay").rglob("*.png"))
    assert len(overlays) == 4                                    # logo, two captions, end card

    frame = project / "frame.png"
    from pipeline import ff
    ff.ffmpeg(["-ss", 6, "-i", project / video["file"], "-frames:v", 1, frame])
    with Image.open(frame) as image:
        assert image.getpixel((20, 20))[:3] < (40, 40, 60)       # end card background, not a clip
    ff.ffmpeg(["-ss", 1, "-i", project / video["file"], "-frames:v", 1, frame])
    with Image.open(frame) as image:
        r, g, b = image.getpixel((1080 - 60, 60))[:3]            # the orange logo, top right
        assert r > 200 and 80 < g < 170 and b < 60

    assert run(project, say=quiet)["run"]["cache_misses"] == 0


def test_logo_file_must_exist(project):
    edit(project, lambda d: d.update(logo="assets/missing.png"))
    with pytest.raises(ProjectError, match="logo: file not found"):
        load(project)


def test_checksums_and_catalogue():
    assets = [{"name": "a_16x9.mp4", "bytes": 1, "sha256": "ab" * 32, "format": "16x9", "variant": ""},
              {"name": "a_9x16_wa.mp4", "bytes": 1, "sha256": "cd" * 32, "format": "9x16", "variant": "whatsapp"},
              {"name": "a.srt", "bytes": 1, "sha256": "ef" * 32}]
    assert release.checksums(assets).splitlines()[0] == "ab" * 32 + "  a_16x9.mp4"
    record = {"product": "finshield", "cut": "promo60", "version": 3, "language": "kn-IN", "duration": 60.0,
              "released": "2026-11-15T10:00:00+00:00", "tag": "finshield-promo60-v003-kn-IN",
              "url": "https://example.test/r", "assets": assets}
    older = dict(record, version=2, tag="finshield-promo60-v002-kn-IN")
    rows = release.catalogue([older, record]).splitlines()[6:]
    assert rows[0] == ("| finshield | promo60 | v003 | kn-IN | 2026-11-15 | 60s | 16x9, 9x16 whatsapp "
                       "| [finshield-promo60-v003-kn-IN](https://example.test/r) |")
    assert "v002" in rows[1]
    assert release.tag_for({"product": "finshield", "cut": "promo60", "version": 3, "language": "kn-IN"})         == "finshield-promo60-v003-kn-IN"
