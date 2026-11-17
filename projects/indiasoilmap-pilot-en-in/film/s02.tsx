import React from "react"

import { appear, Atlas, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { along, Dot, fit, INK, Lines, Note, Sea, Tag, Trail } from "./shared"

/**
 * s02, Russia to India. The red line leaves a Russian port and the camera travels with its tip: round Europe,
 * through Suez, down the Red Sea and across the Arabian Sea. India lights up in amber as the line arrives.
 * The map stays for the cut to s03.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const arrive = when(voice, "India", seconds * 0.74)
  const sail = tween(t, [0.3, Math.max(arrive + 0.6, seconds - 1.3)], [0, 1], "inOut")
  const L = tall ? { tag: { left: 70, top: 1010, size: 92 }, span: [40, 46] } : { tag: { left: 110, top: 742, size: 92 }, span: [62, 74] }
  const [lon, lat] = along("russia", sail)
  const settle = tween(sail, [0.72, 1], [0, 1], "inOut")
  const end = fit({ lon: 56, lat: 26, span: 74 }, tall, 66, 22)
  const view = viewBetween({ lon: lon + (tall ? 0 : 6), lat: lat - 2, span: L.span[0] }, { ...end, span: L.span[1] }, settle)
  const fade = appear(t, 0, 0.7)
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: fade }}>
      <Sea W={W} H={H} x={0.62} y={0.5} />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, p: appear(t, arrive - 0.4, 1.0) }]} />
      <Lines W={W} H={H}>
        <Dot view={view} W={W} H={H} at={[28.7, 60.3]} p={appear(t, 0.15, 0.5)} colour={INK.red} />
        <Trail view={view} W={W} H={H} name="russia" p={sail} colour={INK.red} width={tall ? 8 : 6} />
      </Lines>
      <Tag c={c} t={t} from={0.5} to={seconds + 1} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="A Russian port · an Indian refinery">
        Russia <span style={{ opacity: 0.6 }}>→</span> India
      </Tag>
      <Note c={c} W={W} H={H} tall={tall} p={appear(t, 1.2, 0.6)}>Illustrative route</Note>
    </div>
  )
}
