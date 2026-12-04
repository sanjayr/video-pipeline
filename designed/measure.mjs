// Measures how much of a check picture is drawn on, so an empty frame is reported in words the animator must act on.
//   import { judge } from "./measure.mjs";  judge(file, groundFile, shape, moment) -> a warning, or "" when the frame is full enough
// Both pictures are shrunk to a coarse grid by ffmpeg; a cell counts as drawn when it differs from the same cell of the bare ground.

import { spawnSync } from "node:child_process"

const GRID = { wide: [96, 54], tall: [54, 96] }
const FINE = { wide: [240, 135], tall: [135, 240] }
/** The least share of the frame that must hold something at each moment. Every approved example scene clears these with
    room to spare (their lowest: early 13%, middle 19%, end 19%), so a line reported here is a real hole, not a matter of taste. */
export const LEAST = { early: 0.06, mid: 0.12, end: 0.1 }

function cells(file, width, height) {
  const run = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-frames:v", "1", "-vf", `scale=${width}:${height}:flags=area`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 1 << 24 })
  return run.status === 0 && run.stdout && run.stdout.length >= width * height * 3 ? run.stdout : null
}

/** Share of the frame's blocks (each BLOCK x BLOCK cells) in rows `from` to `to` (0 to 1 of the height) that hold something drawn:
    a chart of thin bars or a grid of dots occupies its whole area, though little of it is ink. */
const BLOCK = 6
function share(picture, ground, width, height, from = 0, to = 1) {
  let held = 0, all = 0
  for (let top = Math.floor((height * from) / BLOCK) * BLOCK; top < Math.ceil(height * to); top += BLOCK)
    for (let left = 0; left < width; left += BLOCK) {
      let drawn = 0
      for (let y = top; y < Math.min(height, top + BLOCK); y += 1)
        for (let x = left; x < Math.min(width, left + BLOCK); x += 1) {
          const at = (y * width + x) * 3
          const far = Math.abs(picture[at] - ground[at]) + Math.abs(picture[at + 1] - ground[at + 1]) + Math.abs(picture[at + 2] - ground[at + 2])
          drawn += far > 36 ? 1 : 0
        }
      held += drawn >= 2 ? 1 : 0
      all += 1
    }
  return all ? held / all : 0
}

/** How much of `file` is drawn on, against `groundFile`: the same scene's first frame, which is the bare ground (and at most its small motif). */
export function measure(file, groundFile, shape) {
  const [width, height] = GRID[shape]
  const picture = cells(file, width, height), ground = cells(groundFile, width, height)
  if (!picture || !ground) return null
  return { all: share(picture, ground, width, height), lower: share(picture, ground, width, height, 0.62, 1) }
}

/** What is wrong with this picture's emptiness, as an instruction; "" when nothing is. */
export function judge(file, groundFile, shape, moment) {
  const found = measure(file, groundFile, shape)
  if (!found) return ""
  const pct = (value) => Math.round(value * 100) + "%"
  if (moment === "end" && found.all < LEAST.end)
    return `only ${pct(found.all)} of the frame holds anything, 0.8 s before the scene ends: the picture has left too early. Keep the whole picture on screen until the last half second.`
  if (moment === "mid" && found.all < LEAST.mid)
    return `only ${pct(found.all)} of the frame holds anything at the scene's middle: this is an empty beat. Hand one shot to the next without clearing the frame, or shorten the gap to under half a second.`
  if (moment === "early" && found.all < LEAST.early)
    return `almost nothing is on screen a fifth of the way in (${pct(found.all)} of the frame): open with the picture and the headline already arriving.`
  return ""
}

/** The share of the frame's blocks that differ between two pictures of one scene: how much moved between them. */
export function moved(fileA, fileB, shape = "wide") {
  const [width, height] = FINE[shape]  // finer than the emptiness grid, so a slow camera move counts as movement
  const a = cells(fileA, width, height), b = cells(fileB, width, height)
  return a && b ? share(b, a, width, height) : null
}

/** Under this share of the frame changing between two pictures 0.75 s apart, nothing happened between them. Every
    approved example and technique scene stays above it throughout (measure them again before raising it). */
export const STILL = 0.004

/** Where a scene stands still: `shots` are [{ at (seconds), file }] in order, evenly spaced. Returns an instruction
    naming the first stretch of two gaps in a row with nothing moving, or "" when the scene keeps moving. */
export function stillness(shots, shape = "wide") {
  const change = shots.slice(1).map((shot, n) => moved(shots[n].file, shot.file, shape))
  for (let n = 0; n + 1 < change.length; n += 1)
    if (change[n] !== null && change[n + 1] !== null && change[n] < STILL && change[n + 1] < STILL)
      return `nothing moves between ${shots[n].at.toFixed(1)} s and ${shots[n + 2].at.toFixed(1)} s: a held frame is dead time. Give that stretch a slow camera move, the next entrance, or a figure still counting, or shorten it.`
  return ""
}

/** How much moves across each gap, for looking at a scene's rhythm: [{ from, to, moved }]. */
export function rhythm(shots, shape = "wide") {
  return shots.slice(1).map((shot, n) => ({ from: shots[n].at, to: shot.at, moved: moved(shots[n].file, shot.file, shape) }))
}
