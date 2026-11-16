// Draws one designed scene:  node render.mjs <job.json> <out.mp4>
// Exit code 0 and a finished out.mp4, or a one-line reason on stderr, a non-zero exit code and no out.mp4.

import { createHash, randomBytes } from "node:crypto"
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { fileURLToPath } from "node:url"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const START = process.cwd()
const BUNDLES = path.join(HERE, ".bundle")
const TEMPLATES = ["title", "bullets", "stat", "screenshot", "coded"]
const FILMS = path.join(HERE, "films")
const PICTURES = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" }
const DEFAULT_BRAND = { background: "#0b0d1a", accent: "#7c5cff", text: "#ffffff" }
/** Browser tabs drawing frames at once. Two keeps a 1920x1080 render under about 1.5 GB on an 8 GB machine. */
const CONCURRENCY = Math.min(4, Math.max(1, Number.parseInt(process.env.DESIGNED_CONCURRENCY ?? "", 10) || 2))

class Problem extends Error {}

/** Python's round(): halves go to the even number, so the frame count matches the pipeline's. */
function roundHalfEven(x) {
  const floor = Math.floor(x)
  const rest = x - floor
  if (rest < 0.5) return floor
  if (rest > 0.5) return floor + 1
  return floor % 2 === 0 ? floor : floor + 1
}

function words(value) {
  return typeof value === "string" ? value.trim() : ""
}

/** Checks the job and returns it tidied; throws a Problem that says what is wrong in one line. */
export function checked(job) {
  if (!job || typeof job !== "object" || Array.isArray(job)) throw new Problem("the job file must hold one JSON object")
  if (!TEMPLATES.includes(job.template))
    throw new Problem(`unknown template ${JSON.stringify(job.template)}; use one of ${TEMPLATES.join(", ")}`)
  const props = job.props
  if (!props || typeof props !== "object" || Array.isArray(props)) throw new Problem('"props" is missing')
  const need = (name) => {
    if (!words(props[name])) throw new Problem(`template "${job.template}" needs "${name}" (text that is not empty)`)
  }
  const optional = (name) => {
    if (props[name] != null && typeof props[name] !== "string") throw new Problem(`"${name}" must be text`)
  }
  if (job.template === "title") {
    need("headline")
    optional("subline")
  } else if (job.template === "bullets") {
    need("heading")
    const items = props.items
    if (!Array.isArray(items) || items.length < 2 || items.length > 5 || !items.every((item) => words(item)))
      throw new Problem('template "bullets" needs "items": 2 to 5 lines of text, none empty')
  } else if (job.template === "stat") {
    need("value")
    need("label")
    optional("note")
  } else if (job.template === "coded") {
    // A scene written for one video: the job names the film's folder (inside films/) and the scene.
    if (!/^s\d{2,3}$/.test(words(props.scene))) throw new Problem('template "coded" needs "scene", such as "s01"')
    const film = typeof job.film === "string" ? path.resolve(job.film) : ""
    if (!film || path.dirname(film) !== FILMS || !fs.existsSync(path.join(film, "index.tsx")))
      throw new Problem(`"film" must be a folder in designed/films that holds index.tsx, not ${JSON.stringify(job.film)}`)
  } else {
    need("image")
    optional("caption")
    const image = props.image.trim()
    if (!path.isAbsolute(image)) throw new Problem(`"image" must be a full path, not ${JSON.stringify(image)}`)
    if (!(path.extname(image).toLowerCase() in PICTURES)) throw new Problem(`"image" must be a PNG, JPG or WebP file: ${image}`)
    if (!fs.existsSync(image) || !fs.statSync(image).isFile()) throw new Problem(`the screenshot image does not exist: ${image}`)
  }

  for (const side of ["width", "height"]) {
    const value = job[side]
    if (!Number.isInteger(value) || value < 16 || value > 4096 || value % 2)
      throw new Problem(`"${side}" must be an even whole number from 16 to 4096, not ${JSON.stringify(value)}`)
  }
  if (typeof job.fps !== "number" || !(job.fps >= 1 && job.fps <= 120)) throw new Problem(`"fps" must be a number from 1 to 120, not ${JSON.stringify(job.fps)}`)
  if (typeof job.seconds !== "number" || !(job.seconds > 0 && job.seconds <= 120))
    throw new Problem(`"seconds" must be a number above 0 and at most 120, not ${JSON.stringify(job.seconds)}`)
  const frames = roundHalfEven(job.seconds * job.fps)
  if (frames < 1) throw new Problem(`"seconds" is too short to hold one frame at ${job.fps} frames a second`)

  const brand = { ...DEFAULT_BRAND }
  if (job.brand != null && (typeof job.brand !== "object" || Array.isArray(job.brand))) throw new Problem('"brand" must be an object of colours')
  for (const key of Object.keys(DEFAULT_BRAND)) {
    const colour = job.brand?.[key]
    if (colour == null) continue
    if (typeof colour !== "string" || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(colour.trim()))
      throw new Problem(`brand colour "${key}" must look like #7c5cff, not ${JSON.stringify(colour)}`)
    brand[key] = colour.trim()
  }
  if (job.language != null && typeof job.language !== "string") throw new Problem('"language" must be text such as "en-IN"')

  return {
    template: job.template,
    props,
    width: job.width,
    height: job.height,
    fps: job.fps,
    seconds: job.seconds,
    frames,
    brand,
    language: words(job.language) || "en-IN",
    ...(job.template === "coded" ? { film: path.resolve(job.film) } : {}),
  }
}

