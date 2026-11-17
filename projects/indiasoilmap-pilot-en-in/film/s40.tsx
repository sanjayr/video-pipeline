import React from "react"

import { appear, Atlas, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { Broken, fit, INK, Lines, Sea, Tag, tagAt, Trail } from "./shared"

/**
 * s40, what was left of the Gulf's advantage. The short amber line from the Gulf to India: the advantage of
 * geography, still there. Then the line turns to red dashes as the voice turns to what had changed, and the
 * caption turns red with it. The long red lane from Russia waits, faint, at the edge.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const but = when(voice, "But the reliability", seconds * 0.45)
  const L = tagAt(tall)
  const view = viewBetween(fit({ lon: 60, lat: 23, span: 46 }, tall, 64, 22), fit({ lon: 61, lat: 22.5, span: 40 }, tall, 65, 22), tween(t, [0, seconds], [0, 1], "inOut"))
  const broke = tween(t, [but, but + 0.7], [0, 1], "inOut")
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: appear(t, 0, 0.6) }}>
      <Sea W={W} H={H} x={0.5} y={0.6} />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.4 }]} />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="russia" p={1} colour={INK.red} width={4} dim={0.45} />
        <Trail view={view} W={W} H={H} name="gulf" p={tween(t, [0.2, 1.8], [0, 1], "inOut")} colour={INK.amber} width={tall ? 9 : 7} dim={1 - broke} />
        <Broken view={view} W={W} H={H} name="gulf" colour={INK.red} width={tall ? 9 : 7} p={broke} march={t * 12} />
      </Lines>
      <Tag c={c} t={t} from={0.4} to={but} left={L.left} top={L.top} size={L.size} small="The Gulf's" colour={INK.amber}>
        Advantage of geography
      </Tag>
      <Tag c={c} t={t} from={but + 0.1} to={seconds + 1} left={L.left} top={L.top} size={L.size} small="Far less certain" colour={INK.red}>
        Reliability and cost
      </Tag>
    </div>
  )
}
