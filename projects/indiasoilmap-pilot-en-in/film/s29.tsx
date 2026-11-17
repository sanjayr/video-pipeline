import React from "react"

import { alpha, appear, between, Rise, settle, tween, when, type SceneProps } from "../../src/kit"
import { caps, INK, Up } from "./shared"

/**
 * s29, the costs. On the dark, two red arrows grow upwards from their feet, one as each cost is named, with the
 * cost's name under it; a small line under both says what they did. They leave together.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const second = when(voice, "freight", seconds * 0.3)
  const leave = seconds - 0.45
  const L = tall ? { size: 220, gap: 420, top: 620, word: 64 } : { size: 240, gap: 620, top: 250, word: 72 }
  const out = 1 - tween(t, [leave, seconds - 0.05], [0, 1], "in")
  const items: [string, number][] = [["Insurance", 0.2], ["Freight", Math.max(0.6, second - 0.15)]]
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: out }}>
      {items.map(([word, from], i) => {
        const cx = W / 2 + (i === 0 ? -1 : 1) * (L.gap / 2)
        return (
          <React.Fragment key={word}>
            <Up left={cx - L.size / 2} top={L.top} size={L.size} p={settle(t, from, 14)} colour={INK.red} />
            <div style={{ ...caps(c, L.word), position: "absolute", left: cx - 400, width: 800, top: L.top + L.size * 1.3 + 40, textAlign: "center", color: c.text }}>
              <Rise p={between(t, from + 0.25, seconds + 1)}>{word}</Rise>
            </div>
          </React.Fragment>
        )
      })}
      <div style={{ position: "absolute", left: 0, width: W, top: L.top + L.size * 1.3 + 40 + L.word * 1.7, textAlign: "center", fontFamily: c.look.mono, fontSize: 28, fontWeight: 500, letterSpacing: "0.4em", textTransform: "uppercase", color: alpha(c.text, 0.65), opacity: appear(t, second + 0.5, 0.6) }}>
        Costs rose
      </div>
    </div>
  )
}
