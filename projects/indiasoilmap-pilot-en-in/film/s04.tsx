import React from "react"

import { appear, Atlas, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { fit, INK, Lines, Note, Sea, Tag, Trail } from "./shared"

/**
 * s04, the Atlantic. The line changes colour and side of the world: teal from Guyana, round the Cape to India;
 * then Brazil and Angola light up and send their own; then Venezuela, in purple. Each country lights as it is
 * named and its line starts from it. The caption changes in place three times.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const guyana = when(voice, "Guyana", seconds * 0.16)
  const brazil = when(voice, "Brazil", seconds * 0.42)
  const angola = when(voice, "Angola", seconds * 0.52)
  const venezuela = Math.min(when(voice, "Washington", seconds * 0.64), seconds - 3)
  const L = tall ? { tag: { left: 70, top: 1010, size: 92 } } : { tag: { left: 110, top: 742, size: 92 } }
  const view = viewBetween(fit({ lon: 8, lat: 1, span: 166 }, tall, -12, -6), fit({ lon: 10, lat: 1, span: 158 }, tall, -8, -6), tween(t, [0, seconds], [0, 1], "inOut"))
  const run = (from: number, length = 3.2) => tween(t, [from, from + length], [0, 1], "inOut")
  return (
    <>
      <Sea W={W} H={H} x={0.36} y={0.55} />
      <Atlas
        c={c}
        W={W}
        H={H}
        view={view}
        lit={[
          { code: "IND", colour: INK.amber },
          { code: "GUY", colour: INK.teal, p: appear(t, guyana - 0.5, 0.7), fill: 0.5 },
          { code: "BRA", colour: INK.teal, p: appear(t, brazil - 0.3, 0.7) },
          { code: "AGO", colour: INK.teal, p: appear(t, angola - 0.3, 0.7) },
          { code: "VEN", colour: INK.purple, p: appear(t, venezuela, 0.7), fill: 0.45 },
        ]}
      />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="guyana" p={run(guyana - 0.2)} colour={INK.teal} />
        <Trail view={view} W={W} H={H} name="brazil" p={run(brazil)} colour={INK.teal} />
        <Trail view={view} W={W} H={H} name="angola" p={run(angola, 2.6)} colour={INK.teal} />
        <Trail view={view} W={W} H={H} name="venezuela" p={run(venezuela + 0.3, 2.8)} colour={INK.purple} />
      </Lines>
      <Tag c={c} t={t} from={Math.max(0.2, guyana - 0.6)} to={brazil - 0.1} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="Another tanker arrives from">
        Guyana
      </Tag>
      <Tag c={c} t={t} from={brazil} to={venezuela - 0.1} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="And more from">
        Brazil · Angola
      </Tag>
      <Tag c={c} t={t} from={venezuela + 0.1} to={seconds + 1} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="Washington wants India to buy more from" colour={INK.purple}>
        Venezuela
      </Tag>
      <Note c={c} W={W} H={H} tall={tall} p={appear(t, 1.2, 0.6)} />
    </>
  )
}
