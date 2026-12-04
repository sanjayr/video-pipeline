# Setting Knobly Studio up on another machine

Written for the Knobly tech team on 17 Nov 2026. Read this before trying to host the studio.
`CLAUDE.md` is the full reference for how the studio works; this file is only about moving it.

## What the studio is today

A single-owner tool that runs on one Windows PC. `python -m pipeline ui` starts a small Flask site
on `127.0.0.1:8765`; the same Python code builds the videos on that machine with FFmpeg, headless
Chrome and Remotion. It was **not built as a multi-user web service**:

- It listens on `127.0.0.1` only, by design. The only way in from outside is the optional "tester
  sharing" mode: a login gate plus a Cloudflare quick tunnel (`pipeline/sharing.py`).
- There is one job at a time, one set of projects on disk, no user accounts and no database. Videos are
  folders under `projects/`; generated media lives in `cache/`.
- Scripts, suggestions and scene animation are written by **Claude Code**, run as a command-line
  program signed in to one person's account (`claude` on the PATH). There is no API key in the studio
  for this. A server needs its own signed-in Claude Code, or this part must be reworked to call the API.
- A tester's words reach Claude Code as prompt text, and the scene animator can read files. Only
  people the owner trusts should be given access (see "Sharing with testers" in `CLAUDE.md`).

Putting it on a server as it is gives you the same single-owner tool on a different machine. Making it
a product for many customers (accounts, queues, isolation, billing) is new work that has not been started.

## What is in this repository, and what is not

In: the pipeline (`pipeline/`), the website source (`ui/`) and its built copy (`pipeline/static/`),
the scene renderer (`designed/`), settings, tests, the video projects (`projects/`) and brand kits.

Not in, and needed:

| Thing | Where it is on the owner's PC | Notes |
| --- | --- | --- |
| API keys | `D:\_cache\ai-keys.env` | `FAL_KEY`, `SARVAM_API_KEY`, optional social keys. Never commit. The Sarvam key on file was rejected by Sarvam on 17 Nov 2026 and must be replaced. |
| Built-in voice (Kokoro) | `D:\_cache\kokoro\` | Its own Python environment with `kokoro-onnx` and `soundfile`, plus `kokoro-v1.0.onnx` and `voices-v1.0.bin`. |
| Speech listener | a Python with `faster-whisper`, models in `D:\_cache\hf` | Used to time captions to the voice. Without it captions fall back to an estimate. |
| `cache/` | project folder, git-ignored | Every generated voice line, clip and render. Without it everything is made again (paid voices are paid for again). Copy it across if the existing videos matter. |
| `projects/*/renders/` | git-ignored | Finished videos. They are rebuilt from the cache. |
| `config/studio.json` | git-ignored | Sharing passwords (hashed), backup folders. Machine-specific; set up afresh. |
| `node_modules` | `ui/` and `designed/` | `npm ci` in each. |

## Programs to install

- Python 3.14 (the version in use), then `pip install -r requirements.txt` into `.venv`.
- Node.js 24 with npm; `npm ci` in `designed/` (Remotion 4, needed to draw scenes) and in `ui/` (only
  to change the website; the built site is already committed).
- FFmpeg and ffprobe on the PATH.
- Google Chrome (captions, logos, thumbnails and end cards are drawn by headless Chrome).
- Claude Code, signed in, with `claude` on the PATH.
- Optional: `gh` (publishing releases), `cloudflared` (tester sharing), the Flow MCP tool
  (Google Flow: clone github.com/GTAI-1/flow-mcp, `npm install`, `npm run build`, `npm run login`, and
  point `providers.flow.server` in `config/settings.yaml` at its `dist/index.js`).

## Paths to change

`config/settings.yaml` holds paths from the owner's PC. Change these on a new machine:

- `keys_file` (line 4)
- `providers.kokoro.python`, `.model`, `.voices`
- `align.python` and `align.hf_home`, `sound.python`
- `providers.flow.falkit_dir` (only if Google Flow or fal are used)

The launchers (`Start Knobly Studio.cmd`, `vp.cmd`) are Windows batch files. The code has only been
run on Windows 10; nothing is known to be Windows-only in the Python, but Linux is untested.

## Check it works

```
.venv\Scripts\python.exe -m pytest -q        about 20 minutes, no paid calls
.venv\Scripts\python.exe -m pipeline ui      then open http://127.0.0.1:8765
```

Build one of the sample videos (`projects/sample*`) end to end before trusting the set-up.

## Animation techniques (added 4 Dec 2026)

The studio chooses how each scene is drawn from pages in `designed/skills/` (see `CLAUDE.md`). Everything it
needs is in the repository except the libraries, which `npm ci` in `designed/` installs from the lock file
(three.js, d3, flubber, roughjs and Remotion's own packages). Run `npm ci` there again after pulling this change.

The 3D technique (`space` and `layers`: the globe, solid objects, a thing taken apart) draws with WebGL inside headless Chrome. It has only been
run on the owner's Windows PC, which has a graphics chip. On a server without one, check it before trusting it:

```
mkdir designed/films/demo-skills            (any name; the folder is not in git)
copy each designed/skills/*.tsx there as s01.tsx, s02.tsx and so on (fourteen of them), changing "../src/kit" to "../../src/kit",
with an index.tsx and film.json like any folder in designed/films on the owner's PC
cd designed/films/demo-skills && node ../../check.mjs . s01 s02 s03 s04 s05 s06 s07 s08 s09 s10 s11 s12 s13 s14
```

Every line should start `drawn`. If the space scene cannot be drawn, a film's 3D scene falls back to its plain
layout with a WARN line in the build; the other techniques do not need a graphics chip.

The two films the studio made end to end with these techniques are `projects/sampletechniques-main-en-in` and
`projects/samplebooksinorder-main-en-in`: build both on the new machine and compare them with the owner's copies.

## Known state on 17 Nov 2026

- Sarvam (Indian voices), ElevenLabs, fal video, Google Flow and posting to social networks have never
  completed a live call from the studio. Their code is tested against stand-ins only.
- The full test suite was last run before the "How it works" guides and the per-format sizes were added;
  only the tests for the new sizes were run after.
- The machine it was developed on has 8 GB of memory, so heavy jobs run one at a time. A server with
  more memory could do better, but nothing in the code yet takes advantage of that.

## The landing page

The marketing page is a separate repository: https://github.com/sanjayr/knobly-studio-site. It is plain
static files and has its own README with what is needed before it can be published.