/** Every file that decides what the bundle contains: the shared sources and, for a film, its own scenes. */
function sourceHash(film) {
  const hash = createHash("sha256")
  const add = (file) => {
    hash.update(path.relative(HERE, file).replaceAll("\\", "/"))
    hash.update("\0")
    hash.update(fs.readFileSync(file))
    hash.update("\0")
  }
  const walk = (folder) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const full = path.join(folder, entry.name)
      if (entry.isDirectory()) walk(full)
      else add(full)
    }
  }
  walk(path.join(HERE, "src"))
  if (film) {
    hash.update("film\0")
    for (const entry of fs.readdirSync(film, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const full = path.join(film, entry.name)
      if (entry.isFile() && /\.(tsx?|json)$/.test(entry.name)) add(full)
      else if (entry.isDirectory() && entry.name === "public") walk(full)
    }
  }
  for (const name of ["package.json", "package-lock.json"]) if (fs.existsSync(path.join(HERE, name))) add(path.join(HERE, name))
  return hash.digest("hex").slice(0, 16)
}

/** The built page for these sources: made once, then reused until a source file changes. */
export async function bundleFolder(film) {
  const wanted = path.join(BUNDLES, (film ? path.basename(film) + "-" : "") + sourceHash(film))
  const done = path.join(wanted, ".complete")
  if (fs.existsSync(done)) return { folder: wanted, fresh: false }

  const { bundle } = await import("@remotion/bundler")
  fs.mkdirSync(BUNDLES, { recursive: true })
  const building = `${wanted}.building-${process.pid}`
  fs.rmSync(building, { recursive: true, force: true })
  try {
    const publicDir = film && fs.existsSync(path.join(film, "public")) ? path.join(film, "public") : undefined
    await bundle({ entryPoint: film ? path.join(film, "index.tsx") : path.join(HERE, "src", "index.ts"), outDir: building, rootDir: HERE, publicDir })
    fs.writeFileSync(path.join(building, ".complete"), new Date().toISOString())
    try {
      fs.rmSync(wanted, { recursive: true, force: true })
      fs.renameSync(building, wanted)
    } catch (error) {
      // Another render finished the same bundle first: use that one.
      if (!fs.existsSync(done)) throw error
    }
  } finally {
    fs.rmSync(building, { recursive: true, force: true })
  }
  // Old bundles are no use once the sources have changed. Recent ones may still be in use by another render.
  for (const name of fs.readdirSync(BUNDLES)) {
    const other = path.join(BUNDLES, name)
    if (other === wanted) continue
    try {
      if (Date.now() - fs.statSync(other).mtimeMs > 6 * 60 * 60 * 1000) fs.rmSync(other, { recursive: true, force: true })
    } catch {
      /* in use: it goes next time */
    }
  }
  return { folder: wanted, fresh: true }
}

