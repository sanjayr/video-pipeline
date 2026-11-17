import React from "react"

import { appear, Atlas, atlasPoint, settle, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { Broken, fit, INK, Lines, PriceTag, Sea, Tag, tagAt, Trail } from "./shared"

/**
 * s23, the question changes. India large on the right. First the old question, with a price tag hanging off the
 * coast; then the amber line from the Gulf draws in, breaks into red dashes, and the new question takes the
 * caption's place in red.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const cheap = when(voice, "where can we", seconds * 0.4)
  const reach = when(voice, "can the oil", seconds * 0.74)
  const L = tagAt(tall)
  const view = viewBetween(fit({ lon: 64, lat: 21, span: 50 }, tall, 72, 21), fit({ lon: 62, lat: 22, span: 46 }, tall, 70, 21), tween(t, [0, seconds], [0, 1], "inOut"))
  const coast = atlasPoint(view, W, H, 66, 21)
  const broke = tween(t, [reach, reach + 0.6], [0, 1], "inOut")
  return (
    <>
      <Sea W={W} H={H} x={0.4} y={0.55} colour="#3A2A12" />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.4 }]} />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="gulf" p={tween(t, [cheap + 1.0, reach], [0, 1], "inOut")} colour={INK.amber} width={tall ? 9 : 7} dim={1 - broke} />
        <Broken view={view} W={W} H={H} name="gulf" colour={INK.red} width={tall ? 9 : 7} p={broke} march={t * 26} />
      </Lines>
      <PriceTag c={c} left={coast.x - (tall ? 330 : 420)} top={coast.y - 90} width={tall ? 300 : 380} p={settle(t, cheap, 16) * (1 - tween(t, [reach - 0.5, reach], [0, 1], "in"))}>
        $ ?
      </PriceTag>
      <Tag c={c} t={t} from={0.3} to={cheap} left={L.left} top={L.top} size={L.size} small="For Indian refiners, the most">
        Important question
      </Tag>
      <Tag c={c} t={t} from={cheap + 0.1} to={reach} left={L.left} top={L.top} size={L.size} small="Was no longer just: where can we buy">
        Cheap oil?
      </Tag>
      <Tag c={c} t={t} from={reach + 0.1} to={seconds + 1} left={L.left} top={L.top} size={L.size} small="It was" colour={INK.red}>
        Can it reach us?
      </Tag>
    </>
  )
}
