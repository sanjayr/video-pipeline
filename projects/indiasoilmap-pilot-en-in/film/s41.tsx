import React from "react"

import { Atlas, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { Card, fit, INK, Lines, Sea, Trail } from "./shared"

/**
 * s41, the hand-over. The map of Russia's lane and the Gulf's, dimmed, while the camera drifts away from both,
 * westwards. Over it, in the centre, two words that turn the film towards the Atlantic. It leaves into the dark.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const turn = when(voice, "something else", seconds * 0.55)
  const leave = seconds - 0.5
  const view = viewBetween(fit({ lon: 56, lat: 24, span: 96 }, tall, 62, 22), fit({ lon: 30, lat: 16, span: 130 }, tall, 40, 16), tween(t, [0, seconds], [0, 1], "inOut"))
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: 1 - tween(t, [leave, seconds - 0.05], [0, 1], "in") }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: tween(t, [0, 1.4], [1, 0.38], "inOut") }}>
        <Sea W={W} H={H} x={0.4} y={0.55} />
        <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.4 }]} />
        <Lines W={W} H={H}>
          <Trail view={view} W={W} H={H} name="russia" p={1} colour={INK.red} width={6} />
          <Trail view={view} W={W} H={H} name="gulf" p={1} colour={INK.amber} width={6} />
        </Lines>
      </div>
      <Card c={c} t={t} from={Math.max(0.6, turn - 0.2)} to={leave + 0.2} W={W} top={tall ? 760 : 440} size={tall ? 110 : 140} under="Was happening">
        Something else
      </Card>
    </div>
  )
}
