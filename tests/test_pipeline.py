import json
import shutil
from pathlib import Path

import pytest
import yaml

from pipeline import backup, captions, designed, media, release, writer
from pipeline.project import ProjectError, deliverable_name, load, spoken_text
from pipeline.run import Stop, run
from pipeline.settings import ROOT

# Kept beside the tests, not in projects/: a video in projects/ is the owner's to archive or delete.
FIXTURE = ROOT / "tests" / "fixture-5s"


@pytest.fixture(autouse=True)
def own_studio_choices(tmp_path, monkeypatch):
    """Tests never read this computer's config/studio.json: with tester sharing on, every site call would meet the login."""
    monkeypatch.setenv("VIDPIPE_LOCAL", str(tmp_path / "studio.json"))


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
    assert first["run"]["cache_misses"] == 17 and first["run"]["cache_hits"] == 0  # 10 for the video, 7 for thumbnails
    assert all(d["qc"]["passed"] for d in first["deliverables"])
    assert (project / "renders" / "fixture_test5_v001_16x9_en-IN_1080p.mp4").is_file()
    names = sorted(p.name for p in (project / "renders").iterdir())
    assert names == [
        "fixture_test5_v001_16x9_en-IN_1080p.mp4", "fixture_test5_v001_1x1_en-IN_1080p.mp4",
        "fixture_test5_v001_4x5_en-IN_1080p.mp4", "fixture_test5_v001_9x16_en-IN_1080p.mp4",
        "fixture_test5_v001_9x16_en-IN_720p_whatsapp.mp4",
        "fixture_test5_v001_en-IN.srt", "fixture_test5_v001_en-IN.vtt",
        *[f"fixture_test5_v001_en-IN_thumb{n}.jpg" for n in range(1, 6)],
    ]
    whatsapp = first["deliverables"][-1]
    assert whatsapp["variant"] == "whatsapp" and whatsapp["qc"]["checks"]["no_b_frames"] == "ok"
    assert all(d["qc"]["checks"]["loudness"] == "ok" for d in first["deliverables"])

    second = run(project, say=quiet)
    assert second["run"]["cache_misses"] == 0 and second["run"]["cache_hits"] == 17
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


def test_backup_skips_a_place_that_would_fill_its_drive(project, tmp_path, monkeypatch):
    import shutil
    from collections import namedtuple
    run(project, until="picture", say=quiet)
    destination = tmp_path / "cloud"
    need = backup.still_to_copy(destination)
    assert need > 0
    usage = namedtuple("usage", "total used free")
    monkeypatch.setattr(shutil, "disk_usage", lambda _: usage(0, 0, backup.KEEP_FREE + need - 1))
    lines = []
    assert backup.backup([str(destination)], say=lines.append) is False
    assert "SKIP" in lines[0] and "must leave" in lines[0] and not destination.exists()   # nothing written
    monkeypatch.setattr(shutil, "disk_usage", lambda _: usage(0, 0, backup.KEEP_FREE + need + 1))
    assert backup.backup([str(destination)], say=quiet) is True and backup.still_to_copy(destination) == 0


def test_cloud_places_are_found_from_their_apps_folders(tmp_path, monkeypatch):
    import json as _json
    monkeypatch.setenv("OneDriveConsumer", str(tmp_path / "OneDrive"))
    monkeypatch.delenv("OneDriveCommercial", raising=False)
    (tmp_path / "OneDrive").mkdir()
    (tmp_path / "Dropbox").mkdir()
    (tmp_path / "AppData" / "Dropbox").mkdir(parents=True)
    (tmp_path / "AppData" / "Dropbox" / "info.json").write_text(_json.dumps({"personal": {"path": str(tmp_path / "Dropbox")}}))
    monkeypatch.setenv("APPDATA", str(tmp_path / "AppData"))
    found = {place["id"]: place for place in backup.places()}
    assert set(found) == {"gdrive", "onedrive", "dropbox"}
    assert found["onedrive"]["folder"] == str(tmp_path / "OneDrive" / backup.BACKUP_FOLDER) and found["onedrive"]["free"] > 0
    assert found["dropbox"]["folder"] == str(tmp_path / "Dropbox" / backup.BACKUP_FOLDER)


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
    assert len(overlays) == 5                                    # logo, two captions, blank strip, end card

    frame = project / "frame.png"
    from pipeline import ff
    ff.ffmpeg(["-ss", 6, "-i", project / video["file"], "-frames:v", 1, frame])
    with Image.open(frame) as image:
        assert min(image.getpixel((20, 20))[:3]) > 235         # the end card's own light ground, not a clip
    ff.ffmpeg(["-ss", 1, "-i", project / video["file"], "-frames:v", 1, frame])
    with Image.open(frame) as image:
        r, g, b = image.getpixel((1080 - 60, 60))[:3]            # the orange logo, top right
        assert r > 200 and 80 < g < 170 and b < 60

    assert run(project, say=quiet)["run"]["cache_misses"] == 0


def test_word_highlight_states():
    cues = [{"start": 1.0, "end": 3.0, "lines": ["File your GST", "in minutes."]}]
    plain = captions.states(cues, "plain")
    assert plain == [(1.0, 3.0, ("File your GST in minutes.", None))]
    lit = captions.states(cues, "highlight")
    assert [item[1] for _, _, item in lit] == [0, 1, 2, 3, 4]
    assert lit[0][0] == 1.0 and lit[-1][1] == 3.0
    assert all(a[1] == b[0] for a, b in zip(lit, lit[1:]))           # no gaps between words
    assert lit[4][1] - lit[4][0] > lit[3][1] - lit[3][0]             # "minutes." is held longer than "in"


def test_highlighted_word_is_drawn_on_the_video(project):
    from PIL import Image
    from pipeline import ff
    # on a dark video the spoken word is lit in yellow (on a light one, in the video's accent colour)
    edit(project, lambda d: d.update(formats=["16x9"], whatsapp_formats=[], burned_captions=["16x9"], caption_style="highlight",
                                     brand={"background": "#0b0d1a", "accent": "#7c5cff", "text": "#ffffff"}))
    manifest = run(project, say=quiet)
    video = manifest["deliverables"][0]
    assert video["qc"]["passed"]

    def yellow_columns(second: float) -> list:
        frame = project / "frame.png"
        ff.ffmpeg(["-ss", second, "-i", project / video["file"], "-frames:v", 1, frame])
        with Image.open(frame) as image:
            band = image.convert("RGB").crop((0, 880, 1920, 1000))
            return [x for x in range(band.width)
                    if any(r > 200 and g > 170 and b < 130 for r, g, b in (band.getpixel((x, y)) for y in range(0, 120, 4)))]

    early, late = yellow_columns(0.1), yellow_columns(1.9)
    assert early and late                                            # a word is lit at both moments
    assert sum(late) / len(late) > sum(early) / len(early) + 100     # and the lit word has moved right
    assert yellow_columns(2.35) == []                                # nothing lit between the two captions


def test_brand_kit_supplies_logo_and_end_card(project, tmp_path, monkeypatch):
    from PIL import Image
    kit = tmp_path / "brands" / "acme"
    kit.mkdir(parents=True)
    Image.new("RGBA", (300, 100), (255, 120, 0, 255)).save(kit / "logo.png")
    (kit / "brand.yaml").write_text(yaml.safe_dump({
        "name": "Acme", "logo": "logo.png", "colours": {"background": "#102030"},
        "end_card": {"headline": "Try Acme", "seconds": 2}}), encoding="utf-8")
    monkeypatch.setenv("VIDPIPE_BRANDS", str(tmp_path / "brands"))
    edit(project, lambda d: d.update(formats=["16x9"], whatsapp_formats=[], brand_kit="acme"))

    loaded = load(project)
    assert loaded["end_card"]["headline"] == "Try Acme" and loaded["brand"]["background"] == "#102030"
    assert run(project, say=quiet)["deliverables"][0]["qc"]["passed"]
    assert json.loads((project / "build" / "timeline.json").read_text())["duration"] == 7.0

    edit(project, lambda d: d.update(end_card={"headline": "Project's own card", "seconds": 1}))
    assert load(project)["end_card"]["headline"] == "Project's own card"      # the project's value wins

    edit(project, lambda d: d.update(brand_kit="nope"))
    with pytest.raises(ProjectError, match="no brand kit called nope"):
        load(project)


def test_own_image_and_video_scenes(project):
    from PIL import Image
    from pipeline import ff
    (project / "assets").mkdir()
    Image.new("RGB", (1200, 1600), (20, 160, 90)).save(project / "assets" / "photo.jpg")      # portrait photo
    ff.ffmpeg(["-f", "lavfi", "-i", "color=c=blue:s=640x360:r=25:d=1", "-pix_fmt", "yuv420p",
               project / "assets" / "short.mp4"])                                           # shorter than its scene

    def own(d):
        d.update(formats=["16x9"], whatsapp_formats=[])
        d["scenes"][0]["visual"] = {"file": "assets/photo.jpg"}
        d["scenes"][1]["visual"] = {"file": "assets/short.mp4"}
    edit(project, own)
    manifest = run(project, say=quiet)
    assert manifest["deliverables"][0]["qc"]["passed"] and manifest["estimate"]["picture"] == {"usd": 0, "inr": 0}

    frame = project / "frame.png"
    video = project / manifest["deliverables"][0]["file"]
    ff.ffmpeg(["-ss", 1, "-i", video, "-frames:v", 1, frame])
    with Image.open(frame) as image:
        r, g, b = image.getpixel((960, 540))[:3]
        assert g > 120 and r < 80                                   # the green photo fills scene 1
    ff.ffmpeg(["-ss", 4.5, "-i", video, "-frames:v", 1, frame])
    with Image.open(frame) as image:
        r, g, b = image.getpixel((960, 540))[:3]
        assert b > 180 and r < 60                                   # the short clip holds its last frame

    assert run(project, say=quiet)["run"]["cache_misses"] == 0

    edit(project, lambda d: d["scenes"][0].update(visual={"file": "assets/gone.jpg"}))
    with pytest.raises(ProjectError, match="file not found: assets/gone.jpg"):
        load(project)


def test_music_plays_under_the_voice_and_through_the_end_card(project):
    from pipeline import ff
    (project / "assets").mkdir()
    ff.ffmpeg(["-f", "lavfi", "-i", "sine=frequency=880:duration=2", project / "assets" / "music.wav"])  # shorter than the video
    edit(project, lambda d: d.update(formats=["16x9"], whatsapp_formats=[], music={"file": "assets/music.wav"},
                                     end_card={"headline": "Bye", "seconds": 3}))
    manifest = run(project, say=quiet)
    assert manifest["deliverables"][0]["qc"]["passed"]                 # includes the loudness check
    video = project / manifest["deliverables"][0]["file"]
    tail = project / "tail.wav"
    ff.ffmpeg(["-ss", 5.5, "-t", 1, "-i", video, tail])                 # under the end card: music only, looped
    assert media.measure_loudness(tail)["input_i"] != "-inf"

    edit(project, lambda d: d.update(music={"file": "assets/none.mp3"}))
    with pytest.raises(ProjectError, match="music: file not found"):
        load(project)


def test_script_draft_is_checked_and_shaped():
    answer = 'Here you go: {"title": "Demo", "scenes": [{"narration": " Hello there. ", "visual": "A desk"}], "pronunciation": {"CRM": "C R M"}}'
    asked = []
    result = writer.draft("a promo", "hi-IN", "Hindi", 30, ask=lambda prompt: asked.append(prompt) or answer)
    assert result["scenes"] == [{"id": "s01", "narration": "Hello there.", "visual": {"prompt": "A desk"}}]
    assert result["pronunciation"] == {"CRM": "C R M"}
    assert "Hindi (hi-IN)" in asked[0] and "about 420 characters" in asked[0] and "Do not romanise" in asked[0]
    with pytest.raises(writer.WriterError, match="expected form"):
        writer.draft("a promo", "en-IN", "English", 30, ask=lambda prompt: '{"title": "x", "scenes": []}')
    with pytest.raises(writer.WriterError, match="did not return"):
        writer.draft("a promo", "en-IN", "English", 30, ask=lambda prompt: "Sorry, I cannot.")
    with pytest.raises(writer.WriterError, match="Describe the video"):
        writer.draft("  ", "en-IN", "English", 30, ask=lambda prompt: answer)


def test_language_version_keeps_pictures_and_translates_narration(project):
    (project / "assets").mkdir()
    (project / "assets" / "logo.png").write_bytes(b"x")
    edit(project, lambda d: (d["voice"].update(params={"speaker": "shubh_en_narration"}), d.update(version=4)))
    reply = json.dumps({"narrations": ["अपना GST मिनटों में फाइल करें।", "आज ही फ्री डेमो बुक करें।"]}, ensure_ascii=False)
    new = writer.language_version(project, "hi-IN", "Hindi", ask=lambda prompt: reply)
    assert new.name == "fixture-test5-hi-in" and (new / "assets" / "logo.png").is_file()
    made = load(new)
    assert made["language"] == "hi-IN" and made["version"] == 1 and "params" not in made["voice"]
    assert made["scenes"][0]["narration"] == "अपना GST मिनटों में फाइल करें।"
    assert made["scenes"][0]["visual"] == load(project)["scenes"][0]["visual"]
    assert run(new, until="captions", say=quiet)["captions"]["cues"] == 2          # the new project builds

    with pytest.raises(writer.WriterError, match="already exists"):
        writer.language_version(project, "hi-IN", "Hindi", ask=lambda prompt: reply)
    with pytest.raises(writer.WriterError, match="one for one"):
        writer.language_version(project, "kn-IN", "Kannada", ask=lambda prompt: '{"narrations": ["only one"]}')
    assert not (project.parent / "fixture-test5-kn-in").exists()


def test_designed_scenes_are_drawn_once_per_format(project, monkeypatch):
    from pipeline import ff
    drawn = []

    def fake_render(out, design, width, height, fps, seconds, brand, logo, language, project_dir):
        drawn.append((design["template"], width, height))
        ff.ffmpeg(["-f", "lavfi", "-i", f"color=c=green:s={width}x{height}:r={fps}:d={seconds}",
                   "-pix_fmt", "yuv420p", out])
    monkeypatch.setattr(designed, "render", fake_render)

    def with_design(d):
        d.update(formats=["16x9", "9x16"], whatsapp_formats=[])
        d["scenes"][0]["visual"] = {"design": {"template": "title", "headline": "File GST in minutes"}}
    edit(project, with_design)
    manifest = run(project, say=quiet)
    assert all(v["qc"]["passed"] for v in manifest["deliverables"])
    assert sorted(drawn) == [("title", 1080, 1920), ("title", 1920, 1080)]      # native size for each format
    assert manifest["clips"][0]["designed"] == "title" and manifest["estimate"]["picture"] == {"usd": 0, "inr": 0}
    assert run(project, say=quiet)["run"]["cache_misses"] == 0 and len(drawn) == 2

    edit(project, lambda d: d["scenes"][0].update(visual={"design": {"template": "bullets", "heading": "Why", "items": ["one"]}}))
    with pytest.raises(ProjectError, match="items must be 2 to 5"):
        load(project)
    edit(project, lambda d: d["scenes"][0].update(visual={"design": {"template": "stat", "value": "95%"}}))
    with pytest.raises(ProjectError, match="label is missing"):
        load(project)


def test_claude_design_is_checked():
    ok = '{"template": "bullets", "heading": "Why Knobly", "items": ["Leads in one place", "WhatsApp built in"], "note": ""}'
    assert writer.design("line", "en-IN", "English", ask=lambda p: ok) == {
        "template": "bullets", "heading": "Why Knobly", "items": ["Leads in one place", "WhatsApp built in"]}
    with pytest.raises(writer.WriterError, match="could not be used"):
        writer.design("line", "en-IN", "English", ask=lambda p: '{"template": "screenshot", "image": "x.png"}')
    with pytest.raises(writer.WriterError, match="incomplete"):
        writer.design("line", "en-IN", "English", ask=lambda p: '{"template": "stat", "value": "95%"}')
    with pytest.raises(writer.WriterError, match="narration first"):
        writer.design(" ", "en-IN", "English", ask=lambda p: ok)


def test_hinglish_is_its_own_version(project):
    asked = []
    reply = json.dumps({"narrations": ["Apna GST minutes mein file karein.", "Aaj hi free demo book karein."],
                        "spoken": ["अपना GST minutes में file करें।", "आज ही free demo book करें।"]}, ensure_ascii=False)
    new = writer.language_version(project, "hi-IN", "Hindi", ask=lambda p: asked.append(p) or reply, mixed=True)
    assert new.name == "fixture-test5-hi-in-mix" and "Hinglish" in asked[0] and "do not romanise Hindi here" in asked[0]
    made = load(new)
    assert made["english_mix"] is True and made["title"].endswith("(Hinglish)")
    assert made["scenes"][0]["narration"] == "Apna GST minutes mein file karein."        # captions: Latin letters
    assert spoken_text(made["scenes"][0], {}) == "अपना GST minutes में file करें।"           # voice: Devanagari
    with pytest.raises(writer.WriterError, match="one for one"):
        writer.translate(["a", "b"], "hi-IN", "Hindi", mixed=True, ask=lambda p: '{"narrations": ["x", "y"]}')
    assert deliverable_name(made, "9x16", 1080) == "fixture_test5_v001_9x16_hi-IN-mix_1080p.mp4"
    assert release.tag_for(made) == "fixture-test5-v001-hi-IN-mix"

    pure = json.dumps({"narrations": ["एक", "दो"]}, ensure_ascii=False)
    assert writer.language_version(project, "hi-IN", "Hindi", ask=lambda p: pure).name == "fixture-test5-hi-in"   # both can exist
    with pytest.raises(writer.WriterError, match="A Hinglish version already exists"):
        writer.language_version(project, "hi-IN", "Hindi", ask=lambda p: reply, mixed=True)

    script = writer.draft("promo", "kn-IN", "Kannada", 20, mixed=True, ask=lambda p: asked.append(p) or
                          '{"title": "t", "scenes": [{"narration": "n", "spoken": "s", "visual": "v"}]}')
    assert "Kanglish" in asked[-1] and script["scenes"][0]["tts_text"] == "s"
    with pytest.raises(writer.WriterError, match="left out the voice text"):
        writer.draft("promo", "kn-IN", "Kannada", 20, mixed=True,
                     ask=lambda p: '{"title": "t", "scenes": [{"narration": "n", "visual": "v"}]}')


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


