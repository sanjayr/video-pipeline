import React from "react"

import { appear, Atlas, tween, viewBetween, type SceneProps } from "../../src/kit"
import { fit, INK, Sea, Tag } from "./shared"

/**
 * s15, the sanctions. The camera pulls back from Ukraine over Europe. Western countries light up in the cold
 * blue, spreading outwards from Ukraine's border, until a wall of blue faces Russia in red.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const cold = "#7FB2D9"
  const west = ["POL", "SVK", "HUN", "ROU", "LTU", "LVA", "EST", "CZE", "DEU", "AUT", "FIN", "SWE", "DNK", "NLD", "BEL", "ITA", "FRA", "NOR", "GBR", "IRL", "ESP", "PRT", "GRC", "BGR"]
  const L = tall ? { tag: { left: 70, top: 1010, size: 92 } } : { tag: { left: 110, top: 742, size: 100 } }
  const view = viewBetween(fit({ lon: 30, lat: 46, span: 44 }, tall, 32, 47), fit({ lon: 7, lat: 51, span: 78 }, tall, 18, 52), tween(t, [0, Math.min(seconds, 3.4)], [0, 1], "inOut"))
  return (
    <>
      <Sea W={W} H={H} x={0.4} y={0.5} />
      <Atlas
        c={c}
        W={W}
        H={H}
        view={view}
        lit={[
          { code: "RUS", colour: INK.red, fill: 0.16 },
          { code: "UKR", colour: cold, fill: 0.5 },
          ...west.map((code, i) => ({ code, colour: cold, p: appear(t, 0.4 + i * 0.09, 0.6), fill: 0.26 })),
        ]}
      />
      <Tag c={c} t={t} from={0.5} to={seconds + 1} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="Western governments imposed" colour={cold}>
        Sanctions
      </Tag>
    </>
  )
}
