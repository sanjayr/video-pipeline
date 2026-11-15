# Video pipeline

One `project.yaml` per video goes in; every format comes out. The Python CLI owns stage
order, caching, budgets and checks. Claude writes scripts, shot lists and prompts, and
reviews output - it does not call paid APIs itself.

## Commands

- `vp ui` (or double-click `Start Knobly Studio.cmd`) - the website at http://127.0.0.1:8765; it calls the same pipeline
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
- The website is `pipeline/web.py` plus the built page in `pipeline/static/` (`index.html` and `assets/`). Its source is the React + Vite + Tailwind + shadcn/ui project in `ui/`; after changing it run `npm run build` in `ui/` (writes straight into `pipeline/static/`, which is committed so the site never needs npm to start). Never hand-edit `pipeline/static/`. Restart `vp ui` after changing `web.py`.
- The website's look follows the owner's brief `UID_Style.docx` (picture: `UID_Style.png`), built in its five phases; all five phases are built: 1 (design system, menu, light/dark, Home, project tabs), 2 (Storyboard, Scene Studio), 3 (Voice Studio), 4 (Video Editor, Export Studio), 5 (Media Library, Automations, Backups & GitHub). The app is called Knobly Studio (renamed from AI Video Studio on 2026-11-15). When a feature is added or changed, update the User Guide page (`ui/src/pages/Guide.tsx`) in the same change. Colours are tokens in `ui/src/index.css` for light and dark: use them (`bg-card`, `text-primary-soft`, `bg-media` behind video), never hex codes or `text-white` on the page. Workspaces not built yet are listed in `ui/src/pages/Planned.tsx` and must stay labelled "Planned"; no mock data shown as real. A project's tab is in the address: `#p/<name>/<tab>`.
- A scene's `id` is for life: clips and voice lines are cached under it. The website never renumbers scenes when they are moved, added or removed (`nextId` in `ui/src/lib/project.ts`); renumbering would make, and charge for, new clips.
- Storyboard `direction` on a scene is added to the picture prompt (`picture_prompt` in `pipeline/project.py`); `notes` and `approved` never reach a provider. Each project's `clips.jsonl` (tracked in git) records every clip it has used, so Scene Studio can list and re-select earlier takes; `vp`'s website action `clips` runs the pipeline up to `picture` only.
- Voice Studio mirrors Scene Studio for sound: each project's `voices.jsonl` (tracked in git) records every voice line it has used, `voice_take` on a scene picks one, and the website action `voice` runs the pipeline up to `voice` only. `brands/pronunciation.yaml` is the dictionary shared by every video (a video's own entry for a word wins); it is merged in `pipeline/project.py:load`. Sarvam's speaker names and the ranges of its speed and expressiveness controls are in `config/settings.yaml` (taken from docs.sarvam.ai, Nov 2026; bulbul v3 and v4-flash accept `speaker`, `pace` and `temperature` only).
- Picture provider `flow` is Google Flow, driven in the owner's own Chrome by the `flow-auto` tool (free; no API, so the flow.google.com tab must be open, signed in and visible). It works in two steps: `make_images` in `pipeline/run.py` (website action `images`) makes a still per scene into the cache and `images.jsonl`; the owner approves one, which is copied to `assets/still-<key>.jpg` and saved as `visual.still`; the build then turns that image into the clip (`FlowPicture.generate`). A full build stops if a scene has no approved image. The live Flow calls have not been exercised yet; the tests replace `FlowPicture._create` with a stand-in.
- Flow characters: `characters` in `project.yaml` (name, description) are made once in Flow by `make_characters` (website action `characters`, history in `characters.jsonl`); a scene's `cast` adds `--character NAME` to its image and clip requests. Flow keeps characters inside whichever Flow project is open, which the studio cannot see or choose.
- Google NotebookLM has no interface for programs, so its scenes come in by paste: `writer.import_scenes` reads the layout the website's NotebookLM request asks for (`read_scenes`, no model involved) and falls back to Claude Code for any other text. The request text lives in `ui/src/components/ImportScenes.tsx`; if its layout changes, change `read_scenes` with it.
- `pipeline/library.py` only reads: the Media Library's list of every asset, usage totals from the cache's own records, repository and backup status, and the website's job history (`cache/jobs.jsonl`). Backup folders chosen on the website and "back up after every build" are kept in `config/studio.json` (this computer only, git-ignored) and added to the folders in `settings.yaml` by `load_settings`. The website's "Save video projects to GitHub" commits and pushes `projects/`, `brands/` and `CATALOGUE.md` only, never the studio's own code.
- The Video Editor lays the timeline out with the same sums as the build (`ui/src/lib/timeline.ts` mirrors the "timing" stage of `pipeline/run.py`); change both together. It edits only what the pipeline supports: scene order, `min_duration`, music level, end card and opening lengths, burned captions.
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

## Thumbnails

- Every full build draws five sample thumbnails (five layouts in `pipeline/graphics.py`, JPEG, 1280x720 when the video has 16:9) into `renders/` as `..._thumb1.jpg` to `..._thumb5.jpg`. Words come from `thumbnail.texts` in `project.yaml`, then from the title, end card and narration (`thumbnail_texts` in `pipeline/project.py`). The website's "Write them for me" asks Claude Code (`writer.thumbnails`).
- `thumbnail.choice` picks one; `thumbnail.in_video` shows it before the first scene for `thumbnail.seconds`, redrawn full size for each format. Voice, captions and scene starts all shift by that time (`head` in `pipeline/run.py`); clips and voice lines stay cached.
- A release carries the chosen thumbnail (all five when none is chosen). If a layout changes, bump `THUMBNAIL_RECIPE`.
- Product and cut are typed freely on the website and turned into file-name words by `fileWord` in `ui/src/lib/project.ts`; `project.yaml` still requires lowercase letters and digits.
