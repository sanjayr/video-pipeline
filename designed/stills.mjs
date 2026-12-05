// Draws one still picture per scene of a film, for the style catalogue and the mockup:
//   node stills.mjs <film folder> <wide|tall> <scene> [more scenes...]
// Each picture is <film folder>/_stills/<scene>.png, taken near the scene's end, when everything in it has arrived.
// Exit code 0 when every scene was drawn; otherwise one line per scene that failed, on stderr, and exit code 1.

import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { bundleFolder, checked, oneLine } from "./render.mjs"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const CANVASES = { wide: [1600, 900], tall: [900, 1600] }
const AT = 0.96

async function main() {
  const film = path.resolve(process.argv[2] ?? "")
  const shape = process.argv[3]
  const scenes = process.argv.slice(4)
  if (!scenes.length || !(shape in CANVASES) || !fs.existsSync(path.join(film, "index.tsx"))) {
    process.stderr.write("usage: node stills.mjs <film folder> <wide|tall> <scene> [more scenes...]\n")
    return 2
  }
  process.chdir(HERE)
  const about = JSON.parse(fs.readFileSync(path.join(film, "film.json"), "utf8"))
  const out = path.join(film, "_stills")
  fs.mkdirSync(out, { recursive: true })
  let folder
  try {
    folder = (await bundleFolder(film)).folder
  } catch (error) {
    process.stderr.write("The storyboard could not be built: " + oneLine(error) + "\n")
    return 1
  }
  const { ensureBrowser, openBrowser, renderStill, selectComposition } = await import("@remotion/renderer")
  const quiet = { logLevel: "error" }
  // DESIGNED_BROWSER names a Chrome to use instead of Remotion's own (for a machine its browser cannot run on).
  // A full Chrome has no old headless mode, so it is driven as Chrome for Testing.
  const browserExecutable = process.env.DESIGNED_BROWSER || null
  const chosen = browserExecutable ? { browserExecutable, chromeMode: "chrome-for-testing" } : {}
  if (!browserExecutable) await ensureBrowser(quiet)
  const browser = await openBrowser("chrome", { ...quiet, ...chosen })
  const [width, height] = CANVASES[shape]
  let failed = 0
  try {
    for (const scene of scenes) {
      try {
        const seconds = about.planned?.[scene]
        if (!(seconds > 0)) throw new Error("not a scene of this film")
        const job = checked({ template: "coded", film, props: { scene }, width, height, fps: 30, seconds, brand: about.brand, language: about.language })
        const composition = await selectComposition({ ...chosen, serveUrl: folder, id: "Designed", inputProps: job, puppeteerInstance: browser, ...quiet })
        const file = path.join(out, `${scene}.png`)
        await renderStill({ ...chosen, serveUrl: folder, composition, inputProps: job, puppeteerInstance: browser, frame: Math.min(job.frames - 1, Math.round(job.frames * AT)), output: file, overwrite: true, ...quiet })
        process.stdout.write(`drawn ${scene}\n`)
      } catch (error) {
        failed += 1
        process.stderr.write(`${scene} could not be drawn: ${oneLine(error)}\n`)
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
    process.stderr.write(`stills failed: ${oneLine(error)}\n`)
    process.exit(1)
  },
)
