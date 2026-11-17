import React from "react"

import { alpha, Atlas, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { Broken, fit, INK, Lines, Sea, Tag, tagAt, Trail } from "./shared"

/**
 * s27, the disruption. The amber line breaks: a red wash crosses the frame once, and when it clears the lane is
 * red dashes. The caption is red; then, in white, that the damage went beyond the oil itself.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const hit = when(voice, "disrupted", seconds * 0.16)
  const beyond = when(voice, "the consequences", seconds * 0.5)
  const L = tagAt(tall)
  const view = viewBetween(fit({ lon: 61, lat: 22.5, span: 48 }, tall, 66, 22), fit({ lon: 60, lat: 23, span: 44 }, tall, 64, 22), tween(t, [0, seconds], [0, 1], "inOut"))
  const broke = tween(t, [hit, hit + 0.5], [0, 1], "inOut")
  const wash = Math.min(tween(t, [hit - 0.1, hit + 0.25], [0, 1], "out"), tween(t, [hit + 0.3, hit + 1.3], [1, 0], "inOut"))
  return (
    <>
      <Sea W={W} H={H} x={0.5} y={0.6} />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.4 }]} />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, background: alpha(INK.red, 0.4 * wash) }} />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="gulf" p={1} colour={INK.amber} width={tall ? 9 : 7} dim={1 - broke} />
        <Broken view={view} W={W} H={H} name="gulf" colour={INK.red} width={tall ? 9 : 7} p={broke} march={t * 14} />
      </Lines>
      <Tag c={c} t={t} from={hit} to={beyond} left={L.left} top={L.top} size={L.size} small="The conflict" colour={INK.red}>
        Disrupted shipping
      </Tag>
      <Tag c={c} t={t} from={beyond + 0.1} to={seconds + 1} left={L.left} top={L.top} size={L.size} small="The consequences went">
        Far beyond the oil
      </Tag>
    </>
  )
}
