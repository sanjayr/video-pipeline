# Video pipeline

One `project.yaml` per video goes in; every format comes out. The Python CLI owns stage
order, caching, budgets and checks. Claude writes scripts, shot lists and prompts, and
reviews output - it does not call paid APIs itself.

## Commands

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
- A new provider is one class in `pipeline/providers/` plus a registry line; model IDs stay in `project.yaml`.
- If an ffmpeg job in `pipeline/media.py` changes, bump its `*_RECIPE` number in `pipeline/run.py` so old cached results are not reused.
- This machine has 8 GB RAM: run one heavy job (ffmpeg, Remotion) at a time.

## Layout

- `projects/<name>/project.yaml` - the only file a person edits for a video
- `projects/<name>/build/` - generated timeline and master captions (tracked in git)
- `projects/<name>/renders/` - final videos and caption files (git-ignored; they go to GitHub Releases later)
- `cache/` - every generated voice line, clip and render, stored by a hash of its inputs (git-ignored)
- `schemas/project.schema.json` - what a valid project file looks like
