import React from "react"

import { Atlas, between, Rise, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { caps, fit, INK, Lines, Sea, Trail } from "./shared"

/**
 * s05, the questions. The camera has closed in on India, lit in amber, with the lines from the Gulf and from
 * Russia arriving at its coast. Three questions take the same place one after another: white, then amber as the
 * Gulf line brightens, then red as the Russian line does.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const second = when(voice, "Is India", seconds * 0.3)
  const third = when(voice, "Is Russia", seconds * 0.64)
  const L = tall ? { left: 70, top: 420, size: 72 } : { left: 110, top: 430, size: 88 }
  const view = viewBetween(fit({ lon: 48, lat: 21, span: 92 }, tall, 76, 20), fit({ lon: 50, lat: 21, span: 84 }, tall, 77, 20), tween(t, [0, seconds], [0, 1], "inOut"))
  const asks: { from: number; to: number; colour: string; lines: string[] }[] = [
    { from: 0.3, to: second, colour: c.text, lines: ["So what is really going on?"] },
    { from: second + 0.1, to: third, colour: INK.amber, lines: ["Is India leaving the", "Middle East behind?"] },
    { from: third + 0.1, to: seconds + 1, colour: INK.red, lines: ["Is Russia losing its hold?"] },
  ]
  return (
    <>
      <Sea W={W} H={H} x={0.7} y={0.5} colour="#3A2A12" />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.34 }]} />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="russia" p={1} colour={INK.red} width={5} dim={tween(t, [third, third + 0.8], [0.4, 1], "inOut")} />
        <Trail view={view} W={W} H={H} name="gulf" p={1} colour={INK.amber} width={5} dim={tween(t, [second, second + 0.8], [0.3, 1], "inOut") * tween(t, [third, third + 0.6], [1, 0.4], "inOut")} />
      </Lines>
      {asks.map((ask, i) =>
        ask.lines.map((text, n) => (
          <div key={`${i}-${n}`} style={{ ...caps(c, L.size), position: "absolute", left: L.left, top: L.top + n * L.size * 1.14, color: ask.colour }}>
            <Rise p={between(t, ask.from + n * 0.1, ask.to)}>{text}</Rise>
          </div>
        )),
      )}
    </>
  )
}
