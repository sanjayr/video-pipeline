import React from "react"

import { appear, Atlas, tween, viewBetween, type SceneProps } from "../../src/kit"
import { fit, INK, Place, Sea, Tag, tagAt } from "./shared"

/**
 * s22, the war. The map comes up on Iran, which fills with red while the camera settles on it; India waits at
 * the right edge in amber. The caption is red.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const L = tagAt(tall, 104)
  const view = viewBetween(fit({ lon: 58, lat: 30, span: 50 }, tall, 55, 31), fit({ lon: 57, lat: 30.5, span: 42 }, tall, 55, 31), tween(t, [0, seconds], [0, 1], "inOut"))
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: appear(t, 0, 0.6) }}>
      <Sea W={W} H={H} x={0.5} y={0.7} />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.34 }, { code: "IRN", colour: INK.red, fill: 0.5, p: appear(t, 0.2, 0.9) }]} />
      <Place c={c} view={view} W={W} H={H} at={[54.5, 32.5]} p={appear(t, 0.6, 0.6)} colour={INK.red}>Iran</Place>
      <Tag c={c} t={t} from={0.4} to={seconds + 1} left={L.left} top={L.top} size={L.size} small="Then came the" colour={INK.red}>
        Iran war
      </Tag>
    </div>
  )
}
