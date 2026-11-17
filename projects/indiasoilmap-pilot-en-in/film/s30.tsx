import React from "react"

import { appear, Camera, tween, type SceneProps } from "../../src/kit"
import { Refinery, Sea, Tag } from "./shared"

/**
 * s30, the refiners again. The refinery of s17 stands complete on its warm ground, lit; the caption above it
 * asks the question the act turns on. The camera leans in; the scene leaves into the dark.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const leave = seconds - 0.4
  const L = tall ? { works: { left: 40, top: 900, width: 1000 }, tag: { left: 70, top: 300, size: 96 } } : { works: { left: 190, top: 290, width: 1540 }, tag: { left: 110, top: 96, size: 104 } }
  const out = appear(t, 0, 0.5) * (1 - tween(t, [leave, seconds - 0.05], [0, 1], "in"))
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: out }}>
      <Sea W={W} H={H} x={0.55} y={0.7} colour="#6B3A12" />
      <Camera t={t} seconds={seconds} W={W} H={H} amount={0.05} origin="60% 70%">
        <Refinery c={c} left={L.works.left} top={L.works.top} width={L.works.width} t={t + 10} from={0} />
      </Camera>
      <Tag c={c} t={t} from={0.4} to={seconds + 1} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="Indian refiners had to rethink">
        Where next?
      </Tag>
    </div>
  )
}
