import React from "react"

import { Atlas, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { fit, INK, Lines, Note, Sea, Ships, Tag, tagAt, Trail } from "./shared"

/**
 * s26, India's exposure. The camera pulls back from the Gulf until India stands at the right, lit, with the
 * amber line running into its coast and tankers on it. The caption, in amber, says India is exposed; then says
 * why: its crude passes through or starts in the Gulf.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const why = when(voice, "A large share", seconds * 0.36)
  const L = tagAt(tall)
  const view = viewBetween(fit({ lon: 51.5, lat: 26.6, span: 24 }, tall, 52, 26.6), fit({ lon: 61, lat: 22.5, span: 48 }, tall, 66, 22), tween(t, [0, 2.6], [0, 1], "inOut"))
  return (
    <>
      <Sea W={W} H={H} x={0.5} y={0.6} />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: tween(t, [0.4, 1.6], [0.3, 0.5], "inOut") }]} />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="gulf" p={1} colour={INK.amber} width={tall ? 9 : 7} />
        <Ships view={view} W={W} H={H} name="gulf" t={t + 10} from={0} colour={INK.amber} count={5} speed={0.1} />
      </Lines>
      <Tag c={c} t={t} from={0.5} to={why} left={L.left} top={L.top} size={L.size} small="And India is" colour={INK.amber}>
        Particularly exposed
      </Tag>
      <Tag c={c} t={t} from={why + 0.1} to={seconds + 1} left={L.left} top={L.top} size={L.size} small="Much of its crude passes through or starts in" colour={INK.amber}>
        The Gulf
      </Tag>
      <Note c={c} W={W} H={H} tall={tall} p={1}>Illustrative route</Note>
    </>
  )
}