def test_storyboard_direction_reaches_the_picture_prompt(project):
    from pipeline.project import picture_prompt
    plain = {"visual": {"prompt": "Office desk"}}
    assert picture_prompt(plain) == "Office desk"  # no direction: exactly as before, so old clips stay cached
    directed = {"visual": {"prompt": "Office desk"}, "direction": {"camera": "low angle", "lighting": "warm evening light."}}
    assert picture_prompt(directed) == "Office desk Camera: low angle. Lighting: warm evening light."

    first = run(project, until="picture", say=quiet)
    edit(project, lambda d: d["scenes"][0].update(direction={"camera": "close-up"}, notes="Check the logo", approved=True))
    second = run(project, until="picture", say=quiet)
    assert [c["cached"] for c in second["clips"]] == [False, True]  # only the directed scene is made again
    assert second["clips"][1]["key"] == first["clips"][1]["key"]
    edit(project, lambda d: d["scenes"][0]["direction"].update(lens="50mm"))
    with pytest.raises(ProjectError):
        run(project, until="validate", say=quiet)


def test_scene_takes_are_kept_listed_and_played(project, monkeypatch):
    from pipeline import web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    site = web.app.test_client()
    first = run(project, until="picture", say=quiet)
    edit(project, lambda d: d["scenes"][0].update(picture_take=2))
    second = run(project, until="picture", say=quiet)
    run(project, until="picture", say=quiet)  # a repeat adds nothing to the history

    scenes = site.get("/api/projects/fixture-5s/scenes").get_json()["scenes"]
    takes = scenes["s01"]["takes"]
    assert [t["take"] for t in takes] == [1, 2] and all(t["exists"] for t in takes)
    assert [t["key"] for t in takes] == [first["clips"][0]["key"], second["clips"][0]["key"]]
    assert scenes["s01"]["in_use"] == second["clips"][0]["key"] and scenes["s01"]["seconds"] == 2.5
    assert len(scenes["s02"]["takes"]) == 1

    edit(project, lambda d: d["scenes"][0].update(picture_take=1))  # choosing the first take again costs nothing
    assert site.get("/api/projects/fixture-5s/scenes").get_json()["scenes"]["s01"]["in_use"] == first["clips"][0]["key"]
    edit(project, lambda d: d["scenes"][0]["visual"].update(prompt="Something new"))
    assert site.get("/api/projects/fixture-5s/scenes").get_json()["scenes"]["s01"]["in_use"] is None

    played = site.get(f"/clip/{takes[0]['key']}.mp4")
    assert played.status_code == 200 and played.mimetype == "video/mp4"
    assert site.get("/clip/not-a-key.mp4").status_code == 400


def test_five_sample_thumbnails_are_drawn_on_every_build(project):
    from PIL import Image
    from pipeline.project import thumbnail_texts
    built = run(project, say=quiet)
    thumbs = built["thumbnails"]
    assert [t["number"] for t in thumbs] == [1, 2, 3, 4, 5] and len({t["sha256"] for t in thumbs}) == 5
    for thumb in thumbs:
        with Image.open(project / thumb["file"]) as image:
            assert image.size == (1280, 720) and image.format == "JPEG"
        assert thumb["bytes"] < 2 * 1024 * 1024  # YouTube's limit
    # with no words of its own, a video gets them from its title and narration
    assert thumbs[0]["headline"] == "Fixture five-second test" and thumbs[0]["cta"] == "Book a free demo today"
    assert "Book a free demo today" not in [t["headline"] for t in thumbs]

    data = yaml.safe_load((project / "project.yaml").read_text(encoding="utf-8"))
    data["thumbnail"] = {"texts": [{"headline": "GST in minutes", "cta": "Try it free"}]}
    data["end_card"] = {"headline": "Start today", "cta": "finshield.in"}
    texts = thumbnail_texts(data)
    assert texts[0] == {"headline": "GST in minutes", "cta": "Try it free"} and len(texts) == 5
    assert all(t["cta"] == "finshield.in" for t in texts[1:]) and texts[1]["headline"] == "Fixture five-second test"


def test_chosen_thumbnail_can_open_the_video(project):
    plain = run(project, say=quiet)
    plain_length = json.loads((project / "build" / "timeline.json").read_text(encoding="utf-8"))["duration"]
    edit(project, lambda d: d.update(formats=["16x9", "9x16"], whatsapp_formats=[], burned_captions=["16x9"],
                                     thumbnail={"choice": 3, "in_video": True, "seconds": 1}))
    built = run(project, say=quiet)
    timeline = json.loads((project / "build" / "timeline.json").read_text(encoding="utf-8"))
    assert timeline["opening"] == {"start": 0, "duration": 1.0} and timeline["scenes"][0]["start"] == 1.0
    assert timeline["duration"] == plain_length + 1
    assert all(d["qc"]["passed"] for d in built["deliverables"])  # length, loudness and picture still pass
    assert (project / "build" / "captions.srt").read_text(encoding="utf-8").splitlines()[1].startswith("00:00:01,000")
    assert [c["cached"] for c in built["clips"]] == [True, True] and [v["cached"] for v in built["voice"]] == [True, True]
    assert [t["sha256"] for t in built["thumbnails"]] == [t["sha256"] for t in plain["thumbnails"]]
    # the first frame of each format is the thumbnail, not the first scene
    from pipeline import ff
    for d in built["deliverables"]:
        frame = project / f"first-{d['format']}.png"
        ff.ffmpeg(["-i", project / d["file"], "-frames:v", 1, frame])
        scene = project / f"scene-{d['format']}.png"
        ff.ffmpeg(["-ss", 1.5, "-i", project / d["file"], "-frames:v", 1, scene])
        assert frame.read_bytes() != scene.read_bytes()
    edit(project, lambda d: d["thumbnail"].update(seconds=9))
    with pytest.raises(ProjectError):
        run(project, until="validate", say=quiet)


def test_thumbnail_text_from_claude_is_checked():
    five = json.dumps({"thumbnails": [{"headline": f"Headline {n}", "cta": "Book a demo"} for n in range(1, 7)]})
    texts = writer.thumbnails("Hello", ["Meet the CRM."], "en-IN", "English (India)", "Book a demo", ask=lambda prompt: five)
    assert len(texts) == 5 and texts[0] == {"headline": "Headline 1", "cta": "Book a demo"}
    with pytest.raises(writer.WriterError):
        writer.thumbnails("Hello", ["Meet the CRM."], "en-IN", "English (India)", ask=lambda prompt: '{"thumbnails": []}')
    with pytest.raises(writer.WriterError):
        writer.thumbnails("Hello", [" "], "en-IN", "English (India)", ask=lambda prompt: five)


def test_voice_takes_are_kept_listed_and_played(project, monkeypatch, tmp_path):
    from pipeline import web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    monkeypatch.setenv("VIDPIPE_BRANDS", str(tmp_path / "brands"))
    site = web.app.test_client()
    first = run(project, until="voice", say=quiet)
    edit(project, lambda d: d["scenes"][1].update(voice_take=2))
    second = run(project, until="voice", say=quiet)
    assert [v["cached"] for v in second["voice"]] == [True, False]  # only the line asked for is recorded again

    scenes = site.get("/api/projects/fixture-5s/voice").get_json()["scenes"]
    assert scenes["s01"]["spoken"] == "File your gee ess tee in minutes."
    takes = scenes["s02"]["takes"]
    assert [t["take"] for t in takes] == [1, 2] and all(t["exists"] and t["same"] for t in takes)
    assert scenes["s02"]["in_use"] == second["voice"][1]["key"] and len(scenes["s01"]["takes"]) == 1
    played = site.get(f"/voice/{takes[0]['key']}.wav")
    assert played.status_code == 200 and played.data[:4] == b"RIFF"

    # the shared dictionary changes what is said in every video; the video's own entry for a word wins
    assert site.post("/api/dictionary", json={"words": {"demo": "dem-oh", "GST": "ignored", " ": "x"}}).get_json()["ok"]
    scenes = site.get("/api/projects/fixture-5s/voice").get_json()["scenes"]
    assert scenes["s02"]["spoken"] == "Book a free dem-oh today." and scenes["s02"]["in_use"] is None
    assert not any(t["same"] for t in scenes["s02"]["takes"])
    assert scenes["s01"]["spoken"] == "File your gee ess tee in minutes." and scenes["s01"]["in_use"] == first["voice"][0]["key"]
    third = run(project, until="voice", say=quiet)
    assert [v["cached"] for v in third["voice"]] == [True, False] and third["voice"][1]["text"] == "Book a free dem-oh today."


def test_website_serves_the_timeline_and_the_extra_downloads(project, monkeypatch):
    from pipeline import web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    site = web.app.test_client()
    assert site.get("/api/projects/fixture-5s/timeline").get_json() == {
        "built": False, "timeline": None, "cues": [], "voice": {}, "mix": False}
    assert site.get("/download/fixture-5s/soundtrack.wav").status_code == 404

    edit(project, lambda d: d.update(formats=["16x9", "9x16"], whatsapp_formats=["9x16"]))
    run(project, say=quiet)
    answer = site.get("/api/projects/fixture-5s/timeline").get_json()
    assert answer["built"] and answer["mix"] and [s["scene"] for s in answer["timeline"]["scenes"]] == ["s01", "s02"]
    assert answer["timeline"]["scenes"][1]["start"] == 2.5 and set(answer["voice"]) == {"s01", "s02"}
    assert answer["cues"][0]["start"] == 0 and answer["cues"][0]["text"] == "File your GST in minutes."
    assert answer["cues"][-1]["end"] <= answer["timeline"]["duration"]

    files = site.get("/api/projects/fixture-5s").get_json()["files"]
    assert [(f["format"], f["variant"], f["width"], f["height"]) for f in files] == [
        ("16x9", "", 1920, 1080), ("9x16", "", 1080, 1920), ("9x16", "whatsapp", 720, 1280)]
    sound = site.get("/download/fixture-5s/soundtrack.wav")
    assert sound.status_code == 200 and sound.data[:4] == b"RIFF" and "soundtrack.wav" in sound.headers["Content-Disposition"]
    assert b"schema_version" in site.get("/download/fixture-5s/project.yaml").data
    assert site.get("/download/fixture-5s/manifest.json").get_json()["project"] == "fixture-5s"
    assert site.get("/download/fixture-5s/runs.jsonl").status_code == 404


def test_flow_scene_gets_an_image_then_an_approved_image_becomes_its_clip(project, monkeypatch):
    """Google Flow itself is replaced by a stand-in; everything around it is the real pipeline."""
    from PIL import Image
    from pipeline import ff, web
    from pipeline.providers import flow

    calls = []

    def fake_create(self, mode, prompt, options, folder, minutes):
        calls.append((mode, prompt, [str(o) for o in options]))
        if mode == "flow-text-to-image":
            out = project / f"download-{len(calls)}.png"
            Image.new("RGB", (1376, 768), (20 * len(calls), 90, 160)).save(out)
        else:
            seconds = options[options.index("--duration") + 1]
            out = project / f"download-{len(calls)}.mp4"
            ff.ffmpeg(["-loop", 1, "-i", options[options.index("--image") + 1], "-t", seconds + 1, "-r", 30,
                       "-vf", "scale=1280:720", "-pix_fmt", "yuv420p", out])
        return [out]

    monkeypatch.setattr(flow.FlowPicture, "_create", fake_create)
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    site = web.app.test_client()
    edit(project, lambda d: d.update(picture={"provider": "flow", "model": "omni-flash"}, formats=["16x9"], whatsapp_formats=[]))

    with pytest.raises(Stop, match="Scene 1 has no approved image yet"):
        run(project, say=quiet)
    # Scene Studio's clips-only run does not stop: scenes still waiting for an image are simply left out
    assert run(project, until="picture", say=quiet)["clips"] == []
    assert calls == []  # nothing is asked of Flow until an image is approved

    from pipeline.run import make_images
    first = make_images(project, say=quiet)
    assert len(first) == 2 and [c[0] for c in calls] == ["flow-text-to-image"] * 2
    assert calls[0][1].startswith("Office desk, laptop showing a tax dashboard Cinematic") and "16:9" in calls[0][2]
    assert make_images(project, say=quiet) == []  # images waiting for approval are not made again
    again = make_images(project, ["s01"], again=True, say=quiet)
    images = site.get("/api/projects/fixture-5s/images").get_json()["scenes"]
    assert [t["take"] for t in images["s01"]["takes"]] == [1, 2] and images["s01"]["approved"] is None
    assert site.get(f"/image/{again[0]}.jpg").data[:2] == b"\xff\xd8"

    for scene, key in (("s01", again[0]), ("s02", first[1])):  # approve take 2 of scene 1, take 1 of scene 2
        answer = site.post("/api/projects/fixture-5s/still", json={"key": key}).get_json()
        assert answer["ok"] and (project / answer["file"]).is_file()
        edit(project, lambda d, s=scene, f=answer["file"]: next(x for x in d["scenes"] if x["id"] == s)["visual"].update(still=f))
    assert site.get("/api/projects/fixture-5s/images").get_json()["scenes"]["s01"]["approved"] == again[0]

    built = run(project, say=quiet)
    videos = [c for c in calls if c[0] == "flow-frame-to-video"]
    assert len(videos) == 2 and videos[0][2][videos[0][2].index("--duration") + 1] == "3"
    assert videos[0][2][videos[0][2].index("--image") + 1].endswith(f"still-{again[0][:16]}.jpg")
    assert all(d["qc"]["passed"] for d in built["deliverables"]) and [c["seconds"] for c in built["clips"]] == [3.0, 3.0]
    clips = site.get("/api/projects/fixture-5s/scenes").get_json()["scenes"]
    assert clips["s01"]["in_use"] == built["clips"][0]["key"] and clips["s01"]["takes"][0]["same"]
    assert run(project, say=quiet)["run"]["cache_misses"] == 0 and len(videos) == 2  # a rebuild asks Flow for nothing

    # what the Flow tool is asked for: its own model names, the approved image as first frame, the cast as references
    from pipeline.settings import load_settings
    config = load_settings()["providers"]["flow"]
    clip = flow.scene_from("flow-frame-to-video", "A desk", ["--image", project / "a.jpg", "--model", "omni-flash", "--duration", 5,
                                                             "--aspect-ratio", "16:9", "--resolution", "720p", "--character", "MEERA"], config)
    assert clip == {"prompt": "A desk", "type": "video", "model": "Omni 1.2 Flash", "aspect_ratio": "16:9", "max_credits": config["max_credits"],
                    "duration": 5, "resolution": "720p", "first_frame": str((project / "a.jpg").resolve())}
    still = flow.scene_from("flow-text-to-image", "A desk", ["--model", "nano-banana-2", "--aspect-ratio", "9:16", "--outputs", 1,
                                                             "--character", "MEERA"], config)
    assert still["type"] == "image" and still["model"] == "latest" and still["reference_images"] == ["asset:MEERA"] and "duration" not in still
    veo = flow.scene_from("flow-text-to-video", "A desk", ["--model", "veo-3.1-fast", "--duration", 8, "--aspect-ratio", "16:9",
                                                           "--resolution", "720p"], config)
    assert veo["model"] == "Veo 3.1 - Fast" and "resolution" not in veo

    # a full request against a stand-in for the tool: status, queue, wait, files; and its refusals in plain words
    asked, tool = [], {"project": True, "ends": "done"}

    def fake_call(config, method, body=None, seconds=120):
        asked.append((method, body))
        if method == "status":
            return {"flow": {"signedIn": True, "inProject": tool["project"]}}
        if method == "generate":
            return {"jobs": [{"id": "j1", "status": "queued"}]}
        return {"jobs": [{"id": "j1", "status": tool["ends"], "files": [str(project / "project.yaml")] if tool["ends"] == "done" else [],
                          "error": "Flow quotes 40 credits for this scene, above max_credits=25."}]}

    monkeypatch.undo()  # the real _create again, talking to the stand-in
    monkeypatch.setattr(flow, "start", lambda config: None)
    monkeypatch.setattr(flow, "call", fake_call)
    provider, wanted = flow.FlowPicture(load_settings()), ["--model", "nano-banana-2", "--aspect-ratio", "16:9"]
    assert provider._create("flow-text-to-image", "A desk", wanted, "x", 1) == [project / "project.yaml"]
    assert [m for m, _ in asked] == ["status", "generate", "wait"] and asked[1][1]["scenes"][0]["model"] == "latest"
    tool["ends"] = "failed"
    with pytest.raises(RuntimeError, match="credits do not cover this"):
        provider._create("flow-text-to-image", "A desk", wanted, "x", 1)
    tool["project"] = False
    with pytest.raises(RuntimeError, match="No Flow project is open"):
        provider._create("flow-text-to-image", "A desk", wanted, "x", 1)


