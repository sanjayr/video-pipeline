import React from "react"

import { alpha, appear, between, Rise, tween, when, type SceneProps } from "../../src/kit"
import { caps, Flag, INK } from "./shared"

/**
 * s03, the relationship. The red line of s02 is now the link between two flags: it draws from Russia to India.
 * Under it the verdict changes in place: a rare sight then, one of the most important energy relationships now.
 * The flags and the line leave together.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const today = when(voice, "Today", seconds * 0.45)
  const leave = seconds - 0.45
  const L = tall ? { flag: 380, gap: 150, top: 560, text: 1010, size: 62 } : { flag: 400, gap: 240, top: 250, text: 640, size: 64 }
  const left = (W - (L.flag * 2 + L.gap)) / 2
  const out = 1 - tween(t, [leave, seconds - 0.05], [0, 1], "in")
  const link = tween(t, [0.7, 1.7], [0, 1], "inOut")
  const mid = L.top + (L.flag * 2) / 3 / 2
  const line: React.CSSProperties = { ...caps(c, L.size), position: "absolute", left: 0, width: W, textAlign: "center" }
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: out }}>
      <Flag of="RUS" left={left} top={L.top} width={L.flag} p={appear(t, 0.1, 0.7)} />
      <Flag of="IND" left={left + L.flag + L.gap} top={L.top} width={L.flag} p={appear(t, 0.45, 0.7)} />
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
        <line x1={left + L.flag + 26} y1={mid} x2={left + L.flag + 26 + (L.gap - 52) * link} y2={mid} stroke={INK.red} strokeWidth={6} strokeLinecap="round" strokeDasharray="4 18" />
        {link > 0.02 && link < 0.98 ? <circle cx={left + L.flag + 26 + (L.gap - 52) * link} cy={mid} r={9} fill="#FFFFFF" /> : null}
      </svg>
      <div style={{ ...line, top: L.text, color: alpha(c.text, 0.75) }}>
        <Rise p={between(t, 0.9, today)}>Not long ago: a rare sight</Rise>
      </div>
      <div style={{ ...line, top: L.text - L.size * 0.1, color: c.text }}>
        <Rise p={between(t, today + 0.15, leave + 0.3)}>Today: one of the most important</Rise>
      </div>
      <div style={{ ...line, top: L.text + L.size * 1.12, color: INK.amber }}>
        <Rise p={between(t, today + 0.45, leave + 0.3)}>energy relationships in the world</Rise>
      </div>
    </div>
  )
}
