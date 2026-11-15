import shutil
from pathlib import Path

import pytest
import yaml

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
    assert first["run"]["cache_misses"] == 6 and first["run"]["cache_hits"] == 0
    assert all(d["qc"]["passed"] for d in first["deliverables"])
    assert (project / "renders" / "fixture_test5_v001_16x9_en-IN_1080p.mp4").is_file()
    assert (project / "renders" / "fixture_test5_v001_9x16_en-IN_1080p.mp4").is_file()

    second = run(project, say=quiet)
    assert second["run"]["cache_misses"] == 0 and second["run"]["cache_hits"] == 6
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