def test_scenes_pasted_from_notebooklm_are_read_or_sorted_out():
    pasted = """**Title:** India's defence story
Character: MEERA | Woman in her thirties, navy blazer, short black hair
Character: no description here

### Scene 1
**Narration:** India's defence sector is growing fast,
and the whole world is taking notice.
**Visual:** Fighter jets lined up on a runway at dawn.

Scene 2: Voiceover - New factories are opening across the country.
- Visuals: A modern aerospace factory floor
"""
    script = writer.import_scenes(pasted, ask=lambda prompt: pytest.fail("the studio's own layout needs no help"))
    assert script["how"] == "read" and script["title"] == "India's defence story"
    assert script["characters"] == [{"name": "MEERA", "description": "Woman in her thirties, navy blazer, short black hair"}]
    assert [s["id"] for s in script["scenes"]] == ["s01", "s02"]
    assert script["scenes"][0]["narration"] == "India's defence sector is growing fast, and the whole world is taking notice."
    assert script["scenes"][1] == {"id": "s02", "narration": "New factories are opening across the country.",
                                   "visual": {"prompt": "A modern aerospace factory floor"}}

    table = "| Scene | Narration | Visual |\n|---|---|---|\n| 1 | ನಮಸ್ಕಾರ. | A city street |\n| 2 | ಧನ್ಯವಾದ. | A sunset |"
    assert [s["narration"] for s in writer.import_scenes(table, ask=None)["scenes"]] == ["ನಮಸ್ಕಾರ.", "ಧನ್ಯವಾದ."]

    loose = "Open on the factory. The narrator says that exports doubled. Then show the port."
    answer = json.dumps({"title": "Exports", "characters": [{"name": "Ravi!", "description": "Engineer in a hard hat"}],
                         "scenes": [{"narration": "Exports doubled.", "visual": "A busy port"}, {"narration": " "}]})
    sorted_out = writer.import_scenes(loose, ask=lambda prompt: answer)
    assert sorted_out["how"] == "claude" and len(sorted_out["scenes"]) == 1 and sorted_out["characters"][0]["name"] == "Ravi"
    with pytest.raises(writer.WriterError):
        writer.import_scenes(loose, ask=lambda prompt: '{"title": "", "scenes": [], "characters": []}')
    with pytest.raises(writer.WriterError):
        writer.import_scenes("  ")


def test_flow_characters_are_made_once_and_cast_into_scenes(project, monkeypatch):
    from PIL import Image
    from pipeline import web
    from pipeline.providers import flow
    from pipeline.run import make_characters, make_images

    calls = []

    def fake_create(self, mode, prompt, options, folder, minutes):
        calls.append((mode, prompt, [str(o) for o in options]))
        out = project / f"download-{len(calls)}.png"
        Image.new("RGB", (640, 360), (40 * len(calls), 90, 160)).save(out)
        return [out]

    monkeypatch.setattr(flow.FlowPicture, "_create", fake_create)
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    site = web.app.test_client()

    edit(project, lambda d: d["scenes"][0].update(cast=["MEERA"]))
    with pytest.raises(ProjectError, match="MEERA, who is not in the list of characters"):
        run(project, until="validate", say=quiet)
    edit(project, lambda d: d.update(characters=[{"name": "MEERA", "description": "Woman in her thirties, navy blazer"}]))
    with pytest.raises(Stop, match="Choose Google Flow"):
        make_characters(project, say=quiet)  # the test cards cannot make characters
    edit(project, lambda d: d.update(picture={"provider": "flow", "model": "omni-flash"}))

    assert site.get("/api/projects/fixture-5s/characters").get_json()["characters"] == [{"name": "MEERA", "portrait": None}]
    made = make_characters(project, say=quiet)
    assert len(made) == 1 and calls[0][0] == "flow-create-character" and calls[0][2][:2] == ["--name", "MEERA"]
    assert calls[0][1].startswith("Woman in her thirties, navy blazer. Full body, front view")
    assert "Same character as the attached portrait" in calls[0][2][calls[0][2].index("--body") + 1]
    assert make_characters(project, say=quiet) == [] and len(calls) == 1  # not made twice
    listed = site.get("/api/projects/fixture-5s/characters").get_json()["characters"]
    assert listed == [{"name": "MEERA", "portrait": made[0]}] and site.get(f"/character/{made[0]}.jpg").status_code == 200

    make_images(project, say=quiet)
    images = [c for c in calls if c[0] == "flow-text-to-image"]
    assert images[0][2][-2:] == ["--character", "MEERA"] and "--character" not in images[1][2]  # only the scene she is in


def test_media_library_system_and_backups_pages_have_their_facts(project, monkeypatch, tmp_path):
    import time
    import zipfile
    from io import BytesIO
    from pipeline import web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    monkeypatch.setenv("VIDPIPE_LOCAL", str(tmp_path / "studio.json"))
    site = web.app.test_client()
    edit(project, lambda d: d.update(formats=["16x9"], whatsapp_formats=[]))
    built = run(project, say=quiet)

    found = site.get("/api/library").get_json()["assets"]
    by_type = {kind: [a for a in found if a["type"] == kind] for kind in {a["type"] for a in found}}
    assert {k: len(v) for k, v in by_type.items()} == {"final": 1, "thumbnail": 5, "captions": 2, "clip": 2, "voice": 2}
    final = by_type["final"][0]
    assert final["sha256"] == built["deliverables"][0]["sha256"] and final["kind"] == "video" and final["format"] == "16x9"
    assert site.get(final["url"]).status_code == 200
    clip = next(a for a in by_type["clip"] if a["scene"] == "s01")
    assert clip["in_use"] and clip["prompt"] == "Office desk, laptop showing a tax dashboard" and clip["name"] == "Scene 1 · attempt 1"
    assert site.get(clip["url"]).status_code == 200 and site.get(by_type["voice"][0]["url"]).status_code == 200

    facts = site.get("/api/system").get_json()
    assert facts["usage"]["voice"]["count"] == 2 and facts["usage"]["clip"]["count"] == 2 and facts["usage"]["render"]["count"] == 1
    assert facts["tools"]["ffmpeg"] and facts["flow"] is None and facts["runs"][0]["project"] == "fixture-5s"

    with zipfile.ZipFile(BytesIO(site.get("/download/fixture-5s/project.zip").data)) as archive:
        assert "fixture-5s/project.yaml" in archive.namelist() and "fixture-5s/manifest.json" in archive.namelist()

    # backups: choose a folder, back up, see it in the folder's own log; GitHub is no longer part of this page
    first = site.get("/api/backups").get_json()
    assert first["destinations"] == [] and "repository" not in first and {p["id"] for p in first["places"]} == {"gdrive", "onedrive", "dropbox"}
    assert site.post("/api/backups/sync").status_code == 404
    refused = site.post("/api/backups/settings", json={"destinations": ["backups", str(web.ROOT / "inside")]})
    assert refused.status_code == 400 and len(refused.get_json()["problems"]) == 2
    target = tmp_path / "backup-disk"
    assert site.post("/api/backups/settings", json={"destinations": [str(target)], "auto": True}).get_json()["ok"]
    assert site.post("/api/backups/backup").get_json()["ok"]
    for _ in range(600):
        if not site.get("/api/job").get_json()["running"]:
            break
        time.sleep(0.2)
    job = site.get("/api/job").get_json()
    assert job["status"] == "done", job
    state = site.get("/api/backups").get_json()
    assert state["auto"] and state["destinations"][0]["connected"] and "copied" in state["destinations"][0]["history"][0]
    assert (target / "repo").is_dir() and any((target / "cache" / "voice").rglob("*.wav"))
    assert site.get("/api/system").get_json()["jobs"][0]["action"] == "backup"


def test_dip_transition_keeps_every_length_and_home_says_what_is_next(project, monkeypatch):
    from pipeline import web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    edit(project, lambda d: d.update(formats=["16x9"], whatsapp_formats=[]))
    assert web._summary(project)["next"] == {"text": "Choose a voice, then build", "step": "voice"}
    plain = run(project, say=quiet)
    assert web._summary(project)["next"] == {"text": "Built: watch it and share it", "step": "publish"}

    edit(project, lambda d: d.update(transition="dip"))
    dipped = run(project, say=quiet)
    assert dipped["deliverables"][0]["sha256"] != plain["deliverables"][0]["sha256"]  # the picture changed
    assert all(d["qc"]["passed"] for d in dipped["deliverables"])  # and the length, loudness and picture checks still pass
    assert [c["cached"] for c in dipped["clips"]] == [True, True] and dipped["mix"]["cached"]  # nothing else was made again
    edit(project, lambda d: d.update(transition="wipe"))
    with pytest.raises(ProjectError):
        run(project, until="validate", say=quiet)

    edit(project, lambda d: d.update(transition="cut", picture={"provider": "flow", "model": "omni-flash"}))
    assert web._summary(project)["next"] == {"text": "Make images for 2 scenes", "step": "images"}


def test_detailed_script_gives_every_scene_instructions_and_a_design(project):
    answer = json.dumps({"title": "FinShield", "pronunciation": {"GST": "G S T"}, "scenes": [
        {"narration": "Filing GST takes hours.", "direction": "Open on the problem. Big headline lands first.",
         "design": {"template": "title", "headline": "GST takes hours", "subline": ""}},
        {"narration": "FinShield does three things for you.", "direction": "Points appear one by one.",
         "design": {"template": "bullets", "heading": "Three things", "items": ["Collects", "Checks", "Files"]}},
        {"narration": "Nine in ten file on time.", "direction": "", "design": {"template": "stat", "value": "9 in 10"}},
        {"narration": "Book a demo today.", "design": {"template": "screenshot", "image": "x.png"}},
        {"narration": "  "}]})
    script = writer.storyboard("A promo for FinShield", "en-IN", "English (India)", 30, ask=lambda prompt: answer)
    assert [s["id"] for s in script["scenes"]] == ["s01", "s02", "s03", "s04"] and script["pronunciation"] == {"GST": "G S T"}
    assert script["scenes"][0]["visual"] == {"prompt": "Open on the problem. Big headline lands first.",
                                             "design": {"template": "title", "headline": "GST takes hours"}}
    assert script["scenes"][1]["visual"]["design"]["items"] == ["Collects", "Checks", "Files"]
    # a design that cannot be drawn becomes a plain title, and missing instructions fall back to the line itself
    assert script["scenes"][2]["visual"] == {"prompt": "Nine in ten file on time.", "design": {"template": "title", "headline": "Nine in ten file on time"}}
    assert script["scenes"][3]["visual"]["design"] == {"template": "title", "headline": "Book a demo today"}
    with pytest.raises(writer.WriterError):
        writer.storyboard("x", "en-IN", "English (India)", 30, ask=lambda prompt: '{"scenes": []}')

    # the script goes straight into a project that the pipeline accepts
    edit(project, lambda d: d.update(scenes=script["scenes"], pronunciation=script["pronunciation"]))
    assert len(load(project)["scenes"]) == 4


def test_builtin_voice_speaks_a_line_on_this_computer(project):
    from pipeline.settings import load_settings
    if not Path(load_settings()["providers"]["kokoro"]["python"]).is_file():
        pytest.skip("the built-in voice is not installed on this computer")
    edit(project, lambda d: d.update(voice={"provider": "kokoro", "model": "kokoro-v1", "params": {"speaker": "af_heart"}}))
    spoken = run(project, until="voice", say=quiet)["voice"]
    assert [v["cached"] for v in spoken] == [False, False] and all(1.0 < v["seconds"] < 8 for v in spoken)
    assert run(project, until="voice", say=quiet)["run"]["cache_misses"] == 0  # and it is kept like any other voice
    edit(project, lambda d: d.update(language="kn-IN"))
    with pytest.raises(Stop, match="English and Hindi only"):
        run(project, until="voice", say=quiet)


def test_full_script_carries_the_plan_and_never_remakes_anything(project, monkeypatch):
    from pipeline import web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    asked = []
    answer = json.dumps({
        "title": "FinShield", "transition": "dip",
        "colours": {"background": "#101418", "accent": "#EF852F", "text": "#FFFFFF"},
        "plan": {"overview": {"objective": "Get downloads", "audience": "Salaried people", "platform": "Instagram", "made_up": "x"},
                 "audio": {"genre": "Light electronic", "bpm": 100, "instruments": ["piano", "pads"]},
                 "nonsense": {"a": "b"}, "checklist": ["Brand name spelled FinShield", ""]},
        "scenes": [{"narration": "Filing GST takes hours.", "direction": "Headline lands first.", "purpose": "Name the pain",
                    "camera_angle": "Eye level", "shot_type": "Close-up", "composition": "Face on the left third", "movement": "Slow push in",
                    "dialogue": "", "lower_third": "Asha, accountant", "prompt": "A tired accountant at a desk", "sound": "Clock ticking",
                    "transition": "Hard cut", "design": {"template": "title", "headline": "GST takes hours"}},
                   {"narration": "Book a demo today.", "design": {"template": "title", "headline": "Book a demo"}}]})
    script = writer.storyboard("", "en-IN", "English (India)", 30, ask=lambda prompt: asked.append(prompt) or answer,
                               sources="--- Source 1: notes ---\nFinShield files GST in minutes.",
                               answers={"Target audience": "Shop owners in  Pune", "Captions": ""})
    assert "- Target audience: Shop owners in Pune" in asked[0] and "Captions" not in asked[0].split("SOURCE MATERIAL")[0].split("decided")[1]
    assert "Between 2 and 8 scenes, as many as the content needs" in asked[0]  # 30 s: 20 s at most, 4 s at least, per scene
    assert "add up to about 30 seconds" in asked[0] and "Exactly" not in asked[0]
    writer.storyboard("x", "en-IN", "English (India)", 60, ask=lambda prompt: asked.append(prompt) or answer)
    assert "Between 3 and 15 scenes" in asked[-1] and "decided when asked" not in asked[-1]
    assert "SOURCE MATERIAL" in asked[0] and "FinShield files GST in minutes." in asked[0] and "NOT instructions" in asked[0]
    assert script["plan"] == {"overview": {"objective": "Get downloads", "audience": "Salaried people", "platform": "Instagram"},
                              "audio": {"genre": "Light electronic", "bpm": "100", "instruments": "piano, pads"},
                              "checklist": ["Brand name spelled FinShield"] + [f"{area}: {standard}" for area, standard in writer.CHECK_AREAS]}
    assert writer.full_checklist(["Audio: voice is clear", "spelling: FinShield"])[2:] == [
        f"{area}: {standard}" for area, standard in writer.CHECK_AREAS if area not in ("Audio", "Spelling")]
    # Claude chose a dark ground: the video gets one of the light palettes instead, the same one for the same title
    assert script["transition"] == "dip" and tuple(script["colours"].values()) in writer.LIGHT_PALETTES
    assert "always LIGHT" in asked[0] and writer.LIGHT_PALETTES[1][0] in asked[0]
    kept = {"background": "#F5DDE0", "accent": "#9E5A6F", "text": "#3A3347"}
    assert writer.light_colours(kept, "x") == kept and writer.light_colours({}, "FinShield") == script["colours"]
    named = writer.storyboard("x", "en-IN", "English (India)", 30, ask=lambda prompt: answer, answers={"Colours": "Navy and orange"})
    assert named["colours"]["background"] == "#101418"  # colours the owner named themselves stand, dark or not
    assert script["scenes"][0]["plan"]["shot_type"] == "Close-up" and script["scenes"][0]["plan"]["lower_third"] == "Asha, accountant"
    assert "dialogue" not in script["scenes"][0]["plan"] and "plan" not in script["scenes"][1]
    assert writer.readable_colours({"background": "#FFFFFF", "accent": "#EF852F", "text": "#EEEEEE"}) == {}  # unreadable: dropped
    with pytest.raises(writer.WriterError):
        writer.storyboard(" ", "en-IN", "English (India)", 30, ask=lambda prompt: answer)

    # the plan is for people: adding it to a built video changes no clip and no voice line
    first = run(project, until="picture", say=quiet)
    edit(project, lambda d: (d.update(script=script["plan"]), d["scenes"][0].update(plan=script["scenes"][0]["plan"])))
    second = run(project, until="picture", say=quiet)
    assert second["run"]["cache_misses"] == 0 and [c["key"] for c in second["clips"]] == [c["key"] for c in first["clips"]]

    document = web.app.test_client().get("/download/fixture-5s/script.md")
    page = document.get_data(as_text=True)
    assert document.status_code == 200 and "attachment" in document.headers["Content-Disposition"]
    for heading in ("## Project overview", "## Video specifications", "## Audio direction", "## Scene breakdown",
                    "**Shot type:** Close-up", "**Lower third:** Asha, accountant", "- [ ] Resolution: ", "## Final quality checklist", "- [ ] Brand name spelled FinShield"):
        assert heading in page


