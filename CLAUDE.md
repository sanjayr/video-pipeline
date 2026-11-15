# Video pipeline

One `project.yaml` per video goes in; every format comes out. The Python CLI owns stage
order, caching, budgets and checks. Claude writes scripts, shot lists and prompts, and
reviews output - it does not call paid APIs itself.

## Commands

- `vp validate projects\<name>` - check a project file, generate nothing
- `vp run projects\<name>` - run all stages; unchanged work comes from the cache
- `vp run projects\<name> --until timing` - stop early (stages: validate, voice, timing, estimate, picture, assemble, qc)
- `vp run projects\<name> --approve` - allow paid picture generation, still capped by `budget`
- `.venv\Scripts\python.exe -m pytest -q` - tests (about 30 s, no paid calls)

`vp.cmd` uses the project's own environment in `.venv`. From Git Bash: `./.venv/Scripts/python.exe -m pipeline ...`.

## Rules

- Never read, print or copy API keys. Only `pipeline/settings.py:load_keys` reads the key file (`D:\_cache\ai-keys.env`), and only providers call it.
- Never spend money outside the pipeline. Paid calls go through a provider so they are cached, costed and gated.
- Never delete or overwrite anything in `cache/`. To re-roll a line or clip, raise `voice_take` / `picture_take` on that scene.
- Never hand-edit `build/timeline.json`, `manifest.json` or file names in `renders/`; they are generated.
- Volatile numbers (canvas sizes, encode settings, tolerances) belong in `config/settings.yaml`, not in code.
- A new provider is one class in `pipeline/providers/` plus a registry line; model IDs stay in `project.yaml`.
- If `_assemble` changes, bump `ASSEMBLE_RECIPE` in `pipeline/run.py` so old renders are not reused.
- This machine has 8 GB RAM: run one heavy job (ffmpeg, Remotion) at a time.

## Layout

- `projects/<name>/project.yaml` - the only file a person edits for a video
- `projects/<name>/renders/` - final files (git-ignored; they go to GitHub Releases later)
- `cache/` - every generated voice line, clip and render, stored by a hash of its inputs (git-ignored)
- `schemas/project.schema.json` - what a valid project file looks like
