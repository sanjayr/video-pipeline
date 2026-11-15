"""Copy the cache (every generated voice line, clip and render) and a bundle of the git
repository to each backup destination, verifying checksums.

The cache is content-addressed and never changes, so a backup only ever adds files.
Nothing is deleted at the destination.
"""
import json
import os
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path

from .cache import file_sha256
from .settings import ROOT, cache_dir


def _expected_sha256(source: Path) -> str:
    """The checksum recorded when the file was generated, else the source file's own."""
    sidecar = source.with_suffix(".json")
    if source.suffix != ".json" and sidecar.is_file():
        return json.loads(sidecar.read_text(encoding="utf-8"))["sha256"]
    return file_sha256(source)


def backup_to(destination: Path, verify_all: bool = False, say=print) -> dict:
    """Returns {"copied", "present", "problems"}; problems is a list of messages."""
    source_root = cache_dir()
    target_root = destination / "cache"
    result = {"copied": 0, "present": 0, "problems": []}
    sources = [p for p in sorted(source_root.rglob("*")) if p.is_file() and ".tmp." not in p.name]
    for source in sources:
        target = target_root / source.relative_to(source_root)
        if target.is_file() and target.stat().st_size == source.stat().st_size:
            result["present"] += 1
            if verify_all and file_sha256(target) != _expected_sha256(source):
                result["problems"].append(f"corrupt at destination: {target}")
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        partial = target.with_name(target.name + ".partial")
        shutil.copyfile(source, partial)
        if file_sha256(partial) != _expected_sha256(source):
            partial.unlink()
            result["problems"].append(f"copy did not verify: {source}")
            continue
        os.replace(partial, target)
        result["copied"] += 1

    bundle = destination / "repo" / f"{ROOT.name}.bundle"
    bundle.parent.mkdir(parents=True, exist_ok=True)
    for args in (["bundle", "create", str(bundle), "--all"], ["bundle", "verify", str(bundle)]):
        done = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)
        if done.returncode != 0:
            result["problems"].append(f"git {args[0]} {args[1]} failed: {done.stderr.strip()[-300:]}")
            break

    with open(destination / "BACKUP_LOG.txt", "a", encoding="utf-8") as log:
        log.write(f"{datetime.now(timezone.utc).isoformat(timespec='seconds')}  copied {result['copied']}  "
                  f"already present {result['present']}  problems {len(result['problems'])}"
                  f"{'  (full verify)' if verify_all else ''}\n")
    say(f"backup    {'ok  ' if not result['problems'] else 'FAIL'} {destination}: {result['copied']} copied, "
        f"{result['present']} already there, repository bundle {'written' if not result['problems'] else 'see problems'}")
    for problem in result["problems"]:
        say(f"            {problem}")
    return result


def backup(destinations: list, verify_all: bool = False, say=print) -> bool:
    """Back up to every configured destination. Returns True only if all succeeded."""
    ok = True
    for destination in map(Path, destinations):
        if not Path(destination.anchor).exists():
            say(f"backup    SKIP {destination}: drive is not connected")
            ok = False
            continue
        destination.mkdir(parents=True, exist_ok=True)
        ok = not backup_to(destination, verify_all, say)["problems"] and ok
    return ok