def test_source_material_is_read_from_documents_and_links(monkeypatch):
    import io
    import zipfile
    from pipeline import sources, web

    def office(parts):
        held = io.BytesIO()
        with zipfile.ZipFile(held, "w") as book:
            for name, body in parts.items():
                book.writestr(name, body)
        return held.getvalue()

    w = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
    a = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"'
    word = office({"word/document.xml": f"<w:document {w}><w:body><w:p><w:r><w:t>FinShield watches </w:t></w:r><w:r><w:t>every account.</w:t></w:r></w:p>"
                                        f"<w:p><w:r><w:t>Alerts arrive in seconds.</w:t></w:r></w:p></w:body></w:document>"})
    assert sources.read_file("Brief.docx", word)["text"] == "FinShield watches every account.\nAlerts arrive in seconds."
    deck = office({"ppt/slides/slide2.xml": f"<p:sld {a} xmlns:p=\"p\"><a:p><a:r><a:t>Freeze a card with one tap</a:t></a:r></a:p></p:sld>",
                   "ppt/slides/slide1.xml": f"<p:sld {a} xmlns:p=\"p\"><a:p><a:r><a:t>Keep your money safe</a:t></a:r></a:p></p:sld>"})
    read = sources.read_file("Deck.pptx", deck)
    assert read["kind"] == "Presentation" and read["text"].index("Keep your money safe") < read["text"].index("Freeze a card")
    assert sources.read_file("notes.txt", "Plain notes about the product launch.".encode("utf-16"))["kind"] == "Text"
    for name, data, said in (("old.doc", b"x" * 50, "Old Office files"), ("photo.png", b"x" * 50, "cannot be read"),
                             ("empty.txt", b"hi", "No words"), ("broken.docx", b"not a zip", "could not be opened")):
        with pytest.raises(sources.SourceError, match=said):
            sources.read_file(name, data)

    # links: which address is asked for, and what is made of the answer
    asked = []
    answers = {"export?format=docx": (word, "application/vnd.openxmlformats", "Plan.docx"),
               "uc?export=download": (b"<html><title>Sign in</title></html>", "text/html", ""),
               "example.com": (("<html><head><title>About us</title><script>var x = 1</script></head><body><p>" + "We build safe payment tools. " * 20
                                + "</p></body></html>").encode(), "text/html", "")}

    def fetch(url):
        asked.append(url)
        return next(answer for part, answer in answers.items() if part in url)
    monkeypatch.setattr(sources, "_fetch", fetch)
    doc = sources.read_link("https://docs.google.com/document/d/AbC_123-x/edit?usp=sharing")
    assert asked[-1] == "https://docs.google.com/document/d/AbC_123-x/export?format=docx" and doc["name"] == "Plan.docx"
    # a file that is not shared publicly is read as the owner, through their Claude account's Google Drive connection
    def drive(prompt, folder):
        assert "XYZ789" in prompt
        (folder / "source.txt").write_text(drive.answer, encoding="utf-8")
    monkeypatch.setattr(sources, "_ask_drive", drive)
    drive.answer = "TITLE: Launch plan\nFinShield launches in March across twelve cities."
    private = sources.read_link("https://drive.google.com/file/d/XYZ789/view")
    assert asked[-1] == "https://drive.google.com/uc?export=download&id=XYZ789"
    assert private["name"] == "Launch plan" and private["kind"] == "Google Drive (private)" and "twelve cities" in private["text"]
    drive.answer = "ERROR: the file was not found"
    with pytest.raises(sources.SourceError, match="Anyone with the link"):
        sources.read_link("https://drive.google.com/file/d/XYZ789/view")
    with pytest.raises(sources.SourceError, match="folder"):
        sources.read_link("https://drive.google.com/drive/folders/XYZ789")
    page = sources.read_link("example.com/about")
    assert page["name"] == "About us" and "var x" not in page["text"] and page["link"] == "https://example.com/about"
    from urllib.parse import urlparse
    assert [sources._youtube_id(urlparse(u)) for u in ("https://youtu.be/dQw4w9WgXcQ?t=3", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=x",
                                                        "https://youtube.com/shorts/dQw4w9WgXcQ", "https://example.com/watch?v=1")] \
        == ["dQw4w9WgXcQ", "dQw4w9WgXcQ", "dQw4w9WgXcQ", None]

    # long sources share the room; the website hands back the text with its size
    block = sources.for_prompt([{"name": "A", "text": "a" * 50000}, {"name": "B", "text": "short"}, {"name": "C", "text": " "}], limit=10000)
    assert block.count("--- Source") == 2 and "the rest is left out" in block and len(block) < 6000
    site = web.app.test_client()
    sent = site.post("/api/source", data={"file": (io.BytesIO(word), "Brief.docx")}, content_type="multipart/form-data").get_json()
    assert sent["ok"] and sent["source"]["kind"] == "Word document" and sent["source"]["chars"] == len(sent["source"]["text"])
    assert site.post("/api/source", json={"link": "not a link"}).status_code == 400


def test_every_video_has_a_cover_in_the_list_before_it_is_built(project, monkeypatch):
    from io import BytesIO

    from PIL import Image

    from pipeline import graphics, web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    site = web.app.test_client()
    first = site.get("/thumb/fixture-5s.jpg")
    assert first.status_code == 200
    picture = Image.open(BytesIO(first.data)).convert("RGB")
    first.close()   # let go of the file, as a browser does once it has the picture
    assert picture.size == (960, 540)
    ground = picture.getpixel((5, 5))
    assert "#%02X%02X%02X" % tuple(round(v / 8) * 8 for v in ground) in {
        "#%02X%02X%02X" % tuple(round(int(p[0][i:i + 2], 16) / 8) * 8 for i in (1, 3, 5)) for p in graphics.COVER_PALETTES}
    assert not graphics.is_dark("#%02X%02X%02X" % tuple(min(255, v) for v in ground))
    kept = list((project / "renders").glob(".cover-*.jpg"))
    assert len(kept) == 1
    drawn = kept[0].stat().st_mtime_ns
    again = site.get("/thumb/fixture-5s.jpg")
    assert again.data == first.data and kept[0].stat().st_mtime_ns == drawn   # drawn once
    again.close()
    edit(project, lambda data: data.update(title="Another name"))
    assert site.get("/thumb/fixture-5s.jpg").status_code == 200
    assert [p.name for p in (project / "renders").glob(".cover-*.jpg")] != [kept[0].name]   # a new title, a new cover
    assert len(list((project / "renders").glob(".cover-*.jpg"))) == 1
    # the owner's own thumbnail image takes the cover's place
    (project / "assets").mkdir(exist_ok=True)
    Image.new("RGB", (64, 36), "red").save(project / "assets" / "thumbnail-own.jpg")
    edit(project, lambda data: data.update(thumbnail={"file": "assets/thumbnail-own.jpg"}))
    assert Image.open(BytesIO(site.get("/thumb/fixture-5s.jpg").data)).size == (64, 36)


def test_a_video_can_be_archived_deleted_and_put_back(project, monkeypatch):
    from pipeline import web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    site = web.app.test_client()
    listed = lambda: {key: [v.get("name") or v["id"] for v in site.get("/api/state").get_json()[key]] for key in ("projects", "archived", "deleted")}
    assert listed() == {"projects": ["fixture-5s"], "archived": [], "deleted": []}

    assert site.post("/api/projects/fixture-5s/archive", json={"archived": True}).get_json()["ok"]
    assert listed()["archived"] == ["fixture-5s"] and listed()["projects"] == []
    run(project, until="validate", say=quiet)  # an archived video is still a whole, valid video
    assert site.post("/api/projects/fixture-5s/archive", json={"archived": False}).get_json()["ok"]
    assert "archived" not in load(project) and listed()["projects"] == ["fixture-5s"]

    before = sorted(p.name for p in project.iterdir())
    kept = site.post("/api/projects/fixture-5s/delete").get_json()["id"]
    assert not project.exists() and listed() == {"projects": [], "archived": [], "deleted": [kept]}
    assert sorted(p.name for p in (project.parent.parent / "trash" / kept).iterdir()) == before  # moved whole, nothing destroyed
    assert site.post("/api/projects/fixture-5s/delete").status_code == 404
    assert site.post(f"/api/deleted/{kept}/restore").get_json() == {"ok": True, "name": "fixture-5s"}
    assert sorted(p.name for p in project.iterdir()) == before and listed()["deleted"] == []
    assert site.post("/api/deleted/..--20260101-000000/restore").status_code == 404

    monkeypatch.setitem(web.JOB, "running", True)
    monkeypatch.setitem(web.JOB, "project", "fixture-5s")
    assert site.post("/api/projects/fixture-5s/delete").status_code == 409 and project.exists()  # never under a running job


def test_a_finished_file_can_be_removed_without_breaking_the_video(project, monkeypatch):
    from pipeline import web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    site = web.app.test_client()
    edit(project, lambda d: d.update(formats=["16x9", "1x1"], whatsapp_formats=["1x1"], burned_captions=["1x1"]))
    run(project, say=quiet)
    files = {(f["format"], f["variant"]): f["name"] for f in site.get("/api/projects/fixture-5s").get_json()["files"]}
    assert len(files) == 3

    small = next(name for (shape, variant), name in files.items() if variant == "whatsapp")
    assert site.post(f"/api/projects/fixture-5s/files/{small}/delete").get_json()["ok"]
    assert "whatsapp_formats" not in load(project) and load(project)["formats"] == ["16x9", "1x1"]
    square = next(name for (shape, variant), name in files.items() if shape == "1x1" and variant != "whatsapp")
    assert site.post(f"/api/projects/fixture-5s/files/{square}/delete").get_json()["ok"]
    after = site.get("/api/projects/fixture-5s").get_json()
    assert load(project)["formats"] == ["16x9"] and "burned_captions" not in load(project)
    assert [f["format"] for f in after["files"]] == ["16x9"] and after["summary"]["status"] == "Built"  # still a complete video
    moved = [p.name for p in (project.parent.parent / "trash" / "files").glob("*/*")]
    assert sorted(moved) == sorted([small, square]) and not (project / "renders" / square).exists()  # moved, not destroyed

    last = after["files"][0]["name"]
    refused = site.post(f"/api/projects/fixture-5s/files/{last}/delete")
    assert refused.status_code == 409 and "only format" in refused.get_json()["problems"][0]
    assert site.post("/api/projects/fixture-5s/files/nothing.mp4/delete").status_code == 404
    run(project, until="validate", say=quiet)


def test_answers_are_suggested_from_what_the_video_is_about(monkeypatch):
    from pipeline import web
    asked = []
    reply = json.dumps({"category": "Explainer", "style": "Hand-painted", "gender": "Female", "audience": "  Shop owners in Pune ",
                        "title": "FinShield: GST Filed in Minutes",
                        "points": ["Files GST", "", "Sends reminders"], "hook": "", "cta": "Book a demo", "unasked": "x"})
    choices = {"category": ["Advertisement", "Explainer"], "style": ["Editorial", "Cinematic"], "gender": ["Female", "Male"]}
    found = writer.suggest("FinShield files GST for shops.", choices, ask=lambda prompt: asked.append(prompt) or reply)
    # an answer outside its list is dropped, empty ones are left out, and a list of points becomes lines
    assert found == {"category": "Explainer", "gender": "Female", "title": "FinShield: GST Filed in Minutes", "audience": "Shop owners in Pune",
                     "points": "Files GST\nSends reminders", "cta": "Book a demo"}
    assert '- "category": Advertisement | Explainer' in asked[0] and "FinShield files GST for shops." in asked[0]
    with pytest.raises(writer.WriterError):
        writer.suggest("  ", choices, ask=lambda prompt: reply)
    with pytest.raises(writer.WriterError):
        writer.suggest("x", choices, ask=lambda prompt: "sorry, no")

    monkeypatch.setattr(writer, "_ask_claude", lambda prompt: reply)
    monkeypatch.setattr(writer.suggest, "__defaults__", (writer._ask_claude, ""))
    site = web.app.test_client()
    assert site.post("/api/suggest", json={"brief": "FinShield", "choices": choices}).get_json()["answers"]["category"] == "Explainer"
    assert site.post("/api/suggest", json={"brief": ""}).status_code == 400


GOOD_SCENE = """import React from "react"

import { appear, Card, Headline, type SceneProps } from "../../src/kit"

export default function Scene({ t, tall, c }: SceneProps) {
  return (
    <>
      <Headline c={c} t={t} tall={tall}>Checked by the tests</Headline>
      <Card c={c} left={tall ? 140 : 300} top={tall ? 700 : 420} width={800} height={300} style={{ opacity: appear(t, 0.3) }} />
    </>
  )
}
"""


def test_a_scene_is_animated_by_claude_code_one_at_a_time(project, monkeypatch):
    from pipeline import film, web
    from pipeline.settings import ROOT as root
    if not (root / "designed" / "node_modules").is_dir():
        pytest.skip("the drawing tools are not installed on this computer")
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    site = web.app.test_client()
    edit(project, lambda d: [s["visual"].update(design={"template": "title", "headline": "Plain layout"}) for s in d["scenes"]])
    edit(project, lambda d: d["scenes"][0].update(final=True))
    asked = []

    def agent(writes):
        def run_it(prompt, cwd, say, model, minutes):
            asked.append(prompt)
            assert (cwd / "KIT.md").is_file() and "Plain layout" in (cwd / "BRIEF.md").read_text(encoding="utf-8")
            (cwd / "s01.tsx").write_text(writes, encoding="utf-8")
            return "A card under a headline."
        return run_it

    # a scene that cannot be drawn is refused, twice asked for, and the video is left exactly as it was
    before = (project / "project.yaml").read_text(encoding="utf-8")
    with pytest.raises(writer.WriterError, match="could not be animated"):
        film.animate(project, "s01", say=quiet, agent=agent("export default function Scene() { return <div>{nothing.here}</div> }"))
    assert len(asked) == 2 and "could not be drawn" in asked[1]
    assert (project / "project.yaml").read_text(encoding="utf-8") == before and not film.scene_file(project, "s01").exists()
    with pytest.raises(writer.WriterError, match="Animate the scene first"):
        film.animate(project, "s01", note="bigger", say=quiet, agent=agent(GOOD_SCENE))

    film.animate(project, "s01", say=quiet, agent=agent(GOOD_SCENE))
    saved = load(project)["scenes"][0]
    assert saved["visual"]["design"] == {"template": "title", "headline": "Plain layout", "code": "film/s01.tsx"}
    assert "final" not in saved  # a newly drawn scene has to be watched and approved again
    assert film.scene_file(project, "s01").read_text(encoding="utf-8") == GOOD_SCENE
    for shape in ("wide", "tall"):
        clip = site.get(f"/film/fixture-5s/s01-{shape}.mp4")
        assert clip.status_code == 200 and len(clip.data) > 2000
        clip.close()
    # asking for a change keeps the version it replaces
    asked.clear()
    film.animate(project, "s01", note="Make the card green", say=quiet, agent=agent(GOOD_SCENE.replace("0.3", "0.5")))
    assert "Make the card green" in asked[0] and (project / "film" / "history" / "s01-1.tsx").read_text(encoding="utf-8") == GOOD_SCENE

    # the build draws the scene from its code, and from the plain layout if the code is ever broken
    said = []
    run(project, say=said.append)
    assert not any("WARN" in line for line in said) and sum(line.startswith("design    MISS s01") for line in said) >= 1
    film.scene_file(project, "s01").write_text("export default function Scene() { return <div>{nothing.here}</div> }", encoding="utf-8")
    said.clear()
    run(project, say=said.append)
    assert any("WARN s01" in line and "plain layout" in line for line in said)

    # publishing to GitHub was removed (2026-11-19): there is no such action any more
    assert site.post("/api/projects/fixture-5s/publish").status_code == 404
    assert site.post("/api/projects/fixture-5s/verify").status_code == 404


def test_all_remaining_scenes_are_written_in_one_sitting(project):
    from pipeline import film
    from pipeline.settings import ROOT as root
    if not (root / "designed" / "node_modules").is_dir():
        pytest.skip("the drawing tools are not installed on this computer")
    edit(project, lambda d: [s["visual"].update(design={"template": "title", "headline": "Plain layout"}) for s in d["scenes"]])
    ids = [s["id"] for s in load(project)["scenes"]]
    if len(ids) < 2:
        pytest.skip("the fixture has a single scene")
    ids = ids[:3]
    broken = ids[-1]
    asked = []

    def agent(prompt, cwd, say, model, minutes):
        asked.append(prompt)
        if len(asked) == 1:  # the one sitting: every scene is named, and starts as an empty placeholder
            for one in ids:
                assert f"- {one}.tsx lasts" in prompt and (cwd / f"{one}.tsx").read_text(encoding="utf-8") == film.PLACEHOLDER
                (cwd / f"{one}.tsx").write_text(GOOD_SCENE if one != broken else "export default function Scene() { return <div>{nothing.here}</div> }",
                                                encoding="utf-8")
        return "done"

    # the scenes that came out right are kept; the one that could not be drawn is left as it was, and said so
    with pytest.raises(writer.WriterError, match=f"{len(ids) - 1} of {len(ids)} scenes are ready"):
        film.animate_all(project, ids, say=quiet, agent=agent)
    assert len(asked) == 2 and "could not be drawn" in asked[1]  # one sitting, then one repair of the broken scene
    saved = {s["id"]: s for s in load(project)["scenes"]}
    for one in ids[:-1]:
        assert saved[one]["visual"]["design"]["code"] == f"film/{one}.tsx"
        assert film.scene_file(project, one).read_text(encoding="utf-8") == GOOD_SCENE
        assert (project / "film" / "preview" / f"{one}-wide.mp4").stat().st_size > 2000
    assert "code" not in saved[broken]["visual"]["design"] and not film.scene_file(project, broken).exists()


def test_a_video_takes_its_own_logo_and_thumbnail(project, monkeypatch):
    import io
    from PIL import Image
    from pipeline import web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    site = web.app.test_client()
    held = io.BytesIO()
    Image.new("RGB", (800, 800), "#cc3300").save(held, "PNG")

    def send(what, data=None):
        form = {"what": what, **({"file": (io.BytesIO(data), "My Picture.PNG")} if data else {})}
        return site.post("/api/projects/fixture-5s/picture", data=form, content_type="multipart/form-data")

    assert send("thumbnail", b"not a picture").get_json()["ok"]  # the name decides; a broken file is caught by the build
    assert send("thumbnail", held.getvalue()).get_json()["file"].startswith("assets/thumbnail-")
    assert send("logo", held.getvalue()).get_json()["file"].startswith("assets/logo-")
    assert site.post("/api/projects/fixture-5s/picture", data={"what": "logo", "file": (io.BytesIO(b"x"), "notes.txt")},
                     content_type="multipart/form-data").status_code == 400
    saved = load(project)
    assert saved["logo"].endswith(".png") and saved["thumbnail"]["file"].endswith(".png")

    edit(project, lambda d: d["thumbnail"].update(in_video=True))
    manifest = run(project, say=quiet)
    own = manifest["thumbnails"][-1]
    assert own["own"] and own["number"] == 6 and (project / own["file"]).is_file() and len(manifest["thumbnails"]) == 6
    with Image.open(project / own["file"]) as picture:
        assert list(picture.size) == own["size"] and picture.getpixel((5, 5))[0] > 150  # fills the frame, in its own colour
    assert send("thumbnail").get_json() == {"ok": True, "file": None} and "thumbnail" in load(project)  # in_video stays
    assert send("logo").get_json()["ok"] and "logo" not in load(project)


