"""Release a finished video version: one GitHub Release holding every format, with checksums.

A version is released once. To change anything, raise `version` in project.yaml.
"""
import json
import shutil
import subprocess
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from .cache import file_sha256
from .project import language_label, load
from .run import Stop, run
from .settings import ROOT, cache_dir


def _cmd(args: list, check: bool = True) -> subprocess.CompletedProcess:
    result = subprocess.run([str(a) for a in args], cwd=ROOT, capture_output=True, text=True,
                            encoding="utf-8", errors="replace")
    if check and result.returncode != 0:
        raise Stop(f"{args[0]} {args[1]} failed: {result.stderr.strip()[-500:]}", 5)
    return result


def tag_for(project: dict) -> str:
    return f"{project['product']}-{project['cut']}-v{project['version']:03d}-{language_label(project)}"


def record_path(project: dict) -> Path:
    return project["_dir"] / "releases" / f"v{project['version']:03d}.json"


def checksums(assets: list) -> str:
    """SHA256SUMS.txt in the format `sha256sum -c` understands."""
    return "".join(f"{a['sha256']}  {a['name']}\n" for a in assets)


def _remote_assets(tag: str) -> dict | None:
    """Assets of an existing release as {name: (bytes, sha256 or None)}, or None if there is no release."""
    result = _cmd(["gh", "release", "view", tag, "--json", "assets,url"], check=False)
    if result.returncode != 0:
        return None
    data = json.loads(result.stdout)
    assets = {a["name"]: (a["size"], (a.get("digest") or "").removeprefix("sha256:") or None)
              for a in data["assets"]}
    return {"url": data["url"], "assets": assets}


def _mismatches(local: list, remote: dict) -> list:
    problems = []
    for asset in local:
        size, digest = remote["assets"].get(asset["name"], (None, None))
        if size is None:
            problems.append(f"{asset['name']}: missing on GitHub")
        elif size != asset["bytes"] or (digest and digest != asset["sha256"]):
            problems.append(f"{asset['name']}: differs from the local file")
    return problems


def release(project_dir: Path, say=print) -> dict:
    # The pipeline itself decides whether the files are current. With everything cached
    # this costs nothing; if anything paid is missing it stops before spending.
    manifest = run(project_dir, until="qc", approve=False, say=lambda *_: None)
    project = load(project_dir)
    pdir, tag = project["_dir"], tag_for(project)

    files = [pdir / d["file"] for d in manifest["deliverables"]]
    files += [pdir / f for f in manifest["captions"]["files"] if f.startswith("renders/")]
    # The chosen thumbnail is published with the video; all five samples when none has been chosen.
    choice = project.get("thumbnail", {}).get("choice")
    files += [pdir / t["file"] for t in manifest.get("thumbnails", []) if choice in (None, t["number"])]
    # Videos the owner finished in DaVinci Resolve and brought back are published beside the studio's own.
    from . import resolve  # here, not at the top: resolve imports run, as this module does
    finished = resolve.edited(pdir)
    files += [resolve.edited_dir(pdir) / e["name"] for e in finished]
    assets = [{"name": f.name, "bytes": f.stat().st_size, "sha256": file_sha256(f)} for f in files]
    for asset, entry in zip(assets, manifest["deliverables"]):
        asset.update(format=entry["format"], variant=entry["variant"])
    for asset, entry in zip(assets[len(assets) - len(finished):], finished):
        asset.update(format=entry["format"] or "", variant="edited")
    sums = pdir / "renders" / "SHA256SUMS.txt"
    sums.write_text(checksums(assets), encoding="utf-8", newline="\n")
    uploads = [*files, sums]

    project_file = pdir / "project.yaml"
    if _cmd(["git", "status", "--porcelain", "--", project_file]).stdout.strip():
        raise Stop("project.yaml has uncommitted changes. Commit and push it, then release.", 5)
    commit = _cmd(["git", "rev-parse", "HEAD"]).stdout.strip()
    if not _cmd(["git", "branch", "-r", "--contains", commit]).stdout.strip():
        raise Stop("The current commit is not on GitHub yet. Push it, then release.", 5)

    remote = _remote_assets(tag)
    if remote and record_path(project).is_file():
        raise Stop(f"{tag} is already released. To publish a change, raise `version` in project.yaml.", 5)
    if remote:
        # A previous attempt created the release but did not finish; adopt it only if it is identical.
        problems = _mismatches(assets, remote)
        if problems:
            raise Stop(f"{tag} already exists on GitHub with different files:\n  " + "\n  ".join(problems), 5)
        say(f"release   found {tag} already uploaded and identical")
    else:
        notes = pdir / "renders" / "RELEASE_NOTES.md"
        notes.write_text(
            f"{project['title']} - version {project['version']}, {project['language']}, "
            f"{manifest['run']['started'][:10]}\n\n| File | Size |\n|---|---|\n"
            + "".join(f"| `{a['name']}` | {a['bytes'] / 1048576:.2f} MB |\n" for a in assets)
            + "\nVerify downloads with `sha256sum -c SHA256SUMS.txt`.\n", encoding="utf-8", newline="\n")
        try:
            _cmd(["gh", "release", "create", tag, *uploads, "--target", commit,
                  "--title", f"{project['title']} v{project['version']:03d} ({project['language']})",
                  "--notes-file", notes])
        finally:
            notes.unlink(missing_ok=True)
        remote = _remote_assets(tag)
        problems = _mismatches(assets, remote) if remote else ["release not found after upload"]
        if problems:
            raise Stop("Upload could not be verified:\n  " + "\n  ".join(problems), 5)
        say(f"release   uploaded {len(uploads)} files to {tag}")

    record = {
        "tag": tag, "url": remote["url"], "title": project["title"],
        "product": project["product"], "cut": project["cut"], "version": project["version"],
        "language": project["language"],
        "released": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "commit": commit, "project_sha256": file_sha256(project_file),
        "duration": json.loads((pdir / "build" / "timeline.json").read_text(encoding="utf-8"))["duration"],
        "voice": {k: project["voice"][k] for k in ("provider", "model")},
        "picture": {k: project["picture"][k] for k in ("provider", "model")},
        "assets": assets,
    }
    record_path(project).parent.mkdir(exist_ok=True)
    record_path(project).write_text(json.dumps(record, indent=2, ensure_ascii=False), encoding="utf-8")
    write_catalogue()
    say(f"release   verified on GitHub: {remote['url']}")
    say("          Commit and push the new release record and CATALOGUE.md.")
    return record


