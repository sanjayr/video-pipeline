import React from "react"

import { Atlas, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { fit, INK, Lines, Sea, Tag, Trail } from "./shared"

/**
 * s06, the reshuffle. The camera pulls back until every line of the film is on one map: red from Russia, amber
 * from the Gulf, teal from the Atlantic, purple from Venezuela, all growing at once towards India. The caption
 * turns amber when India is named: caught in the middle.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const middle = when(voice, "India", seconds * 0.62)
  const L = tall ? { tag: { left: 70, top: 1010, size: 86 } } : { tag: { left: 110, top: 742, size: 92 } }
  const view = viewBetween(fit({ lon: 30, lat: 15, span: 176 }, tall, 52, 14), fit({ lon: 36, lat: 16, span: 158 }, tall, 58, 16), tween(t, [0, seconds], [0, 1], "inOut"))
  const lines: [string, string][] = [["russia", INK.red], ["gulf", INK.amber], ["guyana", INK.teal], ["angola", INK.teal], ["brazil", INK.teal], ["venezuela", INK.purple]]
  return (
    <>
      <Sea W={W} H={H} x={0.68} y={0.48} />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: tween(t, [middle, middle + 0.8], [0.3, 0.55], "inOut") }]} />
      <Lines W={W} H={H}>
        {lines.map(([name, colour], i) => (
          <Trail key={name} view={view} W={W} H={H} name={name} p={tween(t, [0.2 + i * 0.3, 0.2 + i * 0.3 + Math.min(3.4, seconds * 0.5)], [0, 1], "inOut")} colour={colour} width={tall ? 7 : 6} />
        ))}
      </Lines>
      <Tag c={c} t={t} from={0.3} to={middle} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="Or something much bigger">
        A reshuffling of the oil trade
      </Tag>
      <Tag c={c} t={t} from={middle + 0.1} to={seconds + 1} left={L.tag.left} top={L.tag.top} size={L.tag.size} colour={INK.amber}>
        India, caught in the middle
      </Tag>
    </>
  )
}
