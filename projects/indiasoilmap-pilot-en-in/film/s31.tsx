import React from "react"

import { appear, Atlas, tween, viewBetween, type SceneProps } from "../../src/kit"
import { fit, INK, Lines, Note, Sea, Ships, Tag, tagAt, Trail } from "./shared"

/**
 * s31, Russia again. The two red lanes of Act One draw back in from Russia to India, faster than before, and
 * fill with tankers. The caption is red. The map stays for the chart of s32.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const L = tagAt(tall, 104)
  const view = viewBetween(fit({ lon: 40, lat: 37, span: 96 }, tall, 56, 30), fit({ lon: 43, lat: 35, span: 88 }, tall, 58, 30), tween(t, [0, seconds], [0, 1], "inOut"))
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: appear(t, 0, 0.6) }}>
      <Sea W={W} H={H} x={0.6} y={0.6} />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.34 }, { code: "RUS", colour: INK.red, fill: 0.14, p: appear(t, 0.2, 0.8) }]} />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="russia" p={tween(t, [0.2, 1.9], [0, 1], "inOut")} colour={INK.red} width={tall ? 8 : 6} />
        <Trail view={view} W={W} H={H} name="blacksea" p={tween(t, [0.4, 2.0], [0, 1], "inOut")} colour={INK.red} width={tall ? 8 : 6} />
        <Ships view={view} W={W} H={H} name="russia" t={t} from={1.8} colour={INK.red} count={8} speed={0.05} />
        <Ships view={view} W={W} H={H} name="blacksea" t={t} from={2.0} colour={INK.red} count={7} speed={0.06} />
      </Lines>
      <Tag c={c} t={t} from={0.4} to={seconds + 1} left={L.left} top={L.top} size={L.size} small="Became even more important" colour={INK.red}>
        Russia
      </Tag>
      <Note c={c} W={W} H={H} tall={tall} p={appear(t, 1, 0.6)}>Illustrative routes · ships not to scale</Note>
    </div>
  )
}
