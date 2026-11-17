import React from "react"

import { appear, tween, when, type SceneProps } from "../../src/kit"
import { INK, Sea, Tag, Tanker } from "./shared"

/**
 * s33, think about that. The tanker of the opening returns on the dark sea, already loaded, sailing; a second
 * one follows it in, because the figure is now more than two million a day. The caption is red.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const say = when(voice, "More than", seconds * 0.24)
  const leave = seconds - 0.45
  const L = tall ? { ship: { left: 40, top: 960, width: 960 }, tag: { left: 70, top: 320, size: 96 } } : { ship: { left: 520, top: 500, width: 1180 }, tag: { left: 110, top: 130, size: 116 } }
  const out = appear(t, 0, 0.6) * (1 - tween(t, [leave, seconds - 0.05], [0, 1], "in"))
  const sail = tween(t, [0, seconds], [-60, 60], "linear")
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: out }}>
      <Sea W={W} H={H} x={0.5} y={tall ? 0.58 : 0.66} />
      <Tanker c={c} left={L.ship.left - L.ship.width * 0.86 + sail * 1.5} top={L.ship.top - L.ship.width * 0.07} width={L.ship.width * 0.7} load={1} p={0.55 * appear(t, say + 0.4, 0.9)} />
      <Tanker c={c} left={L.ship.left + sail} top={L.ship.top} width={L.ship.width} load={1} p={1} />
      <Tag c={c} t={t} from={Math.max(0.3, say - 0.3)} to={seconds + 1} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="Barrels of Russian crude · every single day" colour={INK.red}>
        More than 2 million
      </Tag>
    </div>
  )
}
