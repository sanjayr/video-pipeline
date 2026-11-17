import React from "react"

import { appear, Atlas, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { Broken, fit, INK, Lines, Sea, Ships, Tag, tagAt, Trail } from "./shared"

/**
 * s35, the picture changes again. The Gulf, its lane still red dashes, the map dim. When recovery is named the
 * dashes close up into the solid amber line, the Gulf states light in amber one after another, and tankers
 * start to move through the strait again.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const back = when(voice, "Middle Eastern", seconds * 0.55)
  const L = tagAt(tall)
  const view = viewBetween(fit({ lon: 58, lat: 24.5, span: 40 }, tall, 56, 25.5), fit({ lon: 54, lat: 26, span: 28 }, tall, 54, 26), tween(t, [0, seconds], [0, 1], "inOut"))
  const mend = tween(t, [back, back + 1.0], [0, 1], "inOut")
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: appear(t, 0, 0.6) }}>
      <Sea W={W} H={H} x={0.5} y={0.5} />
      <Atlas c={c} W={W} H={H} view={view} lit={["SAU", "IRQ", "KWT", "QAT", "ARE"].map((code, i) => ({ code, colour: INK.amber, p: appear(t, back + 0.2 + i * 0.18, 0.7), fill: 0.26 }))} />
      <Lines W={W} H={H}>
        <Broken view={view} W={W} H={H} name="gulf" colour={INK.red} width={tall ? 9 : 7} p={1 - mend} march={t * 8} />
        <Trail view={view} W={W} H={H} name="gulf" p={1} colour={INK.amber} width={tall ? 9 : 7} dim={mend} />
        <Ships view={view} W={W} H={H} name="gulf" t={t} from={back + 0.8} colour={INK.amber} count={5} speed={0.11} />
      </Lines>
      <Tag c={c} t={t} from={0.4} to={back} left={L.left} top={L.top} size={L.size} small="But then the picture began">
        Changing again
      </Tag>
      <Tag c={c} t={t} from={back + 0.1} to={seconds + 1} left={L.left} top={L.top} size={L.size} small="Middle Eastern" colour={INK.amber}>
        Supplies recovering
      </Tag>
    </div>
  )
}
