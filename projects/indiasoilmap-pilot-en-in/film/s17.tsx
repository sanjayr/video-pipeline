import React from "react"

import { appear, Camera, tween, type SceneProps } from "../../src/kit"
import { Refinery, Sea, Tag } from "./shared"

/**
 * s17, the refiners. A refinery builds itself on a warm ground: tanks, then columns one after another, then the
 * flare lights. The caption sits above it. The camera leans in; the scene leaves into the dark.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const leave = seconds - 0.4
  const L = tall ? { works: { left: 40, top: 900, width: 1000 }, tag: { left: 70, top: 330, size: 80 } } : { works: { left: 190, top: 290, width: 1540 }, tag: { left: 110, top: 110, size: 88 } }
  const out = appear(t, 0, 0.5) * (1 - tween(t, [leave, seconds - 0.05], [0, 1], "in"))
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: out }}>
      <Sea W={W} H={H} x={0.55} y={0.7} colour="#6B3A12" />
      <Camera t={t} seconds={seconds} W={W} H={H} amount={0.05} origin="60% 70%">
        <Refinery c={c} left={L.works.left} top={L.works.top} width={L.works.width} t={t} from={0.2} />
      </Camera>
      <Tag c={c} t={t} from={0.5} to={seconds + 1} left={L.tag.left} top={L.tag.top} size={L.tag.size}>
        Indian refiners saw the opportunity
      </Tag>
    </div>
  )
}
