import React from "react"

import { Camera, fitType, Label, Letters, tween, type SceneProps } from "../src/kit"

const LINES = ["Saturday.", "Ten o'clock.", "Free to join."]

/**
 * TECHNIQUE SCENE "type" (8 seconds): type as the picture.
 *
 * The motif is an accent block. Three lines are each fitted to the full width of the frame, so the short line is
 * enormous and the long one fills the same measure. They arrive letter by letter, one line to a beat, and the
 * block slides down behind whichever line is being said, ending under the last, which stays.
 *
 * What to take from it: `fitType` gives each line the size that fills the measure exactly; `Letters` brings a
 * line in through its own baseline; the only colour is the block, and the line on it turns to the ground colour.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const margin = tall ? 70 : 110
  const measure = W - margin * 2
  const sizes = LINES.map((line) => fitType(line, measure, c.look.display, 700, tall ? 330 : 300))
  const heights = sizes.map((size) => size * 1.02)
  const total = heights.reduce((sum, height) => sum + height, 0)
  const top = (H - total) / 2 + (tall ? 40 : 20)
  const tops = heights.map((_, n) => top + heights.slice(0, n).reduce((sum, height) => sum + height, 0))
  const starts = [0.5, 2.3, 4.1]
  const on = t < starts[1] ? 0 : t < starts[2] ? 1 : 2
  const from = Math.max(0, on - 1)
  const move = tween(t, [starts[on], starts[on] + 0.55], [0, 1], "inOut")
  const blockTop = tops[from] + (tops[on] - tops[from]) * move
  const blockHeight = heights[from] + (heights[on] - heights[from]) * move
  const open = tween(t, [0.2, 0.8], [0, 1], "out")
  return (
    <Camera t={t} seconds={seconds} W={W} H={H} move="push" amount={0.04}>
      <div style={{ position: "absolute", left: 0, top: blockTop, width: W * open, height: blockHeight, background: c.accent }} />
      {LINES.map((line, n) => (
        <div key={line} style={{ position: "absolute", left: margin, top: tops[n], height: heights[n], display: "flex", alignItems: "center", fontFamily: c.look.display, fontWeight: 700, letterSpacing: "-0.045em", fontSize: sizes[n], lineHeight: 1, color: n === on && move > 0.5 ? c.bg : c.text }}>
          <Letters t={t} at={starts[n] + 0.1} gap={0.03}>{line}</Letters>
        </div>
      ))}
      <div style={{ position: "absolute", left: margin, top: top - (tall ? 90 : 70), opacity: tween(t, [0.3, 0.9], [0, 1]) }}>
        <Label c={c} size={tall ? 28 : 24}>Sample webinar</Label>
      </div>
    </Camera>
  )
}
