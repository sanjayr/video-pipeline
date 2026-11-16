"""Pre-commit check using only the standard library: no keys, no key files, no big media."""
import re
import subprocess
import sys

MAX_BYTES = 5 * 1024 * 1024
BLOCKED_NAMES = re.compile(r"(^|/)(\.env(\..*)?|.*\.env|.*\.pem|.*\.key)$", re.I)
SECRETS = [
    ("Google API key", re.compile(r"AIza[0-9A-Za-z_\-]{35}")),
    ("OpenAI/Anthropic-style key", re.compile(r"(?<![A-Za-z0-9_\-])sk-[A-Za-z0-9_\-]{20,}")),
    ("GitHub token", re.compile(r"gh[pousr]_[A-Za-z0-9]{36,}")),
    ("fal key", re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{32}")),
    ("assigned secret", re.compile(
        r"(api[_-]?key|api[_-]?subscription[_-]?key|secret|token|password)\w*[\"']?\s*[:=]\s*[\"'][A-Za-z0-9_\-/+=.]{20,}[\"']",
        re.I)),
]


def git(*args: str) -> bytes:
    return subprocess.run(["git", *args], capture_output=True, check=True).stdout


problems = []
for name in git("diff", "--cached", "--name-only", "--diff-filter=ACM", "-z").decode("utf-8").split("\0"):
    if not name:
        continue
    if BLOCKED_NAMES.search(name):
        problems.append(f"{name}: key/secret files must not be committed")
        continue
    blob = git("show", f":{name}")
    if len(blob) > MAX_BYTES:
        problems.append(f"{name}: {len(blob) // 1024 // 1024} MB - media belongs in the cache or a GitHub Release")
        continue
    text = blob.decode("utf-8", errors="ignore")
    for label, pattern in SECRETS:
        if pattern.search(text):
            problems.append(f"{name}: looks like it contains a secret ({label})")

if problems:
    print("Commit blocked:\n  " + "\n  ".join(problems), file=sys.stderr)
    sys.exit(1)