def test_a_brand_kit_is_worked_out_from_a_website_or_a_screenshot(tmp_path, monkeypatch):
    import io
    from PIL import Image
    from pipeline import brandkit, sources, web
    monkeypatch.setenv("VIDPIPE_CACHE", str(tmp_path / "cache"))
    shot = tmp_path / "site.jpg"
    Image.new("RGB", (2400, 1500), "#F8FAFC").save(shot)
    asked = []
    reply = json.dumps({"name": "FinShield", "tagline": "See, control and protect your business cash.", "about": "Forecasts cash flow.",
                        "audience": "Indian small businesses", "tone": "calm, expert", "fonts": "geometric sans-serif",
                        "palette": ["#0d9488", "teal", "#0F172A"], "colours": {"background": "#F8FAFC", "accent": "#0D9488", "text": "#F1F5F9"},
                        "end_card": {"headline": "Get started", "subline": "", "cta": ""}, "logo_box": [0.02, 0.02, 0.2, 0.08]})

    def claude(prompt, picture):
        asked.append(prompt)
        with Image.open(picture) as seen:
            assert picture.name.endswith(".png") and max(seen.size) <= 1800  # shrunk to a size that is quick to look at
        return "Here it is:\n" + reply

    found = brandkit.from_picture(shot, ask=claude)
    kit = found["kit"]
    assert kit["name"] == "FinShield" and kit["end_card"] == {"headline": "Get started"}
    assert kit["colours"] == {"background": "#F8FAFC", "accent": "#0D9488", "text": "#111827"}  # pale text on a pale page: replaced
    assert kit["guidelines"]["palette"] == "#0D9488, #0F172A" and kit["guidelines"]["tone"] == "calm, expert"
    assert found["logo"].startswith("data:image/png;base64,")  # cut out of the picture where Claude said the logo is
    with pytest.raises(writer.WriterError):
        brandkit.from_picture(shot, ask=lambda prompt, picture: "I could not open it")

    # from an address: the page's own words and colours go to Claude, and the site's own logo file is preferred
    icon = io.BytesIO()
    Image.new("RGBA", (180, 180), "#0D9488").save(icon, "PNG")
    page = (b'<html><head><title>FinShield | Cash control</title><meta name="description" content="See your cash.">'
            b'<link rel="apple-touch-icon" href="/icon.png"><style>a{color:#0D9488} b{color:#0D9488} i{color:#F59E0B}</style></head>'
            b"<body><h1>See, control and protect your business cash.</h1></body></html>")
    fetched = []
    monkeypatch.setattr(sources, "_fetch", lambda url: fetched.append(url) or ((icon.getvalue(), "image/png", "") if url.endswith("icon.png") else (page, "text/html", "")))
    found = brandkit.from_website("finshield.example.com", ask=claude, shoot=lambda link, out: Image.new("RGB", (1440, 1000), "#F8FAFC").save(out))
    assert fetched == ["https://finshield.example.com", "https://finshield.example.com/icon.png"]
    assert "Page title: FinShield | Cash control" in asked[-1] and "#0D9488, #F59E0B" in asked[-1] and "Description: See your cash." in asked[-1]
    assert found["kit"]["end_card"]["cta"] == "finshield.example.com"  # the address stands in when the site shows no contact
    with Image.open(io.BytesIO(__import__("base64").b64decode(found["logo"].split(",")[1]))) as logo:
        assert logo.size == (180, 180)
    with pytest.raises(writer.WriterError, match="website address"):
        brandkit.from_website("not an address", ask=claude)

    # the website: a screenshot fills the form, and the guidelines are kept with the kit
    monkeypatch.setattr(brandkit, "ask_about_picture", claude)
    monkeypatch.setattr(brandkit.from_picture, "__defaults__", ("", claude))
    monkeypatch.setattr(web, "brands_dir", lambda: tmp_path / "brands")
    site = web.app.test_client()
    held = io.BytesIO()
    Image.new("RGB", (1200, 800), "#F8FAFC").save(held, "PNG")
    held.seek(0)
    sent = site.post("/api/brands/suggest", data={"file": (held, "site.png")}, content_type="multipart/form-data").get_json()
    assert sent["ok"] and sent["kit"]["name"] == "FinShield" and sent["logo"]
    assert site.post("/api/brands/suggest", data={"file": (io.BytesIO(b"x"), "site.pdf")}, content_type="multipart/form-data").status_code == 400
    saved = site.post("/api/brands", json={"brand": {**sent["kit"], "guidelines": {**sent["kit"]["guidelines"], "made_up": "x"}}, "logo_data": sent["logo"]})
    assert saved.get_json() == {"ok": True, "id": "finshield"}
    kept = yaml.safe_load((tmp_path / "brands" / "finshield" / "brand.yaml").read_text(encoding="utf-8"))
    assert kept["guidelines"]["tagline"].startswith("See, control") and "made_up" not in kept["guidelines"] and kept["logo"] == "logo.png"


def test_a_scene_can_be_made_with_google_flow_or_veo_instead(project, monkeypatch, tmp_path):
    from pipeline import ff, footage, web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    site = web.app.test_client()
    edit(project, lambda d: [s["visual"].update(design={"template": "title", "headline": "Plain layout"}) for s in d["scenes"]])
    edit(project, lambda d: (d.update(script={"style": {"video_style": "Cinematic", "palette": "Navy and gold"}}),
                             d["scenes"][0].update(final=True, plan={"prompt": "A shopkeeper counting cash"})))
    asked = []

    class Flow:
        def _create(self, mode, prompt, options, folder, minutes):
            asked.append((mode, prompt, [str(o) for o in options]))
            clip = tmp_path / f"flow-{len(asked)}.mp4"
            ff.ffmpeg(["-f", "lavfi", "-i", "testsrc=size=640x360:rate=24:duration=3", "-f", "lavfi", "-i", "sine=duration=3",
                       "-shortest", "-pix_fmt", "yuv420p", clip])
            return [clip]

    saved = footage.make(project, "s01", "veo", say=quiet, provider=Flow())
    mode, prompt, options = asked[0]
    assert mode == "flow-text-to-video" and options[:4] == ["--model", "veo-3.1-lite", "--duration", "8"]  # Veo is always 8 s
    assert prompt.startswith("A shopkeeper counting cash Cinematic. Navy and gold.") and "No on-screen text" in prompt
    scene = load(project)["scenes"][0]
    assert saved == "assets/footage-s01-1.mp4" and scene["visual"]["file"] == saved and scene["made_with"] == "veo"
    assert "final" not in scene and scene["visual"]["design"]["headline"] == "Plain layout"  # the layout stays, to switch back to
    assert not any(s["codec_type"] == "audio" for s in ff.probe(project / saved)["streams"])  # the model's own sound is dropped

    # correcting a clip is rewording what it shows; Flow's own model follows the scene's length
    footage.make(project, "s01", "flow", prompt="A shopkeeper smiling at a phone", say=quiet, provider=Flow())
    assert asked[1][1].startswith("A shopkeeper smiling at a phone") and asked[1][2][1] == "omni-flash" and asked[1][2][3] == "3"
    scene = load(project)["scenes"][0]
    assert scene["visual"]["file"] == "assets/footage-s01-2.mp4" and scene["plan"]["prompt"] == "A shopkeeper smiling at a phone"
    assert (project / "assets" / "footage-s01-1.mp4").is_file()  # the earlier clip is kept

    class Refuses:
        def _create(self, *given):
            raise RuntimeError("The Google Flow tab is hidden.")
    with pytest.raises(writer.WriterError, match="tab is hidden"):
        footage.make(project, "s02", "flow", say=quiet, provider=Refuses())
    assert "made_with" not in load(project)["scenes"][1]

    # the build uses the clip for that scene and the plain layout for the other
    said = []
    manifest = run(project, say=said.append)
    assert [("designed" in clip) for clip in manifest["clips"]] == [False, True]
    assert sum(line.startswith("design    MISS s02") for line in said) >= 1 and not any(line.startswith("design    MISS s01") for line in said)
    edit(project, lambda d: d["scenes"][0].pop("made_with"))  # back to Claude Code: the layout is drawn again
    said.clear()
    run(project, say=said.append)
    assert any(line.startswith("design    ") and " s01 " in line for line in said)
    assert site.post("/api/projects/fixture-5s/footage", json={"scene": "s01", "maker": "sora"}).status_code == 400



def test_a_built_video_goes_to_davinci_resolve_and_the_edit_comes_back(project, monkeypatch):
    import io
    import xml.etree.ElementTree as ET
    from pipeline import resolve, web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    site = web.app.test_client()
    assert site.get("/api/projects/fixture-5s/resolve").get_json()["packages"] == []  # nothing to hand over before a build
    assert site.post("/api/projects/fixture-5s/resolve").status_code == 409

    edit(project, lambda d: d.update(formats=["16x9", "9x16"], whatsapp_formats=[],
                                     end_card={"headline": "Thank you", "seconds": 2}))
    built = run(project, say=quiet)
    assert site.post("/api/projects/fixture-5s/resolve").get_json()["ok"]
    state = site.get("/api/projects/fixture-5s/resolve").get_json()
    assert [(p["format"], p["current"]) for p in state["packages"]] == [("16x9", True), ("9x16", True)]

    scenes = load(project)["scenes"]
    timeline = json.loads((project / "build" / "timeline.json").read_text(encoding="utf-8"))
    for shape, size in (("16x9", ("1920", "1080")), ("9x16", ("1080", "1920"))):
        folder = project / "resolve" / shape
        root = ET.parse(next(folder.glob("*.fcpxml"))).getroot()
        assert root.get("version") == "1.8" and (root.find("resources/format").get("width"), root.find("resources/format").get("height")) == size
        spine = root.find("library/event/project/sequence/spine")
        assert len(spine) == len(scenes) + 1  # every scene, then the end card
        frames = lambda value: int(value.split("/")[0]) if "/" in value else 0
        at = 0
        for clip in spine:  # clips sit end to end from zero, each as long as the build made it
            assert frames(clip.get("offset")) == at
            at += frames(clip.get("duration"))
        assert at == round(timeline["duration"] * timeline["fps"]) == frames(root.find("library/event/project/sequence").get("duration"))
        assert [len(clip) for clip in spine] == [1] * len(scenes) + [0]  # one voice line under each scene, none under the card
        for asset in root.findall("resources/asset"):  # every file the timeline names is in the folder
            path = Path(asset.get("src").removeprefix("file:///").replace("%20", " "))
            assert path.is_file() and folder in path.parents
        assert (folder / "captions.srt").is_file() and (folder / "READ ME FIRST.txt").is_file()
    assert site.get("/download/fixture-5s/resolve-16x9.zip").status_code == 200

    edit(project, lambda d: d["scenes"][0].update(narration="A different first line for the video."))
    run(project, say=quiet)  # built again: the old timeline no longer matches
    assert [p["current"] for p in site.get("/api/projects/fixture-5s/resolve").get_json()["packages"]] == [False, False]

    video = (project / built["deliverables"][1]["file"]).read_bytes()  # stands in for the file exported from Resolve
    send = lambda name: site.post("/api/projects/fixture-5s/edited", data={"file": (io.BytesIO(video), name)},
                                  content_type="multipart/form-data")
    assert send("notes.txt").status_code == 400
    assert send("My Final Cut.mp4").get_json() == {"ok": True, "name": "fixture_test5_v001_9x16_en-IN_1080p_edited.mp4", "notes": []}
    assert send("second go.mp4").get_json()["ok"]  # the same shape again replaces the first, which is kept in trash
    kept = site.get("/api/projects/fixture-5s/resolve").get_json()["edited"]
    assert [(e["name"], e["format"], e["height"]) for e in kept] == [("fixture_test5_v001_9x16_en-IN_1080p_edited.mp4", "9x16", 1920)]
    trashed = [p.name for p in (project.parent.parent / "trash" / "files").glob("*/*_edited.mp4")]  # the trash folder is shared by every test in a run
    assert trashed == ["fixture_test5_v001_9x16_en-IN_1080p_edited.mp4"]
    assert site.get(f"/edited/fixture-5s/{kept[0]['name']}").status_code == 200
    assert site.post(f"/api/projects/fixture-5s/edited/{kept[0]['name']}/delete").get_json()["ok"]
    assert resolve.edited(project) == []

def test_a_script_and_clips_made_outside_the_studio_can_be_used(project, monkeypatch, tmp_path):
    import io
    from pipeline import ff, footage, web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    site = web.app.test_client()

    # a script written elsewhere: the words are kept, and every scene gets a plain layout so it can be built at once
    own = site.post("/api/import-scenes", json={"designed": True, "text": "Scene 1\nNarration: Is your salary safe?\n"
                                                "Visual: A phone alert.\nScene 2\nNarration: FinShield watches every account."})
    scenes = own.get_json()["script"]["scenes"]
    assert [s["narration"] for s in scenes] == ["Is your salary safe?", "FinShield watches every account."]
    assert all(s["visual"]["design"]["template"] == "title" for s in scenes)
    assert "design" not in site.post("/api/import-scenes", json={"text": "Scene 1\nNarration: Hello."}).get_json()["script"]["scenes"][0]["visual"]

    # a clip made elsewhere becomes one scene's picture
    edit(project, lambda d: [s["visual"].update(design={"template": "title", "headline": "Plain layout"}) for s in d["scenes"]])
    edit(project, lambda d: d["scenes"][0].update(final=True))
    clip = tmp_path / "made-elsewhere.mov"
    ff.ffmpeg(["-f", "lavfi", "-i", "testsrc=size=640x360:rate=24:duration=2", "-f", "lavfi", "-i", "sine=duration=2",
               "-shortest", "-pix_fmt", "yuv420p", clip])

    def send(scene, name=None, data=b"", **more):
        form = {"scene": scene, **more, **({"file": (io.BytesIO(data), name)} if name else {})}
        return site.post("/api/projects/fixture-5s/own-clip", data=form, content_type="multipart/form-data")

    added = send("s01", "made-elsewhere.mov", clip.read_bytes()).get_json()
    scene = load(project)["scenes"][0]
    assert added["file"] == "assets/own-s01-1.mp4" and scene["visual"]["file"] == added["file"] and scene["made_with"] == "own"
    assert "final" not in scene and scene["visual"]["design"]["headline"] == "Plain layout"
    assert not any(s["codec_type"] == "audio" for s in ff.probe(project / added["file"])["streams"])  # its sound is not used
    assert site.get("/poster/fixture-5s/s01-footage.jpg").status_code == 200

    # what is not a video or a picture is refused and changes nothing
    assert send("s02", "notes.txt", b"hello").status_code == 400
    assert send("s02", "broken.mp4", b"not a video").status_code == 400
    assert "made_with" not in load(project)["scenes"][1] and not list((project / "assets").glob("own-s02-*"))

    # the build uses the clip for that scene
    manifest = run(project, say=quiet)
    assert [("designed" in c) for c in manifest["clips"]] == [False, True]

    # removing it brings the layout back; the file is kept
    assert send("s01").get_json() == {"ok": True}
    scene = load(project)["scenes"][0]
    assert "made_with" not in scene and "file" not in scene["visual"] and (project / added["file"]).is_file()
    send("s01", "made-elsewhere.mov", clip.read_bytes())
    send("s01", back="flow")  # in a video made with Google Flow the scene goes back to Flow
    assert load(project)["scenes"][0]["made_with"] == "flow"


def test_a_running_job_can_be_stopped_but_not_a_publish(monkeypatch):
    import time
    from pipeline import web
    monkeypatch.setattr(web, "_end_helpers", lambda: None)
    monkeypatch.setattr(web.library, "remember_job", lambda record: None)
    site = web.app.test_client()

    def wait():
        for _ in range(200):
            if not web.JOB["running"]:
                return
            time.sleep(0.05)
        pytest.fail("the job never ended")

    def slow(say):
        say("build     started")
        for _ in range(400):
            time.sleep(0.02)
            say("")

    with web.app.app_context():
        web._start("build", "some-video", slow)
    assert site.post("/api/job/stop").get_json() == {"ok": True}
    wait()
    assert web.JOB["status"] == "stopped" and web.JOB["message"].startswith("You stopped it") and web.JOB["log"][0] == "build     started"

    with web.app.app_context():
        web._start("publish", "some-video", lambda say: time.sleep(0.6))
    assert site.post("/api/job/stop").status_code == 409  # half a release is worse than a wait
    wait()
    assert web.JOB["status"] == "done"
    assert site.post("/api/job/stop").get_json() == {"ok": True}  # nothing running: nothing to do


def test_captions_follow_the_words_as_they_are_spoken():
    from pipeline import align
    text = "FinShield watches every account, alerts you in seconds."
    heard = [["Finshield", 0.20, 0.70], ["watches", 0.70, 1.10], ["every", 1.10, 1.40], ["account", 1.40, 2.00],
             ["alerts", 2.60, 3.00], ["you", 3.00, 3.15], ["in", 3.15, 3.30], ["seconds", 3.30, 4.00]]
    times = align.fit(text, heard, 4.2)
    assert [t[0] for t in times] == [0.2, 0.7, 1.1, 1.4, 2.6, 3.0, 3.15, 3.3]            # the recording's own timing
    assert all(a[1] == b[0] for a, b in zip(times, times[1:])) and times[-1][1] == 4.0   # a word stays lit until the next

    # a word the listener got wrong is placed between its neighbours; too little recognised means no timing at all
    patchy = align.fit(text, [w for w in heard if w[0] not in ("every", "you")], 4.2)
    assert patchy[1][0] < patchy[2][0] < patchy[3][0] and patchy[4][0] < patchy[5][0] < patchy[6][0]
    assert align.fit(text, heard[:3], 4.2) is None and align.fit(text, [], 4.2) is None
    assert align.fit("नमस्ते दोस्तों, स्वागत है।", [["नमस्ते", 0.1, 0.6], ["दोस्तों", 0.6, 1.2], ["स्वागत", 1.5, 2.0], ["है", 2.0, 2.2]], 2.5)[2][0] == 1.5

    # cues begin when their first word is spoken, and each highlighted word lasts as long as it is said
    long = "FinShield watches every bank login, flags unusual activity within seconds, and reports it."
    spoken = [[round(0.3 + 0.5 * i, 3), round(0.8 + 0.5 * i, 3)] for i in range(len(long.split()))]
    cues = captions.build_cues([{"start": 10.0, "voice_seconds": 7.5, "narration": long, "words": spoken}], CAPTIONS)
    assert len(cues) == 2 and cues[0]["start"] == 10.3 and cues[0]["end"] == cues[1]["start"] and cues[1]["end"] == 17.5
    assert captions.check(cues, 20.0, CAPTIONS) == []
    lit = captions.states(cues, "highlight")
    assert len(lit) == len(long.split()) and lit[0][0] == 10.3 and round(lit[1][0] - lit[0][0], 3) == 0.5
    assert all(a[1] <= b[0] + 0.001 for a, b in zip(lit, lit[1:]))
    # word times that do not match the narration are ignored, not trusted
    assert "words" not in captions.build_cues([{"start": 0, "voice_seconds": 5, "narration": long, "words": spoken[:3]}], CAPTIONS)[0]


