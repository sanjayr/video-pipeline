import React from "react"

import { tween, when, type SceneProps } from "../../src/kit"
import { Card, INK, Scales, Tag } from "./shared"

/**
 * s39, why the reversal matters. A card says it does. Then a pair of scales: the Gulf in one pan, Russia in the
 * other. It tips towards Russia, then back towards the Gulf, and goes on moving slowly: never settling on one
 * side. The caption says first what India was not doing, then what it was.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const not = when(voice, "India was not", seconds * 0.2)
  const was = when(voice, "It was constantly", seconds * 0.62)
  const leave = seconds - 0.45
  const L = tall ? { tag: { left: 70, top: 1010, size: 72 }, scales: { top: 430, width: 860 } } : { tag: { left: 110, top: 742, size: 88 }, scales: { top: 130, width: 900 } }
  const out = 1 - tween(t, [leave, seconds - 0.05], [0, 1], "in")
  const swing = t < not ? 0 : 9 * Math.sin((t - not) * 1.15) * Math.min(1, (t - not) / 0.8)
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: out }}>
      <Card c={c} t={t} from={0.2} to={not - 0.1} W={W} top={tall ? 760 : 430} size={tall ? 96 : 120} under="Matters">
        This reversal
      </Card>
      <Scales c={c} cx={W / 2} top={L.scales.top} width={L.scales.width} tilt={swing} p={tween(t, [not - 0.1, not + 0.6], [0, 1], "out")} left={[INK.amber, "GULF"]} right={[INK.red, "RUSSIA"]} />
      <Tag c={c} t={t} from={not + 0.2} to={was} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="India was">
        Not permanently replacing
      </Tag>
      <Tag c={c} t={t} from={was + 0.1} to={seconds + 1} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="India was" colour={INK.amber}>
        Constantly adjusting
      </Tag>
    </div>
  )
}
