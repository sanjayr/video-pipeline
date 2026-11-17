import React from "react"

import { appear, Atlas, between, Rise, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { ActCard, caps, fit, INK, Sea } from "./shared"

/**
 * s10, Act One opens. The act card stands over a dim India; when the voice goes back in time the card leaves, the
 * map comes up on the Gulf and India, and the year rises large above it. The map stays for s11.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const back = when(voice, "go back", seconds * 0.55)
  const L = tall ? { year: { top: 330, size: 220 } } : { year: { top: 110, size: 210 } }
  const view = viewBetween(fit({ lon: 62, lat: 22, span: 62 }, tall, 66, 22), fit({ lon: 60, lat: 23, span: 50 }, tall, 64, 22), tween(t, [0, seconds], [0, 1], "inOut"))
  const map = tween(t, [back - 0.3, back + 0.7], [0.3, 1], "inOut")
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: appear(t, 0, 0.8) * map }}>
        <Sea W={W} H={H} x={0.5} y={0.6} />
        <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.34 }]} />
      </div>
      <ActCard c={c} t={t} from={0.3} to={back} W={W} H={H} tall={tall} act="Act one">
        The Russian turn
      </ActCard>
      <div style={{ ...caps(c, L.year.size), position: "absolute", left: 0, width: W, top: L.year.top, textAlign: "center", color: c.text, fontVariantNumeric: "tabular-nums" }}>
        <Rise p={between(t, back + 0.15, seconds + 1)}>2021</Rise>
      </div>
    </>
  )
}
