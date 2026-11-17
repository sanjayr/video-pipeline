import React from "react"

import { alpha, appear, arc, Atlas, atlasPoint, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { Dot, fit, INK, Lines, Sea, Tag } from "./shared"

/**
 * s08, the paradox. Every supplier named so far lands on the map as a teal dot and reaches a line out to India:
 * more suppliers than ever. Then one red dot lands on the strait every Gulf cargo must pass, the lines dim, and
 * the caption turns red: still exposed.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const exposed = when(voice, "still", seconds * 0.62)
  const india: [number, number] = [72.5, 21]
  const from: [number, number][] = [[37.8, 44.7], [47.8, 30.4], [50.2, 26.6], [54.4, 24.4], [13.2, -8.8], [-43.2, -22.9], [-58.2, 6.8], [-64.7, 10.2]]
  const L = tall ? { tag: { left: 70, top: 1010, size: 80 } } : { tag: { left: 110, top: 742, size: 92 } }
  const view = viewBetween(fit({ lon: 8, lat: 10, span: 168 }, tall, 40, 14), fit({ lon: 14, lat: 11, span: 152 }, tall, 46, 16), tween(t, [0, seconds], [0, 1], "inOut"))
  const calm = tween(t, [exposed, exposed + 0.7], [1, 0.3], "inOut")
  const home = atlasPoint(view, W, H, india[0], india[1])
  return (
    <>
      <Sea W={W} H={H} x={0.7} y={0.45} />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.4 }]} />
      <Lines W={W} H={H}>
        {from.map((place, i) => {
          const start = 0.4 + i * 0.28
          const p = tween(t, [start + 0.2, start + 1.5], [0, 1], "inOut")
          const a = atlasPoint(view, W, H, place[0], place[1])
          return (
            <React.Fragment key={i}>
              {p > 0.001 ? <path d={arc(a, home, a.x < home.x - W * 0.3 ? 0.16 : 0.26).d} fill="none" stroke={alpha(INK.teal, 0.8 * calm)} strokeWidth={tall ? 6 : 5} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} /> : null}
              <Dot view={view} W={W} H={H} at={place} p={appear(t, start, 0.45)} colour={INK.teal} r={tall ? 13 : 11} />
            </React.Fragment>
          )
        })}
        <Dot view={view} W={W} H={H} at={[56.4, 26.5]} p={appear(t, exposed, 0.5)} colour={INK.red} r={tall ? 20 : 17} />
      </Lines>
      <Tag c={c} t={t} from={0.4} to={exposed} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="The surprising part" colour={INK.teal}>
        More suppliers than ever
      </Tag>
      <Tag c={c} t={t} from={exposed + 0.1} to={seconds + 1} left={L.tag.left} top={L.tag.top} size={L.tag.size} colour={INK.red}>
        …and still dangerously exposed
      </Tag>
    </>
  )
}
