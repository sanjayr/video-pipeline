import React from "react"

import { appear, Atlas, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { fit, INK, Lines, Place, Sea, Ships, Tag, tagAt, Trail } from "./shared"

/**
 * s38, the Gulf recovers too. Close on the head of the Gulf: Saudi Arabia and Iraq fill with amber as they are
 * named, each sending its lane to the strait, tankers moving freely again. The caption names the two.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const saudi = when(voice, "Saudi", seconds * 0.5)
  const iraq = when(voice, "Iraq", seconds * 0.76)
  const L = tagAt(tall)
  const view = viewBetween(fit({ lon: 52, lat: 26.4, span: 30 }, tall, 51, 27), fit({ lon: 51, lat: 26.8, span: 25 }, tall, 50.5, 27), tween(t, [0, seconds], [0, 1], "inOut"))
  return (
    <>
      <Sea W={W} H={H} x={0.55} y={0.5} />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "SAU", colour: INK.amber, p: appear(t, saudi - 0.3, 0.7), fill: 0.4 }, { code: "IRQ", colour: INK.amber, p: appear(t, iraq - 0.3, 0.7), fill: 0.4 }]} />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="saudi" p={tween(t, [saudi - 0.2, saudi + 1], [0, 1], "inOut")} colour={INK.amber} width={tall ? 9 : 7} />
        <Trail view={view} W={W} H={H} name="gulf" p={tween(t, [0.2, 2], [0, 1], "inOut")} colour={INK.amber} width={tall ? 9 : 7} />
        <Ships view={view} W={W} H={H} name="gulf" t={t} from={2} colour={INK.amber} count={5} speed={0.1} />
        <Ships view={view} W={W} H={H} name="saudi" t={t} from={saudi + 1} colour={INK.amber} count={3} speed={0.16} />
      </Lines>
      <Place c={c} view={view} W={W} H={H} at={[45.6, 27.6]} p={appear(t, saudi, 0.5)} colour={INK.amber}>Saudi Arabia</Place>
      <Place c={c} view={view} W={W} H={H} at={[44.6, 31.6]} p={appear(t, iraq, 0.5)} colour={INK.amber}>Iraq</Place>
      <Tag c={c} t={t} from={0.4} to={seconds + 1} left={L.left} top={L.top} size={L.size} small="The Middle East was recovering too" colour={INK.amber}>
        Saudi Arabia · Iraq
      </Tag>
    </>
  )
}
