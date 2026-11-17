import React from "react"

import { appear, Atlas, tween, viewBetween, type SceneProps } from "../../src/kit"
import { ActCard, fit, INK, Lines, Sea, Trail } from "./shared"

/**
 * s21, Act Two opens. Out of the dark of s20 the map returns, dim, on the Gulf and India with the amber line
 * between them; the act card stands over it and the camera drifts towards the strait the act is about.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const leave = seconds - 0.5
  const view = viewBetween(fit({ lon: 62, lat: 22, span: 62 }, tall, 66, 22), fit({ lon: 60, lat: 23, span: 52 }, tall, 64, 22), tween(t, [0, seconds], [0, 1], "inOut"))
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: 0.32 * appear(t, 0, 0.8) * (1 - tween(t, [leave, seconds - 0.05], [0, 1], "in")) }}>
        <Sea W={W} H={H} x={0.5} y={0.6} />
        <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.34 }]} />
        <Lines W={W} H={H}>
          <Trail view={view} W={W} H={H} name="gulf" p={1} colour={INK.amber} width={6} />
        </Lines>
      </div>
      <ActCard c={c} t={t} from={0.3} to={leave + 0.2} W={W} H={H} tall={tall} act="Act two">
        {tall ? "The strait" : "The strait that changed the sums"}
      </ActCard>
    </>
  )
}