def test_the_script_chooses_music_and_sound_effects():
    from pipeline import media, sound
    assert sound.pick_music({"genre": "Corporate", "mood": "Optimistic and confident"}) == "corporate"
    assert sound.pick_music({"mood": "calm, warm piano"}) == "calm" and sound.pick_music("Sitar and tabla fusion") == "indian"
    assert sound.pick_music("Epic orchestral strings") == "cinematic" and sound.pick_music("something jazzy") == "corporate"
    assert sound.pick_music({"genre": "No music"}) is None and sound.pick_music({}) is None
    assert sound.pick_effects({"sound": "A sharp notification alert as the warning appears", "transition": "Whoosh to the next scene"}) == [("alert", "start"), ("whoosh", "end")]
    assert sound.pick_effects({"sound": "Quiet room tone", "transition": "Straight cut"}) == [] and sound.pick_effects(None) == []
    # a video has music unless its direction says none: "none" under ambient sounds is not a wish for silence
    assert sound.pick_music({"genre": "Warm acoustic", "ambience": "None", "transitions": "A beat of silence before the price"}) == "calm"
    assert sound.pick_music({"genre": "None"}) is None and sound.pick_music({"genre": "Piano", "mood": "no music under the voice"}) is None
    # a second sound named for a scene is heard at its moment: where its last sentence begins
    assert sound.pick_effects({"sound": "A soft whoosh as the title arrives, then a ding when the figure lands", "transition": "A click into the next"}) == [("whoosh", "start"), ("ding", "mid"), ("click", "end")]
    assert sound.moment("One sentence only.") == 0.5 and sound.moment("Short. Then a much longer sentence that ends the scene.") == 0.3
    assert sound.moment("A long opening sentence that sets the whole thing up. Then the point.") == 0.783
    assert sound.when("start", "A. B.", 10) == 0.15 and sound.when("end", "A. B.", 10) == 9.7 and sound.when("mid", "One sentence only.", 10) == 5.0
    assert [media.photo_move(note) for note in ("Slow push in", "Pull out to reveal", "Pan left across the desk", "Static, locked off", "Tilt up", "")] == ["in", "out", "left", "still", "up", "in"]


def test_sound_effects_are_mixed_where_the_script_asks(project):
    from pipeline import ff, web
    from pipeline.settings import load_settings
    if not Path(load_settings()["sound"]["python"]).is_file():
        pytest.skip("the music maker's Python is not on this computer")
    edit(project, lambda d: d.update(formats=["16x9"], whatsapp_formats=[]))
    plain = run(project, until="mix", say=quiet)["mix"]["key"]
    edit(project, lambda d: (d.update(sound_effects=True), d["scenes"][0].update(plan={"sound": "A notification alert", "transition": "whoosh"})))
    said = []
    manifest = run(project, until="mix", say=said.append)
    assert manifest["mix"]["key"] != plain and any("2 sound effects" in line for line in said)
    edit(project, lambda d: d.pop("sound_effects"))  # switched off: the notes stay, the sounds go
    assert run(project, until="mix", say=quiet)["mix"]["key"] == plain

    # the studio's own music goes into the video's files and becomes its music
    import pipeline.web as site_module
    site = web.app.test_client()
    site_module.PROJECTS, kept = project.parent, site_module.PROJECTS
    try:
        added = site.post("/api/projects/fixture-5s/studio-music", json={"style": "calm", "apply": True}).get_json()
        assert added == {"ok": True, "file": "assets/music-studio-calm.wav"} and load(project)["music"]["file"] == added["file"]
        assert float(ff.probe(project / added["file"])["format"]["duration"]) > 10
        assert site.post("/api/projects/fixture-5s/studio-music", json={"style": "polka"}).status_code == 400
    finally:
        site_module.PROJECTS = kept
    assert run(project, until="mix", say=quiet)["mix"]["key"] != plain


def test_the_phone_link_shows_finished_files_and_nothing_else(tmp_path):
    from pipeline import review
    renders = tmp_path / "my-video" / "renders"
    renders.mkdir(parents=True)
    (renders / "my_main_v001_9x16_en-IN_1080p.mp4").write_bytes(b"video")
    (renders / "captions.srt").write_text("1", encoding="utf-8")
    (tmp_path / "my-video" / "project.yaml").write_text("title: x", encoding="utf-8")
    phone = review.site.test_client()
    assert review.state("my-video") == {"on": False, "link": None, "network": review.address() is not None}
    assert phone.get("/r/anything/my-video").status_code == 404  # off: nothing answers
    review._STATE.update(secret="s3cret-s3cret", projects=lambda: tmp_path)
    try:
        page = phone.get("/r/s3cret-s3cret/my-video")
        assert page.status_code == 200 and b"Vertical 9:16" in page.data and b"captions.srt" not in page.data
        assert phone.get("/r/s3cret-s3cret/my-video/file/my_main_v001_9x16_en-IN_1080p.mp4").data == b"video"
        for wrong in ("/r/guess/my-video", "/r/s3cret-s3cret/other-video", "/r/s3cret-s3cret/my-video/file/captions.srt",
                      "/r/s3cret-s3cret/my-video/file/..%2Fproject.yaml", "/", "/api/state", "/r/s3cret-s3cret/"):
            assert phone.get(wrong).status_code == 404, wrong
        assert phone.post("/r/s3cret-s3cret/my-video").status_code == 405  # watching only
    finally:
        review._STATE.update(secret=None, projects=None)


def test_a_finished_video_is_posted_to_youtube_instagram_and_linkedin(tmp_path, monkeypatch):
    import urllib.parse
    from pipeline import social, web
    keys = tmp_path / "keys.env"
    keys.write_text("YOUTUBE_CLIENT_ID=yt-id\nYOUTUBE_CLIENT_SECRET=yt-secret\nLINKEDIN_CLIENT_ID=li-id\nLINKEDIN_CLIENT_SECRET=li-secret\n", encoding="utf-8")
    monkeypatch.setenv("VIDPIPE_KEYS", str(keys))
    monkeypatch.setattr(web, "PROJECTS", tmp_path)
    monkeypatch.setattr(web.library, "remember_job", lambda record: None)
    video = tmp_path / "my-video" / "renders"
    video.mkdir(parents=True)
    (video / "my_main_v001_16x9_en-IN_1080p.mp4").write_bytes(b"w" * 5000)
    (video / "my_main_v001_9x16_en-IN_1080p.mp4").write_bytes(b"t" * 3000)
    (tmp_path / "my-video" / "project.yaml").write_text("title: My video\nlanguage: hi-IN\n", encoding="utf-8")
    calls = []

    def reply(status, payload=None, **more):
        return status, more, json.dumps(payload or {}).encode()

    def service(method, url, headers=None, data=None, length=None, timeout=120):
        body = data.read() if hasattr(data, "read") else (data or b"")
        calls.append((method, url, dict(headers or {}), body))
        host, path = urllib.parse.urlparse(url).netloc, urllib.parse.urlparse(url).path
        if host == "oauth2.googleapis.com":
            return reply(200, {"access_token": "yt-access", "refresh_token": "yt-refresh", "expires_in": 3600})
        if path.endswith("/channels"):
            return reply(200, {"items": [{"snippet": {"title": "Knobly"}}]})
        if "upload/youtube/v3/videos" in url:
            return reply(200, location="https://upload.example/session-1")
        if host == "upload.example":
            return reply(201, {"id": "VID123"})
        if "captions" in url or "thumbnails" in url:
            return reply(200)
        if path == "/oauth/v2/accessToken":
            return reply(200, {"access_token": "li-access", "expires_in": 5184000})
        if path == "/v2/userinfo":
            return reply(200, {"sub": "abc9", "name": "Asha Rao"})
        if "action=initializeUpload" in url:
            return reply(200, {"value": {"video": "urn:li:video:V1", "uploadToken": "tok", "uploadInstructions": [
                {"uploadUrl": "https://li-upload.example/p1", "firstByte": 0, "lastByte": 2999},
                {"uploadUrl": "https://li-upload.example/p2", "firstByte": 3000, "lastByte": 4999}]}})
        if host == "li-upload.example":
            return reply(200, etag='"etag-' + path[-2:] + '"')
        if "action=finalizeUpload" in url:
            return reply(200)
        if "/rest/videos/" in url:
            return reply(200, {"status": "AVAILABLE"})
        if path == "/rest/posts":
            return reply(201, **{"x-restli-id": "urn:li:share:777"})
        if host == "graph.instagram.com" and path.endswith("/me"):
            return reply(200, {"user_id": "1789", "username": "knobly"})
        if path.endswith("/1789/media"):
            return reply(200, {"id": "C55", "uri": "https://rupload.facebook.com/ig-api-upload/v27.0/C55"})
        if host == "rupload.facebook.com":
            return reply(200, {"success": True})
        if path.endswith("/C55"):
            return reply(200, {"status_code": "FINISHED"})
        if path.endswith("/media_publish"):
            return reply(200, {"id": "M99"})
        if path.endswith("/M99"):
            return reply(200, {"permalink": "https://www.instagram.com/reel/XYZ/"})
        return reply(404, {"error": {"message": "unexpected " + url}})
    monkeypatch.setattr(social, "_http", service)
    site = web.app.test_client()

    # nothing is connected until the owner signs in; Instagram waits for its pasted token
    assert [(p["id"], p["connected"], p["missing"]) for p in site.get("/api/social").get_json()["platforms"]] == [
        ("youtube", False, []), ("instagram", False, ["INSTAGRAM_TOKEN"]), ("linkedin", False, [])]
    assert site.post("/api/social/instagram/connect").status_code == 400
    for platform, account in (("youtube", "Knobly"), ("linkedin", "Asha Rao")):
        address = urllib.parse.urlparse(site.post(f"/api/social/{platform}/connect").get_json()["url"])
        asked = urllib.parse.parse_qs(address.query)
        assert asked["redirect_uri"][0].endswith(f"/oauth/{platform}") and asked["response_type"] == ["code"]
        assert b"Not connected" in site.get(f"/oauth/{platform}?code=c1&state=forged").data  # a sign-in the studio did not start
        assert account.encode() in site.get(f"/oauth/{platform}?code=c1&state={asked['state'][0]}").data
    saved = json.loads((tmp_path / "social-tokens.json").read_text(encoding="utf-8"))  # kept beside the keys, not in the repository
    assert saved["youtube"]["refresh_token"] == "yt-refresh" and saved["linkedin"]["person"] == "urn:li:person:abc9"
    keys.write_text(keys.read_text(encoding="utf-8") + "INSTAGRAM_TOKEN=ig-token\n", encoding="utf-8")
    assert all(p["connected"] for p in site.get("/api/social").get_json()["platforms"])

    # one post, three platforms, each with the shape chosen for it
    calls.clear()
    made = social.post(tmp_path / "my-video", [{"platform": "youtube", "file": "my_main_v001_16x9_en-IN_1080p.mp4"},
                                               {"platform": "instagram", "file": "my_main_v001_9x16_en-IN_1080p.mp4"},
                                               {"platform": "linkedin", "file": "my_main_v001_16x9_en-IN_1080p.mp4"}],
                       "My video", "Watch this. #knobly", "unlisted", say=quiet)
    assert [p["url"] for p in made] == ["https://youtu.be/VID123", "https://www.instagram.com/reel/XYZ/", "https://www.linkedin.com/feed/update/urn:li:share:777/"]
    start = next(c for c in calls if "upload/youtube/v3/videos" in c[1])
    assert json.loads(start[3])["status"]["privacyStatus"] == "unlisted" and json.loads(start[3])["snippet"]["defaultLanguage"] == "hi"
    assert next(c for c in calls if c[1] == "https://upload.example/session-1")[3] == b"w" * 5000
    assert next(c for c in calls if "rupload" in c[1])[2]["file_size"] == "3000"
    assert [len(c[3]) for c in calls if "li-upload.example" in c[1]] == [3000, 2000]
    assert json.loads(next(c for c in calls if "finalizeUpload" in c[1])[3])["finalizeUploadRequest"]["uploadedPartIds"] == ["etag-p1", "etag-p2"]
    posted = json.loads(next(c for c in calls if c[1].endswith("/rest/posts"))[3])
    assert posted["author"] == "urn:li:person:abc9" and posted["content"]["media"]["id"] == "urn:li:video:V1"
    assert [p["platform"] for p in site.get("/api/projects/my-video/posts").get_json()["posts"]] == ["linkedin", "instagram", "youtube"]
    assert not any("secret" in line or "ig-token" in line for line in (tmp_path / "my-video" / "posts.jsonl").read_text(encoding="utf-8").splitlines())

    # one platform refusing does not stop the others, and the reason is the platform's own
    def refusing(method, url, headers=None, data=None, length=None, timeout=120):
        if "upload/youtube" in url:
            return reply(403, {"error": {"message": "Quota exceeded"}})
        return service(method, url, headers, data, length, timeout)
    monkeypatch.setattr(social, "_http", refusing)
    with pytest.raises(social.SocialError, match="YouTube: .*Quota exceeded"):
        social.post(tmp_path / "my-video", [{"platform": "youtube", "file": "my_main_v001_16x9_en-IN_1080p.mp4"},
                                            {"platform": "instagram", "file": "my_main_v001_9x16_en-IN_1080p.mp4"}], "T", "x", say=quiet)
    assert len(social.history(tmp_path / "my-video")) == 4  # Instagram still went out
    with pytest.raises(social.SocialError, match="Build the video first"):
        social.post(tmp_path / "my-video", [{"platform": "linkedin", "file": "../project.yaml"}], "T", "x", say=quiet)
    assert site.post("/api/projects/my-video/post", json={"posts": [], "title": "T"}).status_code == 400
    site.post("/api/social/youtube/disconnect")
    assert site.get("/api/social").get_json()["platforms"][0]["connected"] is False


NEW_SCENE = """import React from "react"

import { Backdrop, Camera, Figure, Label, Rule, Shot, shots, Title, tween, when, type SceneProps } from "../../src/kit"

export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const [a, b, end] = shots(seconds, 2)
  const said = when(voice, "safe", 0.4)
  return (
    <>
      <Backdrop c={c} src="backdrop-s01-1.png" t={t} seconds={seconds} W={W} H={H} />
      <Shot t={t} from={a} to={b} W={W} H={H}>
        <Title c={c} t={t} tall={tall} at={said} eyebrow="Checked">Set in the film's <b>look</b></Title>
      </Shot>
      <Shot t={t} from={b} to={end} W={W} H={H}>
        <Camera t={t} seconds={seconds} W={W} H={H} from={b}>
          <Figure c={c} size={200} style={{ position: "absolute", left: 110, top: 400 }}>12</Figure>
          <Label c={c} style={{ position: "absolute", left: 110, top: 640 }}>approvals</Label>
          <Rule c={c} left={110} top={700} width={600} p={tween(t, [b, b + 0.6], [0, 1])} />
        </Camera>
      </Shot>
    </>
  )
}
"""


def test_a_film_has_a_look_a_design_review_and_pictures_behind_its_scenes(project, monkeypatch):
    import io
    from PIL import Image
    from pipeline import film, graphics, web
    from pipeline.settings import ROOT as root

    # a logo saved on white loses its white; on a dark video its black parts turn white and its colours stay
    logo = Image.new("RGB", (60, 20), "white")
    logo.paste((0, 0, 0), (5, 5, 25, 15))
    logo.paste((200, 117, 51), (35, 5, 55, 15))
    on_dark, on_light = graphics.clean_logo(logo.copy(), True), graphics.clean_logo(logo.copy(), False)
    assert on_dark.getpixel((1, 1))[3] == 0 and on_dark.getpixel((15, 10)) == (255, 255, 255, 255)
    assert on_light.getpixel((15, 10)) == (0, 0, 0, 255) and on_dark.getpixel((45, 10))[:3] == (200, 117, 51)
    made = Image.new("RGBA", (10, 10), (0, 0, 0, 0))
    assert graphics.clean_logo(made, True).tobytes() == made.tobytes()  # a logo that already has a see-through background is left alone
    assert graphics.is_dark("#0B1F3A") and not graphics.is_dark("#f5f3ee")

    edit(project, lambda d: [s["visual"].update(design={"template": "title", "headline": "Plain layout"}) for s in d["scenes"]])
    data = yaml.safe_load((project / "project.yaml").read_text(encoding="utf-8"))
    assert film.look_of(project, data) == "minimal"  # a video without a choice gets the default look
    edit(project, lambda d: d.update(look="editorial"))

    # a picture behind a scene: kept in the video's files and named in the scene
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    site = web.app.test_client()
    picture = io.BytesIO()
    Image.new("RGB", (320, 180), (20, 40, 80)).save(picture, "PNG")
    sent = site.post("/api/projects/fixture-5s/backdrop", data={"scene": "s01", "file": (io.BytesIO(picture.getvalue()), "factory.png")},
                     content_type="multipart/form-data").get_json()
    assert sent == {"ok": True, "file": "assets/backdrop-s01-1.png"} and load(project)["scenes"][0]["visual"]["backdrop"] == sent["file"]
    assert site.post("/api/projects/fixture-5s/backdrop", data={"scene": "s01", "file": (io.BytesIO(b"x"), "notes.txt")},
                     content_type="multipart/form-data").status_code == 400
    assert [look[0] for look in site.get("/api/state").get_json()["options"]["looks"]] == ["minimal", "editorial", "data", "cinematic"]

    if not (root / "designed" / "node_modules").is_dir():
        pytest.skip("the drawing tools are not installed on this computer")
    asked, reviews = [], []

    def designer(prompt, cwd, say, model, minutes):
        asked.append(prompt)
        brief = (cwd / "BRIEF.md").read_text(encoding="utf-8")
        assert "**Editorial.**" in brief and "Backdrop picture: `backdrop-s01-1.png`" in brief
        (cwd / "s01.tsx").write_text(NEW_SCENE, encoding="utf-8")
        return "A title, then a figure."

    def director(prompt, cwd, say, model, minutes):
        reviews.append(prompt)
        assert len(list((cwd / "_check").glob("s01-*.png"))) == 6  # wide and tall; early, middle and end
        return "PASS" if len(reviews) > 1 else "1. Wide, middle: the figure is small. Make it fill a third of the frame."

    film.animate(project, "s01", say=quiet, agent=designer, reviewer=director)
    assert len(asked) == 2 and "design director reviewed" in asked[1] and "fill a third of the frame" in asked[1]
    assert load(project)["scenes"][0]["visual"]["design"]["code"] == "film/s01.tsx"
    about = json.loads((film.workspace("fixture-5s") / "film.json").read_text(encoding="utf-8"))
    assert about["look"] == "editorial" and about["voice"] == {}  # the test tone says no words to time
    film.animate(project, "s01", say=quiet, agent=designer, reviewer=director)  # written again from nothing; this time it passes
    assert len(asked) == 3 and len(reviews) == 2
    film.animate(project, "s01", note="Make the figure copper", say=quiet, agent=designer, reviewer=None)
    assert len(reviews) == 2  # a change the owner asked for is not second-guessed

    # the build draws the scene in its look, and changing the look makes a new clip
    said = []
    run(project, say=said.append)
    assert not any("WARN" in line for line in said)
    edit(project, lambda d: d.update(look="data"))
    said.clear()
    run(project, say=said.append)
    assert not any("WARN" in line for line in said) and sum(line.startswith("design    MISS s01") for line in said) >= 1
    shutil.rmtree(film.workspace("fixture-5s"), ignore_errors=True)


