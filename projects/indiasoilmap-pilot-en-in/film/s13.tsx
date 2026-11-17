import React from "react"

import { alpha, appear, between, countTo, Rise, tween, when, type SceneProps } from "../../src/kit"
import { caps, INK } from "./shared"

/**
 * s13, the figure. Five hundred dots are all of India's crude imports; one of them, the first, is red: Russia's
 * 0.2%. The grid fills in a wave, the red dot lands last and the figure counts up to it. Everything leaves
 * together, the red dot last.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const figure = when(voice, "zero point two", seconds * 0.4)
  const leave = seconds - 0.5
  const cols = tall ? 20 : 25
  const rows = 500 / cols
  const L = tall
    ? { label: { left: 70, top: 300 }, figure: { left: 60, top: 380, size: 300 }, grid: { left: 70, top: 800, cell: 47 }, note: { left: 70, top: 1200 } }
    : { label: { left: 110, top: 150 }, figure: { left: 100, top: 250, size: 360 }, grid: { left: 960, top: 190, cell: 34 }, note: { left: 110, top: 850 } }
  const out = 1 - tween(t, [leave, seconds - 0.05], [0, 1], "in")
  const red = appear(t, figure, 0.5)
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: out }}>
      <div style={{ position: "absolute", left: L.label.left, top: L.label.top, fontFamily: c.look.mono, fontSize: 24, lineHeight: 1.6, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase", color: alpha(INK.amber, 0.9), opacity: appear(t, 0.3, 0.6) }}>
        Russia's share of India's crude imports
        <br />
        <span style={{ color: alpha(c.text, 0.55) }}>Before the Ukraine war</span>
      </div>
      <div style={{ ...caps(c, L.figure.size), position: "absolute", left: L.figure.left, top: L.figure.top, color: INK.red, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.01em" }}>
        <Rise p={between(t, figure - 0.2, seconds + 1)}>{countTo(0.2, tween(t, [figure - 0.1, figure + 0.7], [0, 1], "out"), 1)}%</Rise>
      </div>
      <svg width={cols * L.grid.cell} height={rows * L.grid.cell} style={{ position: "absolute", left: L.grid.left, top: L.grid.top, overflow: "visible" }}>
        {Array.from({ length: 500 }, (_, i) => {
          const col = i % cols
          const row = Math.floor(i / cols)
          const p = appear(t, 0.4 + (col + row) * 0.035, 0.4)
          const first = i === 0
          return <circle key={i} cx={(col + 0.5) * L.grid.cell} cy={(row + 0.5) * L.grid.cell} r={L.grid.cell * (first ? 0.3 + 0.16 * red : 0.2) * p} fill={first && red > 0 ? INK.red : alpha(c.text, 0.22)} />
        })}
      </svg>
      <div style={{ position: "absolute", left: L.note.left, top: L.note.top, fontFamily: c.look.mono, fontSize: 20, letterSpacing: "0.06em", color: alpha(c.text, 0.5), opacity: appear(t, figure + 0.6, 0.6) }}>
        Each dot is 0.2% of imports: 1 of 500 · Figure as stated by India's petroleum minister, March 2022
      </div>
    </div>
  )
}
