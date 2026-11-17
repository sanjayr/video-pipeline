import React from "react"

import { alpha, appear, Atlas, atlasPoint, tween, viewBetween, type SceneProps } from "../../src/kit"
import { fit, INK, Lines, Sea, Tag, Trail } from "./shared"

/**
 * s20, the warning that ends the act. The camera leaves the red lines and closes in on the amber one, down to
 * the narrow strait it must pass. A red ring closes round the strait and holds. The caption is red. The scene
 * leaves into the dark for the next act.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const leave = seconds - 0.5
  const L = tall ? { tag: { left: 70, top: 1010, size: 92 } } : { tag: { left: 110, top: 742, size: 100 } }
  const view = viewBetween(fit({ lon: 47, lat: 33, span: 80 }, tall, 60, 28), fit({ lon: 57, lat: 25.5, span: 22 }, tall, 57, 25.5), tween(t, [0.2, Math.min(seconds - 1, 4.2)], [0, 1], "inOut"))
  const strait = atlasPoint(view, W, H, 56.4, 26.5)
  const ring = appear(t, 1.6, 0.9)
  const out = 1 - tween(t, [leave, seconds - 0.05], [0, 1], "in")
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: out }}>
      <Sea W={W} H={H} x={0.5} y={0.5} colour="#3A2A12" />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.34 }]} />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="russia" p={1} colour={INK.red} width={5} dim={0.5} />
        <Trail view={view} W={W} H={H} name="gulf" p={1} colour={INK.amber} width={tall ? 9 : 7} />
        <circle cx={strait.x} cy={strait.y} r={(tall ? 90 : 76) * (2.2 - 1.2 * ring)} fill={alpha(INK.red, 0.12 * ring)} stroke={alpha(INK.red, ring)} strokeWidth={5} />
      </Lines>
      <Tag c={c} t={t} from={0.8} to={seconds + 1} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="But" colour={INK.red}>
        The next shock
      </Tag>
    </div>
  )
}
