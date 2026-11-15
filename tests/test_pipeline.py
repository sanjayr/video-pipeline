import json
import shutil
from pathlib import Path

import pytest
import yaml

from pipeline import backup, captions, designed, media, release, writer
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
        assert image.getpixel((20, 20))[:3] < (40, 40, 60)       # end card background, not a clip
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
    edit(project, lambda d: d.update(formats=["16x9"], whatsapp_formats=[], burned_captions=["16x9"],
                                     caption_style="highlight"))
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

    assert flow.files_in('notice\n{"id": "x", "status": "done", "files": ["C:/a/1.jpg", {"path": "C:/a/2.png"}]}')[0] == [
        Path("C:/a/1.jpg"), Path("C:/a/2.png")]
    assert flow.files_in('{"status": "failed", "files": [], "error": "policy-block: no"}') == ([], "policy-block: no")
    assert flow.files_in("C:\\Users\\x\\Downloads\\flow-auto\\1.jpg\n")[0] == [Path("C:\\Users\\x\\Downloads\\flow-auto\\1.jpg")]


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
    assert clip["in_use"] and clip["prompt"] == "Office desk, laptop showing a tax dashboard" and clip["name"] == "Scene 1 · take 1"
    assert site.get(clip["url"]).status_code == 200 and site.get(by_type["voice"][0]["url"]).status_code == 200

    facts = site.get("/api/system").get_json()
    assert facts["usage"]["voice"]["count"] == 2 and facts["usage"]["clip"]["count"] == 2 and facts["usage"]["render"]["count"] == 1
    assert facts["tools"]["ffmpeg"] and facts["flow"] is None and facts["runs"][0]["project"] == "fixture-5s"

    with zipfile.ZipFile(BytesIO(site.get("/download/fixture-5s/project.zip").data)) as archive:
        assert "fixture-5s/project.yaml" in archive.namelist() and "fixture-5s/manifest.json" in archive.namelist()

    # backups: choose a folder, back up, see it in the folder's own log
    assert site.get("/api/backups").get_json()["destinations"] == []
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