/** Lets the render's browser fetch one picture from this computer, and nothing else. */
function servePicture(file) {
  const name = randomBytes(12).toString("hex") + path.extname(file).toLowerCase()
  const server = http.createServer((request, response) => {
    if (request.url !== "/" + name) {
      response.writeHead(404).end()
      return
    }
    response.writeHead(200, {
      "Content-Type": PICTURES[path.extname(file).toLowerCase()],
      "Content-Length": fs.statSync(file).size,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
    })
    fs.createReadStream(file).pipe(response)
  })
  return new Promise((resolve, reject) => {
    server.once("error", reject)
    server.listen(0, "127.0.0.1", () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/${name}` }))
  })
}

export function oneLine(error) {
  const message = String(error?.message ?? error)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  return (message[0] || "unknown error").slice(0, 400)
}

async function main() {
  const started = Date.now()
  if (process.argv.length !== 4) throw new Problem("usage: node render.mjs <job.json> <out.mp4>")
  const jobFile = path.resolve(process.argv[2])
  const out = path.resolve(process.argv[3])
  // Remotion keeps its browser beside the nearest package.json above the working folder:
  // working from here puts it in designed/node_modules/.remotion wherever the command was started.
  process.chdir(HERE)
  if (path.extname(out).toLowerCase() !== ".mp4") throw new Problem(`the output file must end in .mp4: ${out}`)
  // Whatever happens next, an old file must not be mistaken for this render.
  fs.rmSync(out, { force: true })

  let text
  try {
    text = fs.readFileSync(jobFile, "utf8")
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
  } catch {
    throw new Problem(`the job file cannot be read: ${jobFile}`)
  }
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch (error) {
    throw new Problem(`the job file is not valid JSON: ${oneLine(error)}`)
  }
  const job = checked(parsed)
  if (!fs.existsSync(path.dirname(out))) throw new Problem(`the output folder does not exist: ${path.dirname(out)}`)

  const partial = path.join(path.dirname(out), `.${path.basename(out, ".mp4")}.partial-${process.pid}.mp4`)
  let picture = null
  let browser = null
  try {
    const { folder, fresh } = await bundleFolder(job.film)
    const bundled = Date.now()
    const { ensureBrowser, openBrowser, renderMedia, selectComposition } = await import("@remotion/renderer")

    if (job.template === "screenshot") {
      picture = await servePicture(job.props.image.trim())
      job.imageUrl = picture.url
    }
    const quiet = { logLevel: "error" }
    const onBrowserDownload = () => {
      process.stderr.write("designed: fetching the drawing browser into designed/node_modules (first run only)...\n")
      return { version: null, onProgress: () => {} }
    }
    // Remotion fetches Chrome Headless Shell into node_modules/.remotion if it is missing.
    await ensureBrowser({ ...quiet, onBrowserDownload })

    // Drawing with the graphics card ("angle") is about a third faster here. If that fails for any reason
    // (no usable driver, a remote session), the scene is drawn again the plain way before giving up.
    const draw = async (gl) => {
      fs.rmSync(partial, { force: true })
      // One browser for both steps.
      browser = await openBrowser("chrome", gl ? { ...quiet, chromiumOptions: { gl } } : quiet)
      try {
        const composition = await selectComposition({
          serveUrl: folder,
          id: "Designed",
          inputProps: job,
          puppeteerInstance: browser,
          onBrowserDownload,
          ...quiet,
        })
        if (composition.durationInFrames !== job.frames || composition.width !== job.width || composition.height !== job.height)
          throw new Error("the scene came out a different size or length than the job asked for")
        await renderMedia({
          serveUrl: folder,
          composition,
          inputProps: job,
          puppeteerInstance: browser,
          onBrowserDownload,
          codec: "h264",
          pixelFormat: "yuv420p",
          colorSpace: "bt709",
          crf: 16,
          x264Preset: "veryfast",
          imageFormat: "jpeg",
          jpegQuality: 95,
          muted: true,
          enforceAudioTrack: false,
          concurrency: CONCURRENCY,
          outputLocation: partial,
          overwrite: true,
          timeoutInMilliseconds: 60000,
          ...quiet,
        })
      } finally {
        await browser.close({ silent: true }).catch(() => {})
        browser = null
      }
    }
    const plain = process.env.DESIGNED_GL === "plain"
    try {
      await draw(plain ? null : "angle")
    } catch (error) {
      if (plain) throw error
      process.stderr.write(`designed: drawing again without the graphics card (${oneLine(error)})\n`)
      await draw(null)
    }
    if (!fs.existsSync(partial) || fs.statSync(partial).size === 0) throw new Error("the renderer wrote no video")
    fs.renameSync(partial, out)
    const ended = Date.now()
    process.stdout.write(
      `designed: ${job.template} ${job.width}x${job.height} ${job.frames} frames in ${((ended - started) / 1000).toFixed(1)}s` +
        ` (bundle ${fresh ? "built" : "reused"} ${((bundled - started) / 1000).toFixed(1)}s) -> ${out}\n`,
    )
  } finally {
    fs.rmSync(partial, { force: true })
    picture?.server.close()
    picture?.server.closeAllConnections?.()
    if (browser) await browser.close({ silent: true }).catch(() => {})
  }
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) main().then(
  () => process.exit(0),
  (error) => {
    const outFile = process.argv.length === 4 ? path.resolve(START, process.argv[3]) : null
    if (outFile && path.extname(outFile).toLowerCase() === ".mp4") {
      try {
        fs.rmSync(outFile, { force: true })
      } catch {
        /* nothing to remove */
      }
    }
    process.stderr.write(`designed scene failed: ${oneLine(error)}\n`)
    process.exit(error instanceof Problem ? 2 : 1)
  },
)
