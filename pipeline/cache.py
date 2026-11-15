"""Content-addressed cache: an output is stored once under a hash of its exact inputs.

Nothing here is ever overwritten or deleted. A deliberate re-roll changes the request
(its `take` number), which changes the key.
"""
import hashlib
import json
import os
from datetime import datetime, timezone
from pathlib import Path


def request_key(kind: str, request: dict) -> str:
    canonical = json.dumps({"kind": kind, "request": request}, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def file_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


class Cache:
    def __init__(self, root: Path):
        self.root = Path(root)

    def path(self, kind: str, key: str, ext: str) -> Path:
        return self.root / kind / key[:2] / f"{key}.{ext}"

    def fetch(self, kind: str, request: dict, ext: str, produce, cost: dict | None = None):
        """Return (path, sidecar, was_cached). `produce(tmp_path)` runs only on a miss."""
        key = request_key(kind, request)
        out = self.path(kind, key, ext)
        sidecar_path = out.with_suffix(".json")
        if out.is_file() and sidecar_path.is_file():
            return out, json.loads(sidecar_path.read_text(encoding="utf-8")), True

        out.parent.mkdir(parents=True, exist_ok=True)
        tmp = out.with_name(f"{key}.tmp.{ext}")
        try:
            produce(tmp)
            os.replace(tmp, out)
        finally:
            tmp.unlink(missing_ok=True)
        sidecar = {
            "key": key, "kind": kind, "request": request,
            "cost": cost or {"usd": 0, "inr": 0},
            "sha256": file_sha256(out), "bytes": out.stat().st_size,
            "created": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        }
        sidecar_path.write_text(json.dumps(sidecar, indent=2, ensure_ascii=False), encoding="utf-8")
        return out, sidecar, False
