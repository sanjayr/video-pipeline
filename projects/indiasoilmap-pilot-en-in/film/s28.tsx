import React from "react"

import { Atlas, mix, route, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { Broken, fit, INK, Lines, ROUTES, Sea, Tag, tagAt } from "./shared"

/**
 * s28, cargoes and schedules. Close on the strait: the lane is red dashes, and the tankers on it are no longer
 * evenly spaced or moving freely: they bunch on either side of the gap and creep. The caption changes once.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const schedules = when(voice, "Shipping schedules", seconds * 0.5)
  const L = tagAt(tall)
  const view = viewBetween(fit({ lon: 57.2, lat: 25.6, span: 17 }, tall, 56.6, 26), fit({ lon: 56.8, lat: 25.8, span: 14 }, tall, 56.5, 26), tween(t, [0, seconds], [0, 1], "inOut"))
  const lane = route(view, W, H, ROUTES.gulf)
  const waiting = [0.3, 0.36, 0.41, 0.445, 0.6, 0.66, 0.74, 0.86]
  return (
    <>
      <Sea W={W} H={H} x={0.5} y={0.5} />
      <Atlas c={c} W={W} H={H} view={view} />
      <Lines W={W} H={H}>
        <Broken view={view} W={W} H={H} name="gulf" colour={INK.red} width={tall ? 10 : 8} march={t * 8} />
        {waiting.map((share, i) => {
          const q = lane.at(share + Math.sin(t * 0.9 + i * 1.7) * 0.004 + t * 0.0015)
          return <rect key={i} x={q.x - 15} y={q.y - 7} width={30} height={14} rx={7} fill={mix(INK.red, "#FFFFFF", 0.85)} />
        })}
      </Lines>
      <Tag c={c} t={t} from={0.3} to={schedules} left={L.left} top={L.top} size={L.size} small="Uncertainty for">
        Cargoes
      </Tag>
      <Tag c={c} t={t} from={schedules + 0.1} to={seconds + 1} left={L.left} top={L.top} size={L.size} small="Changed">
        Shipping schedules
      </Tag>
    </>
  )
}