def test_the_description_is_written_from_the_source_material(monkeypatch):
    from pipeline import web
    asked = []

    def claude(prompt):
        asked.append(prompt)
        return "```\n**Subject:** FinShield is a cash-control app for small businesses.\n\nAudience: owners of small firms who watch several bank accounts.\n```"
    monkeypatch.setattr(writer, "_ask_claude", claude)
    monkeypatch.setattr(writer.describe, "__defaults__", ("", claude))
    site = web.app.test_client()
    sent = site.post("/api/describe", json={"sources": [{"name": "FinShield site", "text": "FinShield watches every account. " * 5}],
                                            "typed": "Mention the free trial."}).get_json()
    assert sent["ok"] and sent["brief"].startswith("Subject: FinShield is a cash-control app") and "```" not in sent["brief"]
    assert "FinShield watches every account." in asked[0] and "Mention the free trial." in asked[0] and "Never invent" in asked[0]
    assert site.post("/api/describe", json={"sources": []}).status_code == 400
    # asking for a change: Claude gets the description as it stands and the change, and still the rules
    changed = site.post("/api/describe", json={"sources": [{"name": "FinShield site", "text": "FinShield watches every account. " * 5}],
                                               "typed": sent["brief"], "change": "Make it for shop owners."}).get_json()
    assert changed["ok"] and "Make it for shop owners." in asked[-1] and "DESCRIPTION SO FAR\nSubject: FinShield is a cash-control app" in asked[-1]
    assert "asked for a change" in asked[-1] and "Never invent" in asked[-1] and "asked for a change" not in asked[0]


def test_social_keys_pasted_on_the_settings_page_go_into_the_keys_file(tmp_path, monkeypatch):
    from pipeline import web
    keys = tmp_path / "keys.env"
    keys.write_text("# my keys\nFAL_KEY=keep-me\nYOUTUBE_CLIENT_ID=old\n", encoding="utf-8")
    monkeypatch.setenv("VIDPIPE_KEYS", str(keys))
    site = web.app.test_client()
    sent = site.post("/api/social/youtube/keys", json={"values": {"YOUTUBE_CLIENT_ID": " new-id ", "YOUTUBE_CLIENT_SECRET": "s3cret", "FAL_KEY": "stolen"}})
    assert sent.status_code == 200 and "s3cret" not in sent.get_data(as_text=True)  # saved, never sent back
    assert keys.read_text(encoding="utf-8") == "# my keys\nFAL_KEY=keep-me\nYOUTUBE_CLIENT_ID=new-id\nYOUTUBE_CLIENT_SECRET=s3cret\n"
    assert sent.get_json()["platforms"][0]["missing"] == []
    assert site.post("/api/social/youtube/keys", json={"values": {"YOUTUBE_CLIENT_ID": "two\nlines"}}).status_code == 400
    assert site.post("/api/social/instagram/keys", json={"values": {"YOUTUBE_CLIENT_ID": "x"}}).status_code == 400  # not that platform's key


def test_sharing_puts_a_login_in_front_and_limits_what_testers_can_do(project, monkeypatch, tmp_path):
    from pipeline import sharing, web
    monkeypatch.setenv("VIDPIPE_LOCAL", str(tmp_path / "studio.json"))
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    monkeypatch.setattr(sharing, "start_tunnel", lambda port=8765: sharing.TUNNEL.update(link="https://calm-river.trycloudflare.com"))
    monkeypatch.setattr(sharing, "FAILED", {})
    owner = web.app.test_client()

    # off: the studio is the owner's alone, with no login, exactly as before
    assert owner.get("/api/state").get_json()["role"] == "owner" and owner.get("/login").status_code == 302
    assert owner.post("/api/sharing", json={"on": True, "password": "short"}).status_code == 400
    started = owner.post("/api/sharing", json={"on": True, "password": "my own password"}).get_json()
    tester_password = started["tester_password"]
    assert started["on"] and started["link"].endswith("trycloudflare.com") and len(tester_password.split("-")) == 4
    kept = (tmp_path / "studio.json").read_text(encoding="utf-8")
    assert tester_password not in kept and "my own password" not in kept  # only salted hashes are kept
    assert owner.get("/api/state").get_json()["role"] == "owner"  # the owner stays signed in

    # on: nothing is served without a password
    stranger = web.app.test_client()
    assert stranger.get("/api/state").status_code == 401 and stranger.get("/api/projects/fixture-5s").status_code == 401
    assert b"Enter the password" in stranger.get("/").data and stranger.get("/assets/index.js").status_code == 302
    assert stranger.post("/login", data={"password": "guess"}).status_code == 401

    # a tester: a limited studio
    tester = web.app.test_client()
    assert tester.post("/login", data={"password": tester_password}).status_code == 302
    seen = tester.get("/api/state").get_json()
    assert seen["role"] == "tester" and seen["projects"] == [] and seen["repo"] == "" and seen["deleted"] == []
    for closed in ("/api/projects/fixture-5s", "/api/social", "/api/sharing", "/api/backups", "/api/library", "/api/system",
                   "/download/fixture-5s/project.zip", "/thumb/fixture-5s.jpg"):
        assert tester.get(closed).status_code == 403, closed
    for closed in ("/api/projects/fixture-5s/delete", "/api/projects/fixture-5s/build", "/api/social/youtube/keys", "/api/brands", "/api/sharing"):
        assert tester.post(closed, json={}).status_code == 403, closed
    data = yaml.safe_load((project / "project.yaml").read_text(encoding="utf-8"))
    assert tester.post("/api/projects", json={"name": "fixture-5s", "project": data}).status_code == 403  # the owner's video
    made = tester.post("/api/projects", json={"name": None, "project": {**data, "product": "testers"}}).get_json()
    assert made["ok"] and [p["name"] for p in tester.get("/api/state").get_json()["projects"]] == [made["name"]]
    assert tester.get(f"/api/projects/{made['name']}").status_code == 200
    # a tester cannot save a video that could spend the owner's money: a paid voice, or a spending limit
    for paid in ({"voice": {"provider": "sarvam", "model": "bulbul:v3"}}, {"budget": {"usd": 0, "inr": 20}}):
        assert tester.post("/api/projects", json={"name": made["name"], "project": {**data, "product": "testers", **paid}}).status_code == 403
    assert tester.post("/api/projects", json={"name": made["name"], "project": {**data, "product": "testers"}}).status_code == 200
    for closed in ("publish", "post", "footage", "review", "clips"):
        assert tester.post(f"/api/projects/{made['name']}/{closed}", json={}).status_code == 403, closed
    assert tester.post("/api/source", json={"link": "http://127.0.0.1:8765/api/state"}).status_code == 400  # not the studio's own pages
    assert tester.post("/api/source", json={"link": "http://192.168.1.1/"}).status_code == 400

    # the daily allowance is shared by all testers and refused when used up
    monkeypatch.setattr(sharing, "limits", lambda: {"claude": 2, "animate": 1})
    monkeypatch.setattr(writer.describe, "__defaults__", ("", lambda prompt: "Subject: " + "a video about the thing. " * 8))
    for expected in (200, 200, 403):
        assert tester.post("/api/describe", json={"sources": [{"name": "n", "text": "The thing is good. " * 5}]}).status_code == expected
    assert sharing.spend("animate") is None and "allowance" in sharing.spend("animate")
    assert tester.post(f"/api/projects/{made['name']}/animate", json={"scene": "s01"}).status_code == 403
    assert owner.post("/api/describe", json={"sources": [{"name": "n", "text": "The thing is good. " * 5}]}).status_code == 200  # the owner has no limit

    # the owner signs in from another browser and sees everything; five wrong passwords lock an address out
    second = web.app.test_client()
    assert second.post("/login", data={"password": "my own password"}).status_code == 302
    assert {"fixture-5s", made["name"]} <= {p["name"] for p in second.get("/api/state").get_json()["projects"]}
    for _ in range(4):
        stranger.post("/login", data={"password": "guess"})
    assert stranger.post("/login", data={"password": tester_password}).status_code == 429

    # a new tester password ends nothing already signed in but is needed for new sign-ins; stopping removes the login
    fresh = owner.post("/api/sharing/password", json={}).get_json()["tester_password"]
    monkeypatch.setattr(sharing, "FAILED", {})
    assert web.app.test_client().post("/login", data={"password": tester_password}).status_code == 401
    assert web.app.test_client().post("/login", data={"password": fresh}).status_code == 302
    assert owner.post("/api/sharing", json={"on": False}).get_json()["on"] is False
    assert web.app.test_client().get("/api/state").get_json()["role"] == "owner"


def test_a_film_gets_one_written_direction_and_its_scenes_know_the_beat(project):
    from pipeline import film, sound

    data = load(project)
    brand = {"background": "#F5F3EE", "accent": "#DB5919", "text": "#111418"}
    asked = []

    def director(prompt):
        asked.append(prompt)
        return "Here is the direction.\n\n## Concept\n" + "One line is drawn and becomes every chart after it. " * 8 + "\n\n## The motif\nA line.\n"

    # a reply that is not a direction is not kept, and the scenes still animate
    assert film.direction(project, data, brand, ask=lambda prompt: "Sorry, I cannot.", say=quiet) == ""
    assert not (project / "film" / "DIRECTION.md").exists()

    text = film.direction(project, data, brand, ask=director, say=quiet)
    assert text.startswith("## Concept") and "Here is the direction" not in text
    assert data["title"] in asked[0] and data["scenes"][0]["narration"] in asked[0] and "#DB5919" in asked[0]
    # written once, then kept: the owner's edit stands and Claude is not asked again
    (project / "film" / "DIRECTION.md").write_text(text + "\n## Banned\nNo glows.\n", encoding="utf-8")
    assert film.direction(project, data, brand, ask=director, say=quiet).endswith("No glows.\n") and len(asked) == 1
    # the animator reads it at the top of its brief
    brief = film.brief({**data, "_direction": text, "_beats": {data["scenes"][0]["id"]: [0.0, 0.536]}}, brand,
                       {s["id"]: 5 for s in data["scenes"]}, [])
    assert "# The film's direction" in brief and "### Concept" in brief and "\n## Concept" not in brief
    assert "The music's beats fall at (seconds): 0.00 0.54" in brief

    # beats: only for the studio's own music, counted from the start of the video, given from the start of each scene
    assert sound.bpm_of("assets/music-studio-upbeat.wav") == 112 and sound.bpm_of("assets/my-song.mp3") is None
    first, second = [s["id"] for s in data["scenes"]][:2] if len(data["scenes"]) > 1 else (data["scenes"][0]["id"], "s99")
    assert film.beat_times(project, {**data, "music": {"file": "assets/music-studio-upbeat.wav"}}) == {}  # not built yet
    (project / "build").mkdir(exist_ok=True)
    (project / "build" / "timeline.json").write_text(json.dumps({"scenes": [
        {"scene": first, "start": 0, "duration": 2}, {"scene": second, "start": 2, "duration": 2}]}), encoding="utf-8")
    beats = film.beat_times(project, {**data, "music": {"file": "assets/music-studio-upbeat.wav"}})
    assert beats[first] == [0.0, 0.536, 1.071, 1.607] and beats[second] == [0.143, 0.679, 1.214, 1.75]
    assert film.beat_times(project, {**data, "music": {"file": "assets/my-song.mp3"}}) == {}


def test_smaller_versions_are_made_from_the_full_size_file(project):
    edit(project, lambda d: d.update(formats=["9x16"], whatsapp_formats=["9x16"], versions={"9x16": ["720p", "480p"]}))
    made = run(project, say=quiet)
    by = {d["variant"]: d for d in made["deliverables"]}
    assert list(by) == ["", "720p", "480p", "whatsapp"] and all(d["qc"]["passed"] for d in made["deliverables"])
    renders = project / "renders"
    assert (renders / "fixture_test5_v001_9x16_en-IN_720p.mp4").is_file()  # beside ..._720p_whatsapp.mp4, a different file
    assert (renders / "fixture_test5_v001_9x16_en-IN_480p.mp4").is_file()
    assert by["480p"]["bytes"] < by[""]["bytes"]
    again = run(project, say=quiet)
    assert all(d["cached"] for d in again["deliverables"])


def test_the_full_size_file_can_be_left_out_when_another_size_is_made(project):
    edit(project, lambda d: d.update(formats=["9x16"], whatsapp_formats=["9x16"]))
    run(project, say=quiet)
    full = project / "renders" / "fixture_test5_v001_9x16_en-IN_1080p.mp4"
    assert full.is_file()
    edit(project, lambda d: d.update(no_full=["9x16"]))
    made = run(project, say=quiet)
    assert [d["variant"] for d in made["deliverables"]] == ["whatsapp"] and made["deliverables"][0]["qc"]["passed"]
    assert not full.exists() and (project / "renders" / "fixture_test5_v001_9x16_en-IN_720p_whatsapp.mp4").is_file()
    # with no other size ticked, the full-size file cannot be left out
    edit(project, lambda d: d.update(whatsapp_formats=[]))
    with pytest.raises(ProjectError, match="no_full: 9x16 has no other size"):
        load(project)


def test_versions_must_belong_to_a_listed_format(project):
    edit(project, lambda d: d.update(formats=["16x9"], whatsapp_formats=[], versions={"9x16": ["720p"]}))
    with pytest.raises(ProjectError, match="versions: 9x16"):
        load(project)
    edit(project, lambda d: d.update(versions={"16x9": ["4k"]}))
    with pytest.raises(ProjectError):
        load(project)


def test_a_scene_whose_small_clip_is_missing_never_shows_a_broken_picture(project, monkeypatch):
    """A studio set up from the repository has the scenes' code but not their small clips. The page is told
    "drawing" straight away (the request never waits for the drawing), then "ready", or the reason."""
    import time
    from pipeline import ff, film, web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    monkeypatch.setattr(web, "_preview_state", {})
    site = web.app.test_client()
    edit(project, lambda d: [s["visual"].update(design={"template": "title", "headline": "Plain layout"}) for s in d["scenes"]])
    (project / "film").mkdir(exist_ok=True)
    (project / "film" / "s01.tsx").write_text("// scene", encoding="utf-8")
    (project / "film" / "s02.tsx").write_text("// scene", encoding="utf-8")
    preview = project / "film" / "preview"

    def draw(folder, scene, brand, language, seconds, say=print, shapes=("wide", "tall")):
        time.sleep(1)  # drawing takes far longer than a page's request should
        if scene == "s02":
            raise writer.WriterError("Chrome is not installed.")
        preview.mkdir(exist_ok=True)
        ff.ffmpeg(["-f", "lavfi", "-i", "testsrc=size=320x180:rate=10:duration=1", "-pix_fmt", "yuv420p", preview / f"{scene}-wide.mp4"])

    monkeypatch.setattr(film, "preview", draw)

    def ask():
        return site.get(f"/api/projects/{project.name}/previews").get_json()["scenes"]

    began = time.time()
    assert ask() == {"s01": {"wide": {"clip": "drawing", "still": False}}, "s02": {"wide": {"clip": "drawing", "still": False}}}
    assert site.get(f"/poster/{project.name}/s01-wide.jpg").status_code == 404
    assert time.time() - began < 0.9, "the page waited for the drawing"
    for _ in range(100):
        if "drawing" not in (ask()["s01"]["wide"]["clip"], ask()["s02"]["wide"]["clip"]):
            break
        time.sleep(0.2)
    assert ask() == {"s01": {"wide": {"clip": "ready", "still": True}}, "s02": {"wide": {"clip": "Chrome is not installed.", "still": False}}}
    assert site.get(f"/poster/{project.name}/s01-wide.jpg").status_code == 200
    assert site.get(f"/film/{project.name}/s01-wide.mp4").status_code == 200

    # the still that came with the video (kept in git) shows while its clip is still to be drawn
    (preview / "s01-wide.mp4").unlink()
    assert ask()["s01"]["wide"] == {"clip": "drawing", "still": True}
    assert site.get(f"/poster/{project.name}/s01-wide.jpg").status_code == 200


