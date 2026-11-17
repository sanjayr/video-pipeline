import React from "react"

import { alpha, Atlas, between, Rise, tween, viewBetween, type SceneProps } from "../../src/kit"
import { caps, fit, INK, Lines, Sea, Trail } from "./shared"

/**
 * s09, the title. Every line of the film, finished and dimmed, behind the title: white, then amber. The map
 * drifts towards India; the title holds still and the scene leaves into the dark.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const leave = seconds - 0.5
  const L = tall ? { top: 700, size: 112, small: 24 } : { top: 400, size: 150, small: 26 }
  const out = 1 - tween(t, [leave, seconds - 0.05], [0, 1], "in")
  const view = viewBetween(fit({ lon: 36, lat: 16, span: 158 }, tall, 58, 16), fit({ lon: 40, lat: 17, span: 146 }, tall, 60, 16), tween(t, [0, seconds], [0, 1], "inOut"))
  const lines: [string, string][] = [["russia", INK.red], ["gulf", INK.amber], ["guyana", INK.teal], ["angola", INK.teal], ["brazil", INK.teal], ["venezuela", INK.purple]]
  const row: React.CSSProperties = { position: "absolute", left: 0, width: W, textAlign: "center" }
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: out }}>
      <Sea W={W} H={H} x={0.68} y={0.48} />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: tween(t, [0, 1.2], [1, 0.42], "inOut") }}>
        <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.5 }]} />
        <Lines W={W} H={H}>
          {lines.map(([name, colour]) => (
            <Trail key={name} view={view} W={W} H={H} name={name} p={1} colour={colour} width={tall ? 7 : 6} />
          ))}
        </Lines>
      </div>
      <div style={{ ...row, top: L.top - L.small * 2.4, fontFamily: c.look.mono, fontSize: L.small, fontWeight: 500, letterSpacing: "0.34em", textTransform: "uppercase", color: alpha(INK.amber, 0.9), opacity: between(t, 0.5, leave, 0.6, 0.3) }}>
        The new oil routes · Part one
      </div>
      <div style={{ ...row, ...caps(c, L.size), top: L.top, color: c.text }}>
        <Rise p={between(t, 0.7, leave + 0.3)}>India’s oil map</Rise>
      </div>
      <div style={{ ...row, ...caps(c, L.size), top: L.top + L.size * 1.08, color: INK.amber }}>
        <Rise p={between(t, 1.0, leave + 0.3)}>has been redrawn</Rise>
      </div>
    </div>
  )
}
