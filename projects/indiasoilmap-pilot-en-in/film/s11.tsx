import React from "react"

import { appear, Atlas, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { fit, INK, Lines, Sea, Ships, Tag, Trail } from "./shared"

/**
 * s11, the old map. The Gulf suppliers light up in amber one by one as they are named, the amber line runs from
 * the head of the Gulf through the strait to India, and tankers keep travelling it. The caption grows a name at
 * a time.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const names: [string, string, string, number][] = [
    ["IRQ", "Iraq", "Iraq", 0.04],
    ["SAU", "Saudi", "Saudi", 0.18],
    ["ARE", "UAE", "United", 0.36],
    ["KWT", "Kuwait", "Kuwait", 0.58],
  ]
  const at = names.map(([, , spoken, share]) => when(voice, spoken, seconds * share))
  const L = tall ? { tag: { left: 70, top: 1010, size: 80 } } : { tag: { left: 110, top: 742, size: 92 } }
  const view = viewBetween(fit({ lon: 60, lat: 23, span: 50 }, tall, 64, 22), fit({ lon: 58, lat: 24, span: 44 }, tall, 62, 23), tween(t, [0, seconds], [0, 1], "inOut"))
  const shownNames = names.filter((_, i) => t >= at[i] - 0.1)
  return (
    <>
      <Sea W={W} H={H} x={0.5} y={0.6} />
      <Atlas
        c={c}
        W={W}
        H={H}
        view={view}
        lit={[{ code: "IND", colour: INK.amber, fill: 0.34 }, ...names.map(([code], i) => ({ code, colour: INK.amber, p: appear(t, at[i] - 0.2, 0.6), fill: 0.22 }))]}
      />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="gulf" p={tween(t, [0.3, 2.6], [0, 1], "inOut")} colour={INK.amber} width={tall ? 9 : 7} />
        <Ships view={view} W={W} H={H} name="gulf" t={t} from={2.6} colour={INK.amber} count={4} speed={0.13} />
      </Lines>
      <Tag c={c} t={t} from={0.3} to={seconds + 1} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="India's big suppliers" colour={INK.amber}>
        {shownNames.map(([, shown]) => shown).join(" · ") || " "}
      </Tag>
    </>
  )
}