def test_the_studio_chooses_the_techniques_for_each_scene(project, monkeypatch):
    """The studio knows several ways to draw (designed/skills/). The film's director picks one or two for each
    scene; a scene the direction does not cover gets them from its own words; the animator is told which to read."""
    import re
    from pipeline import film, skills, web
    from pipeline.settings import ROOT as root

    known = {skill["id"]: skill for skill in skills.catalogue()}
    assert {"space", "morph", "charts", "type", "organic", "sketch", "maps", "product", "counts", "photo",
            "layers", "flow", "time", "light", "code", "chat", "names", "gallery"} <= set(known)
    code = (root / "designed" / "src" / "techniques.tsx").read_text(encoding="utf-8")
    kit = (root / "designed" / "KIT.md").read_text(encoding="utf-8")
    for skill in known.values():  # every page says when to use it, and the scene it points to is there
        assert skill["when"] and skill["words"] and skill["kinds"]
        assert not skill["example"] or (skills.FOLDER / skill["example"]).is_file()
        assert f"`{skill['id']}.md`" in kit
    for tool in ("Space", "Solid", "Globe", "orbit", "shape", "shapeTo", "along", "drawn", "plot", "slices", "tiles", "fitType",
                 "Letters", "textWidth", "wave", "wander", "sketch", "Sketch"):  # what the rulebook promises is in the kit
        assert re.search(rf"export (?:const|function) {tool}\b", code), tool

    def scene(words, **more):
        return {"id": "s01", "narration": words, "visual": {"design": {}}, **more}

    # from the words alone
    assert skills.guess(scene("Sales grew 40% in 2024 and 65% in 2025.")) == ["charts"]
    assert skills.guess(scene("We ship to forty countries worldwide.")) [0] == "space"
    assert skills.guess(scene("Open the app and press the button.")) == ["product"]
    assert skills.guess(scene("See what is inside: the parts it is made of."))[0] == "layers"
    assert skills.guess(scene("The process has three steps: first we weigh, then we pack."))[0] == "flow"
    assert skills.guess(scene("Saturday evening is the busiest, Monday the quietest."))[0] == "time"
    assert skills.guess(scene("Handmade with a craft kept for a hundred years."), "advert") == ["light"]
    assert skills.guess(scene("Developers integrate the API with a few lines of code."))[0] == "code"
    assert skills.guess(scene("The customer sends a message and gets a reply on WhatsApp."))[0] == "chat"
    assert skills.guess(scene("Choose from our range: a collection of twelve designs."), "advert") == ["gallery"]
    assert skills.guess(scene("In the words of the founder, quote, it changed everything."), "advert") == ["names", "photo"]
    assert skills.guess(scene("Register free today."), "advert") == ["type"]
    assert skills.guess(scene("Sales grew 40% then 65%."), "advert") == ["type"]  # an advert never charts
    assert skills.guess(scene("Nothing in particular.")) == [] and skills.guess(scene("Nothing in particular."), "advert") == ["type"]
    assert skills.guess(scene("Hello.", visual={"design": {}, "backdrop": "assets/a.jpg"}))[0] == "photo"

    # the director's choice wins, unknown names are dropped, at most two, and uncovered scenes fall back to their words
    direction = ("## Concept\nKind: explainer\nA dot.\n\n## Techniques\n- s01: charts, morph, space\n- `s02`: fireworks, organic\n\n"
                 "## Type\n- s03: sketch\n")
    film_data = {"scenes": [scene("a"), {**scene("b"), "id": "s02"}, {**scene("Open the app."), "id": "s03"}]}
    assert skills.chosen(direction, film_data) == {"s01": ["charts", "morph"], "s02": ["organic"], "s03": ["product"]}
    # variety: a scene does not lead with the technique the scene before it led with; light never leads
    again = "\n".join(["## Concept", "Kind: explainer", "", "## Techniques", "- s01: charts, morph", "- s02: charts, morph", "- s03: light, type", ""])
    assert skills.chosen(again, film_data) == {"s01": ["charts", "morph"], "s02": ["morph", "charts"], "s03": ["type", "light"]}
    assert skills.kind_of(direction) == "explainer" and skills.kind_of("## Concept\nKind: Advert\n") == "advert"
    assert skills.names(["charts", "nothing", "space"]) == ["Charts from figures", "Space (real 3D)"]

    # the director is shown the list; the animator's brief names the pages; the workspace holds them
    edit(project, lambda d: [s["visual"].update(design={"template": "title", "headline": "Plain layout"}) for s in d["scenes"]])
    data = yaml.safe_load((project / "project.yaml").read_text(encoding="utf-8"))
    brand = {"background": "#f5f3ee", "accent": "#e4572e", "text": "#1b2a41"}
    seen = []

    def director(prompt):
        seen.append(prompt)
        return direction + "\n" + "More lines so that the page is long enough to be kept. " * 8

    written = film.direction(project, data, brand, ask=director, say=quiet)
    assert "## Techniques" in seen[0] and "- `charts` (explainer):" in seen[0] and "- `type` (advert, explainer):" in seen[0]
    assert "- s01: charts, morph" in written and (project / "film" / "DIRECTION.md").is_file()
    first = data["scenes"][0]["id"]
    page = film.brief({**data, "_techniques": skills.chosen(written, data)}, brand, {}, [])
    assert "Techniques chosen for this scene" in page and "`skills/charts.md`, `skills/morph.md`" in page
    assert "Techniques chosen" not in film.brief(data, brand, {}, [])
    skills.give(project / "work")
    assert (project / "work" / "skills" / "space.md").is_file()
    assert '"../../src/kit"' in (project / "work" / "skills" / "space.tsx").read_text(encoding="utf-8")

    # the website shows the choice by name
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    shown = web.app.test_client().get(f"/api/projects/{project.name}/previews").get_json()["techniques"]
    assert shown[first] == ["Charts from figures", "Shape morph"]


def test_the_whole_video_is_made_in_one_go(project, monkeypatch):
    """"Make the whole video": every scene without an animation is animated, then the video is built, as one job."""
    import time
    from pipeline import web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    monkeypatch.setattr(web.library, "remember_job", lambda record: None)
    from pipeline.settings import load_settings
    real = load_settings()
    monkeypatch.setattr(web, "load_settings", lambda: {**real, "film": {**real["film"], "review": False}})
    edit(project, lambda d: [s["visual"].update(design={"template": "title", "headline": "Plain layout"}) for s in d["scenes"]])
    # A style was chosen and its mockup approved: only then may the video be made
    edit(project, lambda d: d.update(look="minimal", mockup={"chosen": True, "version": 1}))
    edit(project, lambda d: d["mockup"].update(approved=web.mockup.fingerprint(d)))
    done = []
    monkeypatch.setattr(web.film, "animate_all", lambda folder, todo, say: done.append(("animate", list(todo))))
    monkeypatch.setattr(web.film, "animate", lambda folder, scene, note, say: done.append(("animate", [scene])))
    monkeypatch.setattr(web, "run", lambda folder, say=print, **more: done.append(("build", Path(folder).name)))
    site = web.app.test_client()

    def go(body):
        assert site.post(f"/api/projects/{project.name}/animate", json=body).get_json() == {"ok": True}
        for _ in range(200):
            if not web.JOB["running"]:
                return
            time.sleep(0.05)
        pytest.fail("the job never ended")

    scenes = [s["id"] for s in load(project)["scenes"]]
    go({"scene": "all", "note": "", "then": "build"})
    assert web.JOB["status"] == "done" and done[-1] == ("build", project.name)
    assert [scene for kind, ids in done[:-1] for scene in ids] == scenes
    done.clear()
    go({"scene": scenes[0], "note": ""})  # one scene by itself is not followed by a build
    assert done == [("animate", [scenes[0]])]


def test_quick_video_is_made_straight_through_and_says_when_it_is_up_to_date(project, monkeypatch):
    """Quick video (New video's tick box): the script is approved, a style chosen, the mockup made and approved, every
    scene animated and the video built, in that order, as one job. The project then reports itself up to date."""
    import os
    import time
    from pipeline import web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    monkeypatch.setattr(web.library, "remember_job", lambda record: None)
    from pipeline.settings import load_settings
    real = load_settings()
    monkeypatch.setattr(web, "load_settings", lambda: {**real, "film": {**real["film"], "review": False}})
    edit(project, lambda d: [s["visual"].update(design={"template": "title", "headline": "Plain layout"}) for s in d["scenes"]])
    done = []
    monkeypatch.setattr(web.mockup, "choose", lambda folder, look: done.append(("style", look)))
    monkeypatch.setattr(web.mockup, "make", lambda folder, say=print: done.append(("mockup", None)))
    monkeypatch.setattr(web.mockup, "approve", lambda folder, version: done.append(("approve", version)))
    monkeypatch.setattr(web.film, "animate_all", lambda folder, todo, say: done.append(("animate", list(todo))))
    monkeypatch.setattr(web, "run", lambda folder, say=print, **more: done.append(("build", Path(folder).name)))
    site = web.app.test_client()
    assert site.post(f"/api/projects/{project.name}/quick", json={}).get_json() == {"ok": True}
    for _ in range(200):
        if not web.JOB["running"]:
            break
        time.sleep(0.05)
    assert web.JOB["status"] == "done", web.JOB
    assert [kind for kind, _ in done] == ["style", "mockup", "approve", "animate", "build"]
    assert done[3][1] == [s["id"] for s in load(project)["scenes"]]
    assert all(s["approved"] for s in load(project)["scenes"])
    # built after the last save: up to date; saved again after the build: not up to date
    (project / "manifest.json").write_text("{}", encoding="utf-8")
    later = (project / "project.yaml").stat().st_mtime + 10
    os.utime(project / "manifest.json", (later, later))
    assert site.get(f"/api/projects/{project.name}").get_json()["up_to_date"] is True
    os.utime(project / "project.yaml", (later + 10, later + 10))
    assert site.get(f"/api/projects/{project.name}").get_json()["up_to_date"] is False


def _designed(project: Path) -> None:
    """The fixture as a video of designed scenes, the kind the style catalogue and mockup are for."""
    def change(d):
        d["scenes"][0]["visual"]["design"] = {"template": "title", "headline": "File your GST in minutes"}
        d["scenes"][1]["visual"]["design"] = {"template": "bullets", "heading": "Book a demo", "items": ["Free", "Fast"]}
        d["scenes"][1]["plan"] = {"title": "Call to action", "animation": "The two points arrive one by one"}
    edit(project, change)


@pytest.fixture
def drawn(monkeypatch, tmp_path):
    """Storyboard frames and PDFs without node or Chrome: frames are blank pictures, a PDF keeps the page it was given."""
    from PIL import Image
    from pipeline import mockup
    seen = {"boards": [], "pages": []}

    def draw(work, shape, count, say):
        files = sorted(work.glob("s*.tsx"))
        seen["boards"].append([json.loads(f.read_text(encoding="utf-8").split("board(", 1)[1].rsplit(")", 1)[0]) for f in files])
        (work / "_stills").mkdir(exist_ok=True)
        pictures = []
        for i in range(1, count + 1):
            Image.new("RGB", (160, 90) if shape == "wide" else (90, 160), "white").save(work / "_stills" / f"s{i:02d}.png")
            pictures.append(work / "_stills" / f"s{i:02d}.png")
        return pictures

    def pdf(page, out, pictures):
        seen["pages"].append(page)
        out.write_bytes(b"%PDF-1.4 " + page.encode("utf-8"))

    monkeypatch.setattr(mockup, "_draw", draw)
    monkeypatch.setattr(mockup, "_pdf", pdf)
    monkeypatch.setattr(mockup, "DESIGNED", tmp_path / "designed")  # board films are written here, not in designed/films
    return seen


def test_style_and_mockup_come_before_production(project, monkeypatch, drawn):
    from pipeline import mockup, web
    monkeypatch.setattr(web, "PROJECTS", project.parent)
    site = web.app.test_client()
    _designed(project)
    saved = lambda: yaml.safe_load((project / "project.yaml").read_text(encoding="utf-8"))

    # Nothing is produced before a style is chosen
    refused = site.post("/api/projects/fixture-5s/animate", json={"scene": "all"})
    assert refused.status_code == 409 and "Choose a style" in refused.get_json()["problems"][0]
    assert site.post("/api/projects/fixture-5s/build", json={}).status_code == 409
    assert web._summary(project)["next"] == {"text": "Choose a style from the catalogue", "step": "style"}

    # The catalogue: both sample scenes in each of the four looks, then a PDF naming every style
    mockup.catalogue(project, quiet)
    boards = drawn["boards"][-1]
    assert [b["look"] for b in boards] == ["minimal", "minimal", "editorial", "editorial", "data", "data", "cinematic", "cinematic"]
    assert boards[1]["template"] == "bullets" and boards[1]["items"] == ["Free", "Fast"]
    # Plain names only on the style cards and in the catalogue, never the studio's look ids
    assert all(name in drawn["pages"][-1] for name in ("Clean and simple", "Magazine article", "Charts and numbers", "Movie opening"))
    assert "Title-sequence film" not in drawn["pages"][-1] and "Clean product film" not in drawn["pages"][-1]
    state = site.get("/api/projects/fixture-5s/mockup").get_json()
    assert state["styles"] is True
    # each style keeps two sample pictures beside the PDF, and the Style step can fetch them
    assert [look["pictures"] for look in state["looks"]] == [[f"look-{look}-0.jpg", f"look-{look}-1.jpg"] for look in
                                                              ("minimal", "editorial", "data", "cinematic")]
    assert site.get("/download/fixture-5s/look-data-1.jpg").status_code == 200
    assert site.get("/download/fixture-5s/styles.pdf").status_code == 200

    assert site.post("/api/projects/fixture-5s/style", json={"look": "baroque"}).status_code == 400
    chosen = site.post("/api/projects/fixture-5s/style", json={"look": "editorial"}).get_json()
    assert chosen["mockup"]["look"] == "editorial" and saved()["look"] == "editorial"
    assert "Approve the mockup" in mockup.blocked(project, saved())

    # The mockup: every scene in the chosen look, with its words
    mockup.make(project, quiet)
    assert [b["look"] for b in drawn["boards"][-1]] == ["editorial", "editorial"]
    page = drawn["pages"][-1]
    assert "Mockup, version 1" in page and "Book a free demo today." in page and "The two points arrive one by one" in page
    state = site.get("/api/projects/fixture-5s/mockup").get_json()
    assert state["file"] == "mockup-v1.pdf" and not state["approved"]
    assert web._summary(project)["next"]["step"] == "mockup"

    assert site.post("/api/projects/fixture-5s/mockup/approve", json={"version": 2}).status_code == 400
    assert site.post("/api/projects/fixture-5s/mockup/approve", json={"version": 1}).get_json()["mockup"]["approved"] is True
    assert mockup.blocked(project, saved()) == ""

    # A page that loaded the video before the approval cannot undo it by saving
    stale = saved()
    stale.pop("mockup")
    stale["title"] = "A new title"
    assert site.post("/api/projects", json={"name": "fixture-5s", "project": stale}).get_json()["ok"]
    assert saved()["title"] == "A new title" and mockup.state(project, saved())["approved"]

    # Changing the words afterwards needs a fresh mockup
    edit(project, lambda d: d["scenes"][0].update(narration="File GST in two minutes."))
    assert mockup.state(project, saved())["stale"] and "changed after the mockup" in mockup.blocked(project, saved())

    # Comments: the writer changes the script, the next version is drawn and the comments are kept
    def ask(prompt):
        assert "Make the call to action warmer" in prompt and '"id": "s02"' in prompt
        return json.dumps({"scenes": [{"id": "s01", "narration": "File GST in two minutes."},
                                      {"id": "s02", "narration": "Book your free demo now.",
                                       "design": {"template": "title", "headline": "Your free demo"}}],
                           "summary": "Warmer closing line."})
    mockup.revise(project, "Make the call to action warmer", quiet, ask=ask)
    after = saved()
    assert after["scenes"][1]["narration"] == "Book your free demo now."
    assert after["scenes"][1]["visual"]["design"] == {"template": "title", "headline": "Your free demo"}
    assert after["mockup"]["version"] == 2 and "approved" not in after["mockup"]
    assert after["mockup"]["rounds"][0]["notes"] == "Make the call to action warmer" and after["mockup"]["rounds"][0]["version"] == 1
    assert "Earlier versions" in drawn["pages"][-1]
    assert site.get("/download/fixture-5s/mockup-v2.pdf").status_code == 200
    assert site.get("/download/fixture-5s/mockup-v9.pdf").status_code == 404
    assert load(project)["mockup"]["version"] == 2  # the schema accepts the record


def test_videos_already_animated_skip_the_mockup(project):
    from pipeline import mockup
    _designed(project)
    data = yaml.safe_load((project / "project.yaml").read_text(encoding="utf-8"))
    assert mockup.needed(data)
    data["scenes"][0]["visual"]["design"]["code"] = "film/s01.tsx"
    assert not mockup.needed(data) and mockup.blocked(project, data) == ""
    del data["scenes"][0]["visual"]["design"]
    del data["scenes"][1]["visual"]["design"]
    assert not mockup.needed(data)  # footage and pictures, not designed scenes


def test_revision_keeps_scene_ids_and_drops_stale_voice():
    data = {"language": "en-IN", "scenes": [
        {"id": "s01", "narration": "One.", "voice_take": 2, "visual": {"prompt": "x", "design": {"template": "title", "headline": "One", "code": "film/s01.tsx"}}},
        {"id": "s02", "narration": "Two.", "visual": {"prompt": "y", "design": {"template": "title", "headline": "Two"}}},
        {"id": "s03", "narration": "Three.", "visual": {"prompt": "z", "design": {"template": "title", "headline": "Three"}}}]}
    changed = writer.revise(data, "drop the second scene, add one at the end", ask=lambda prompt: json.dumps({
        "scenes": [{"id": "s01", "narration": "One, changed.", "design": {"template": "title", "headline": "Changed"}},
                   {"id": "s03", "narration": "Three.", "design": {"template": "stat", "value": "3"}},  # not a whole design
                   {"id": "s99", "narration": "Four, new.", "title": "The end"}],
        "look": "data", "colours": {"background": "#ffffff", "accent": "#0f766e", "text": "#111111"}}))
    result = writer.apply_revision(data, changed)
    assert [s["id"] for s in result["scenes"]] == ["s01", "s03", "s04"]
    first, third, new = result["scenes"]
    assert first["narration"] == "One, changed." and "voice_take" not in first
    assert first["visual"]["design"] == {"template": "title", "headline": "Changed", "code": "film/s01.tsx"}
    assert third["visual"]["design"] == {"template": "title", "headline": "Three"}  # kept: the new one was incomplete
    assert new["visual"]["design"]["template"] == "title" and new["plan"]["title"] == "The end"
    assert result["look"] == "data" and result["brand"]["accent"] == "#0f766e"
