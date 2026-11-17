import React from "react"

import { alpha, appear, between, Rise, settle, tween, when, type SceneProps } from "../../src/kit"
import { caps, Flag, PriceTag } from "./shared"

/**
 * s16, the offer. Russia's flag stands on the dark; beside it the caption says what Moscow needed, then what it
 * had; then the answer swings in as a price tag. A small line under the tag says who it was for. Flag and tag
 * leave together.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const had = when(voice, "And it had", seconds * 0.24)
  const tag = when(voice, "discounts", seconds * 0.42)
  const note = when(voice, "Russian crude", seconds * 0.52)
  const leave = seconds - 0.45
  const L = tall
    ? { flag: { left: 70, top: 470, width: 420 }, text: { left: 70, top: 830, size: 84 }, tag: { left: 250, top: 860, width: 640 }, note: { left: 70, top: 1160 } }
    : { flag: { left: 220, top: 330, width: 540 }, text: { left: 880, top: 420, size: 92 }, tag: { left: 900, top: 380, width: 720 }, note: { left: 880, top: 720 } }
  const out = 1 - tween(t, [leave, seconds - 0.05], [0, 1], "in")
  const small: React.CSSProperties = { fontFamily: c.look.mono, fontSize: 24, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase", color: alpha("#F2A33A", 0.9), marginBottom: 14, whiteSpace: "nowrap" }
  const lines: { from: number; to: number; small: string; big: string }[] = [
    { from: 0.5, to: had, small: "Moscow suddenly needed", big: "New customers" },
    { from: had + 0.1, to: tag, small: "And it had", big: "Something they wanted" },
  ]
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: out }}>
      <Flag of="RUS" left={L.flag.left} top={L.flag.top} width={L.flag.width} p={appear(t, 0.1, 0.7)} />
      {lines.map((line) => (
        <div key={line.big} style={{ position: "absolute", left: L.text.left, top: L.text.top }}>
          <div style={{ ...small, opacity: between(t, line.from, line.to, 0.5, 0.25) }}>{line.small}</div>
          <div style={{ ...caps(c, L.text.size), color: c.text }}>
            <Rise p={between(t, line.from + 0.1, line.to)}>{line.big}</Rise>
          </div>
        </div>
      ))}
      <PriceTag c={c} left={L.tag.left} top={L.tag.top} width={L.tag.width} p={settle(t, tag, 16)}>
        Discounts
      </PriceTag>
      <div style={{ position: "absolute", left: L.note.left, top: L.note.top, fontFamily: c.look.mono, fontSize: 26, letterSpacing: "0.06em", color: alpha(c.text, 0.6), opacity: appear(t, note, 0.6) }}>
        Attractive to refiners willing and able to buy
      </div>
    </div>
  )
}
