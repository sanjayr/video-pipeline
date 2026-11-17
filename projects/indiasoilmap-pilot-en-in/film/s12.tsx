import React from "react"

import { alpha, appear, Atlas, tween, viewBetween, type SceneProps } from "../../src/kit"
import { fit, INK, Lines, Sea, Tag, Trail } from "./shared"

/**
 * s12, Russia then. The camera pulls back from the Gulf until Russia fills the top of the frame, lit only in a
 * faint grey: large, and beside the point. The amber Gulf line stays bright; the caption is grey too.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const L = tall ? { tag: { left: 70, top: 1010, size: 80 } } : { tag: { left: 110, top: 742, size: 92 } }
  const view = viewBetween(fit({ lon: 58, lat: 24, span: 44 }, tall, 62, 23), fit({ lon: 56, lat: 43, span: 128 }, tall, 70, 40), tween(t, [0, Math.min(seconds, 3.2)], [0, 1], "inOut"))
  const grey = alpha(c.text, 0.55)
  return (
    <>
      <Sea W={W} H={H} x={0.5} y={0.7} />
      <Atlas
        c={c}
        W={W}
        H={H}
        view={view}
        lit={[
          { code: "IND", colour: INK.amber, fill: 0.34 },
          ...["IRQ", "SAU", "ARE", "KWT"].map((code) => ({ code, colour: INK.amber, fill: 0.22, p: tween(t, [0.4, 2.4], [1, 0.3], "inOut") })),
          { code: "RUS", colour: grey, p: appear(t, 0.8, 1.2), fill: 0.16 },
        ]}
      />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="gulf" p={1} colour={INK.amber} width={tall ? 8 : 6} />
      </Lines>
      <Tag c={c} t={t} from={1.0} to={seconds + 1} left={L.tag.left} top={L.tag.top} size={L.tag.size} colour={grey}>
        Russia: almost irrelevant
      </Tag>
    </>
  )
}
