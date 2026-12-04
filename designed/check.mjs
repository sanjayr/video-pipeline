// Draws still pictures of coded scenes, to look at before the video is made.
//   node check.mjs <film folder> <scene> [more scenes...]
// For each scene it writes six pictures into <film folder>/_check/:
//   s01-wide-early.png, s01-wide-mid.png, s01-wide-end.png and the same three for the tall stage
// "early" is 20% of the way through the scene, "mid" 52%, "end" 92%. A scene that cannot be drawn is reported with the
// reason; the others are still drawn. Exit code 0 when every scene was drawn, 1 otherwise.
// Each picture is also measured against the scene's first frame (the bare ground): a frame that is mostly empty, or a
// scene that has left before its end, is reported as a line starting "TOO EMPTY", which the animator must put right.
// The wide stage is also pictured small every 0.75 s: a second and a half with nothing moving is a line starting "TOO STILL".
// Set CHECK_RHYTHM=1 to print how much of the frame moved across each gap (percent).

import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { judge, rhythm, stillness } from "./measure.mjs"
import { bundleFolder, checked, oneLine } from "./render.mjs"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const CANVASES = { wide: [960, 540], tall: [540, 960] }
const MOMENTS = { early: 0.2, mid: 0.52, end: 0.92 }

async function main() {
  const film = path.resolve(process.argv[2] ?? "")
  const scenes = process.argv.slice(3)
  if (!scenes.length || !fs.existsSync(path.join(film, "index.tsx"))) {
    process.stderr.write("usage: node check.mjs <film folder> <scene> [more scenes...]\n")
    return 2
  }
  process.chdir(HERE)
  const about = JSON.parse(fs.readFileSync(path.join(film, "film.json"), "utf8"))
  const out = path.join(film, "_check")
  fs.mkdirSync(out, { recursive: true })

  let folder
  try {
    folder = (await bundleFolder(film)).folder
  } catch (error) {
    // A mistake in any scene file stops the whole film from being built: say which file and line.
    process.stderr.write("The scenes could not be built:\n" + String(error?.message ?? error).split(/\r?\n/).filter((line) => line.trim()).slice(0, 25).join("\n") + "\n")
    return 1
  }
  const { ensureBrowser, openBrowser, renderStill, selectComposition } = await import("@remotion/renderer")
  const quiet = { logLevel: "error" }
  await ensureBrowser(quiet)
  const browser = await openBrowser("chrome", quiet)
  let failed = 0
  try {
    for (const scene of scenes) {
      const seconds = about.planned?.[scene]
      if (!(seconds > 0)) {
        process.stderr.write(`${scene}: not a scene of this film\n`)
        failed += 1
        continue
      }
      for (const [shape, [width, height]] of Object.entries(CANVASES)) {
        try {
          const job = checked({ template: "coded", film, props: { scene }, width, height, fps: 30, seconds, brand: about.brand, language: about.language })
          const composition = await selectComposition({ serveUrl: folder, id: "Designed", inputProps: job, puppeteerInstance: browser, ...quiet })
          // The first frame is the bare ground (and at most the small motif): what the other pictures are measured
          // against. A scene whose ground is a full-frame picture has no bare ground, so it is not measured.
          const ground = path.join(out, `.ground-${scene}-${shape}.png`)
          const measured = !/<Backdrop\b/.test(fs.readFileSync(path.join(film, `${scene}.tsx`), "utf8"))
          if (measured) await renderStill({ serveUrl: folder, composition, inputProps: job, puppeteerInstance: browser, frame: 0, output: ground, overwrite: true, ...quiet })
          for (const [moment, share] of Object.entries(MOMENTS)) {
            const file = path.join(out, `${scene}-${shape}-${moment}.png`)
            await renderStill({ serveUrl: folder, composition, inputProps: job, puppeteerInstance: browser, frame: Math.min(job.frames - 1, Math.round(job.frames * share)), output: file, overwrite: true, ...quiet })
            process.stdout.write(`drawn ${path.relative(film, file).replaceAll("\\", "/")}\n`)
            const wrong = measured ? judge(file, ground, shape, moment) : ""
            if (wrong) process.stdout.write(`TOO EMPTY ${scene} ${shape} stage, ${moment} picture: ${wrong}\n`)
          }
          // Movement: small pictures of the wide stage every 0.75 s, each compared with the one before. A scene that
          // holds a frame for a second and a half is reported as a line starting "TOO STILL".
          if (shape === "wide" && seconds >= 3) {
            const shots = []
            for (let at = 0.5; at <= seconds - 0.5 + 1e-6; at += 0.75) {
              const file = path.join(out, `.motion-${scene}-${shots.length}.png`)
              await renderStill({ serveUrl: folder, composition, inputProps: job, puppeteerInstance: browser, frame: Math.min(job.frames - 1, Math.round(at * 30)), output: file, overwrite: true, scale: 0.25, ...quiet })
              shots.push({ at, file })
            }
            const still = stillness(shots)
            if (still) process.stdout.write(`TOO STILL ${scene}: ${still}\n`)
            if (process.env.CHECK_RHYTHM) process.stdout.write(`rhythm ${scene}: ${rhythm(shots).map((gap) => (gap.moved === null ? "?" : (gap.moved * 100).toFixed(1))).join(" ")}\n`)
            for (const shot of shots) fs.rmSync(shot.file, { force: true })
          }
        } catch (error) {
          failed += 1
          process.stderr.write(`${scene} (${shape}) could not be drawn: ${oneLine(error)}\n`)
        }
      }
    }
  } finally {
    await browser.close({ silent: true }).catch(() => {})
  }
  return failed ? 1 : 0
}

main().then(
  (code) => process.exit(code),
  (error) => {
    process.stderr.write(`check failed: ${oneLine(error)}\n`)
    process.exit(1)
  },
)
