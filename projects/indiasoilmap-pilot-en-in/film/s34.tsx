import React from "react"

import { alpha, appear, between, mix, Rise, tween, when, type SceneProps } from "../../src/kit"
import { caps, INK, Ring } from "./shared"

/**
 * s34, Russia's share. A bar under the words fills in red as the share surges; when the voice says how far it
 * went, the bar bends round into a ring, filled to just under half, with the words below it and the source
 * under those. It leaves into the dark.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const half = when(voice, "nearly half", seconds * 0.62)
  const leave = seconds - 0.45
  const share = 0.47
  const L = tall ? { head: 560, size: 96, bar: 760, ring: 220, cy: 760 } : { head: 250, size: 100, bar: 900, ring: 190, cy: 430 }
  const out = 1 - tween(t, [leave, seconds - 0.05], [0, 1], "in")
  const asBar = 1 - tween(t, [half - 0.5, half], [0, 1], "inOut")
  const asRing = tween(t, [half - 0.2, half + 0.5], [0, 1], "inOut")
  const fill = tween(t, [0.6, Math.max(1.6, half - 0.6)], [0.06, share], "inOut")
  const row: React.CSSProperties = { position: "absolute", left: 0, width: W, textAlign: "center" }
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: out }}>
      <div style={{ ...row, ...caps(c, L.size), top: L.head, color: c.text }}>
        <Rise p={between(t, 0.2, half - 0.3)}>Russia’s share</Rise>
      </div>
      <div style={{ position: "absolute", left: (W - L.bar) / 2, top: L.head + L.size * 1.5, width: L.bar, height: 44, borderRadius: 22, background: mix(c.bg, c.text, 0.14), opacity: asBar * appear(t, 0.3, 0.5), overflow: "hidden" }}>
        <div style={{ width: L.bar * fill, height: 44, borderRadius: 22, background: INK.red }} />
      </div>
      <div style={{ opacity: asRing, transform: `scale(${0.86 + 0.14 * asRing})`, transformOrigin: `${W / 2}px ${L.cy}px`, position: "absolute", left: 0, top: 0, width: W, height: H }}>
        <Ring c={c} cx={W / 2} cy={L.cy} r={L.ring} thick={58} share={share * tween(t, [half - 0.2, half + 0.9], [0.3, 1], "inOut")} colour={INK.red} />
      </div>
      <div style={{ ...row, ...caps(c, L.size), top: L.cy + L.ring + 90, color: INK.red }}>
        <Rise p={between(t, half + 0.1, seconds + 1)}>Nearly half</Rise>
      </div>
      <div style={{ ...row, top: L.cy + L.ring + 90 + L.size * 1.25, fontFamily: c.look.mono, fontSize: 24, letterSpacing: "0.3em", textTransform: "uppercase", color: alpha(c.text, 0.65), opacity: appear(t, half + 0.5, 0.6) }}>
        Of India’s crude purchases, at one point
      </div>
      <div style={{ ...row, top: tall ? H - 500 : H - 150, fontFamily: c.look.mono, fontSize: 20, letterSpacing: "0.06em", color: alpha(c.text, 0.5), opacity: appear(t, half + 0.8, 0.6) }}>
        Source: Kpler, as reported by The Economic Times, September 2026
      </div>
    </div>
  )
}