def verify_release(project_dir: Path, say=print) -> list:
    """Restore test: download the release from GitHub and compare every byte's checksum."""
    project = load(project_dir)
    if not record_path(project).is_file():
        raise Stop(f"No release record for version {project['version']}. Run `release` first.", 5)
    record = json.loads(record_path(project).read_text(encoding="utf-8"))
    cache_dir().mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix="restore-", dir=cache_dir()))
    try:
        _cmd(["gh", "release", "download", record["tag"], "--dir", folder])
        problems = []
        for asset in record["assets"]:
            path = folder / asset["name"]
            if not path.is_file():
                problems.append(f"{asset['name']}: not in the release")
            elif file_sha256(path) != asset["sha256"]:
                problems.append(f"{asset['name']}: checksum differs")
    finally:
        shutil.rmtree(folder, ignore_errors=True)
    if problems:
        raise Stop(f"Restore test FAILED for {record['tag']}:\n  " + "\n  ".join(problems), 5)
    say(f"restore   ok   {len(record['assets'])} files downloaded from {record['tag']} match their checksums")
    return record["assets"]


def catalogue(records: list) -> str:
    """The index of every released video, generated from the release records."""
    lines = ["# Catalogue", "", "Every released video. Generated from `projects/*/releases/*.json`; do not edit.", "",
             "| Product | Cut | Version | Language | Released | Length | Formats | Download |",
             "|---|---|---|---|---|---|---|---|"]
    for r in sorted(records, key=lambda r: (r["product"], r["cut"], r["language"], -r["version"])):
        formats = ", ".join(f"{a['format']} {a['variant']}".strip() for a in r["assets"] if "format" in a)
        lines.append(f"| {r['product']} | {r['cut']} | v{r['version']:03d} | {r['language']} | {r['released'][:10]} "
                     f"| {r['duration']:.0f}s | {formats} | [{r['tag']}]({r['url']}) |")
    return "\n".join(lines) + "\n"


def write_catalogue() -> int:
    records = [json.loads(p.read_text(encoding="utf-8")) for p in sorted(ROOT.glob("projects/*/releases/*.json"))]
    (ROOT / "CATALOGUE.md").write_text(catalogue(records), encoding="utf-8", newline="\n")
    return len(records)
