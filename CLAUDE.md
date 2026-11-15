# Video pipeline

One `project.yaml` per video goes in; every format comes out. The Python CLI owns stage
order, caching, budgets and checks. Claude writes scripts, shot lists and prompts, and
reviews output - it does not call paid APIs itself.

## Commands

- `vp ui` (or double-click `Start AI Video Studio.cmd`) - the website at http://127.0.0.1:8765; it calls the same pipeline
- `vp validate projects\<name>` - check a project file, generate nothing
- `vp run projects\<name>` - run all stages; unchanged work comes from the cache
- `vp run projects\<name> --until timing` - stop early (stages: validate, voice, timing, captions, mix, estimate, picture, assemble, qc)
- `vp run projects\<name> --approve` - allow paid picture generation, still capped by `budget`
- `vp release projects\<name>` - publish this version as a GitHub Release (all formats, captions, checksums), then commit the new `releases/vNNN.json` and `CATALOGUE.md`
- `vp verify-release projects\<name>` - restore test: download the release and compare checksums
- `vp backup` / `vp backup --verify-all` - copy the cache and a repository bundle to the destinations in `config/settings.yaml`
- `.venv\Scripts\python.exe -m pytest -q` - tests (about a minute, no paid calls)

`vp.cmd` uses the project's own environment in `.venv`. From Git Bash: `./.venv/Scripts/python.exe -m pipeline ...`.

## Rules

- Never read, print or copy API keys. Only `pipeline/settings.py:load_keys` reads the key file (`D:\_cache\ai-keys.env`), and only providers call it.
- Never spend money outside the pipeline. Paid calls go through a provider so they are cached, costed and gated.
- Never delete or overwrite anything in `cache/`. To re-roll a line or clip, raise `voice_take` / `picture_take` on that scene.
- A released version is final. To change a released video, raise `version` in `project.yaml`; never delete or replace a release.
- Never hand-edit `build/timeline.json`, `manifest.json`, `CATALOGUE.md`, release records or file names in `renders/`; they are generated.
- Volatile numbers (canvas sizes, encode settings, tolerances) belong in `config/settings.yaml`, not in code.
- Providers: `dryrun` (free test tone and cards), `sarvam` (voice, needs SARVAM_API_KEY; not yet tested against the live API), `fal` (video, needs FAL_KEY and credit; arguments validated, no paid clip generated yet). Their prices are in `config/settings.yaml`.
- The website is `pipeline/web.py` plus one page, `pipeline/static/index.html` (no build step). Restart `vp ui` after changing `web.py`.
- A new provider is one class in `pipeline/providers/` plus a registry line; model IDs stay in `project.yaml`.
- If an ffmpeg job in `pipeline/media.py` changes, bump its `*_RECIPE` number in `pipeline/run.py` so old cached results are not reused.
- This machine has 8 GB RAM: run one heavy job (ffmpeg, Remotion) at a time.

## Layout

- `projects/<name>/project.yaml` - the only file a person edits for a video
- `projects/<name>/build/` - generated timeline and master captions (tracked in git)
- `projects/<name>/renders/` - final videos and caption files (git-ignored; they go to GitHub Releases later)
- `cache/` - every generated voice line, clip and render, stored by a hash of its inputs (git-ignored)
- `schemas/project.schema.json` - what a valid project file looks like

## On-video graphics

- Optional per project: `burned_captions` (formats), `logo` (image in the project's `assets/`), `end_card` (headline, subline, cta, seconds) and `brand` colours. A project without them builds exactly as before.
- Text is drawn by headless Chrome (`pipeline/graphics.py`), not Pillow or FFmpeg, because this machine's Pillow cannot shape Indian scripts. Sizes and positions are in `config/settings.yaml` under `graphics`.
- If a graphics drawing function changes, bump `GRAPHICS_RECIPE` in `pipeline/run.py`.
