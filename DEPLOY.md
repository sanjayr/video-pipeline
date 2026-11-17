# Knobly Studio: how to put it on the Matsyaai server

A short step-by-step guide for the tech team. There are two separate things to set up.

| Part | Repository | What it is |
| --- | --- | --- |
| Landing page | https://github.com/sanjayr/knobly-studio-site | Plain static files, hosts anywhere |
| Studio app | https://github.com/sanjayr/video-pipeline | Python app that makes the videos |

Both are public, so no GitHub access is needed.

## Part A: Landing page

1. Download it: `git clone https://github.com/sanjayr/knobly-studio-site`
2. Open `config.json` and set:
   - `siteUrl`: the final web address of the page.
   - `demoEndpoint`: a URL that accepts the demo-request form as a JSON POST (or `demoEmail` as a stopgap).
3. Replace the placeholder logo (the README's "Before publishing" section lists the files).
4. Run `python build.py`. It prints `NOT READY TO PUBLISH` until step 2 is done.
5. Upload the `site/` folder as it is to the web server (nginx or any static host).
6. Serve `llms.txt` as `text/plain` and `index.md` as `text/markdown`, both UTF-8.
7. After it is live, submit `sitemap.xml` in Google Search Console.

The landing page README has the full detail.

## Part B: Studio app

Read `SERVER-SETUP.md` in the studio repository first. The key point is that the studio is a
single-owner tool, not a multi-user web service. It has only ever run on Windows 10; Linux is untested.

1. Install on the server:
   - Python 3.14
   - Node.js 24
   - FFmpeg (with ffprobe) on the PATH
   - Google Chrome
   - Claude Code, signed in to an account, with `claude` on the PATH (it writes the scripts and
     animates the scenes)
2. Download it: `git clone https://github.com/sanjayr/video-pipeline`
3. Inside the folder, set up Python:
   ```
   python -m venv .venv
   .venv\Scripts\pip install -r requirements.txt
   ```
4. Set up the scene renderer:
   ```
   cd designed
   npm ci
   ```
5. Create a keys file on the server holding `FAL_KEY` and `SARVAM_API_KEY` (get the values from the
   owner; never commit this file).
6. Edit `config/settings.yaml` and change the paths that point to the owner's PC:
   - `keys_file`
   - `providers.kokoro.python`, `.model`, `.voices` (the built-in voice)
   - `align.python`, `align.hf_home`, `sound.python` (caption timing and sound)
7. Install the built-in voice (Kokoro) and `faster-whisper` in their own Python environments;
   `SERVER-SETUP.md` has the file list.
8. Run the tests (about 20 minutes, no paid calls): `.venv\Scripts\python.exe -m pytest -q`
9. Start it: `.venv\Scripts\python.exe -m pipeline ui`, then open http://127.0.0.1:8765 on the server.
10. Build one of the sample videos (`projects/sample*`) from start to finish before relying on it.

## Limits to know before hosting the studio

- **Local only:** it listens on `127.0.0.1`. Do not open the port to the internet; there are no user
  accounts. The only built-in outside access is "tester sharing", a login gate plus a Cloudflare tunnel.
- **One at a time:** one job, one set of videos on disk, no database.
- **Not copied by GitHub:** existing finished videos and the generation cache are not in the
  repository. Ask the owner for the `cache/` folder if the existing videos matter.
- **Never run live:** Sarvam voices, ElevenLabs, fal video and social posting have not completed a real
  call yet. The Sarvam key currently on file was rejected and needs replacing.
- **Multi-customer use is new work:** accounts, queues and billing do not exist yet.
