import React from "react"

import { alpha, appear, Atlas, between, Rise, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { caps, fit, INK, Lines, Note, Sea, Ships, Tag, Trail } from "./shared"

/**
 * s18, the flood. Two red lines run from Russia to India, one from the Baltic and one from the Black Sea, and
 * tankers travel both without a break. When the voice returns to the figure, it comes back in a corner with an
 * arrow, and the arrow lands on its new value: number one.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const was = when(voice, "A country", seconds * 0.4)
  const now = when(voice, "biggest", seconds * 0.82)
  const L = tall
    ? { tag: { left: 70, top: 1010, size: 80 }, panel: { left: 70, top: 300, size: 100 } }
    : { tag: { left: 110, top: 742, size: 92 }, panel: { left: 1170, top: 130, size: 104 } }
  const view = viewBetween(fit({ lon: 40, lat: 36, span: 96 }, tall, 56, 30), fit({ lon: 43, lat: 35, span: 88 }, tall, 58, 30), tween(t, [0, seconds], [0, 1], "inOut"))
  const small: React.CSSProperties = { fontFamily: c.look.mono, fontSize: 22, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase", whiteSpace: "nowrap" }
  return (
    <>
      <Sea W={W} H={H} x={0.6} y={0.6} />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.34 }, { code: "RUS", colour: INK.red, fill: 0.12, p: appear(t, 0.2, 1) }]} />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="russia" p={tween(t, [0.2, 2.4], [0, 1], "inOut")} colour={INK.red} width={tall ? 8 : 6} />
        <Trail view={view} W={W} H={H} name="blacksea" p={tween(t, [0.6, 2.6], [0, 1], "inOut")} colour={INK.red} width={tall ? 8 : 6} />
        <Ships view={view} W={W} H={H} name="russia" t={t} from={2.2} colour={INK.red} count={7} speed={0.05} />
        <Ships view={view} W={W} H={H} name="blacksea" t={t} from={2.5} colour={INK.red} count={6} speed={0.06} />
      </Lines>
      <Tag c={c} t={t} from={0.5} to={was} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="They began buying">
        Enormous quantities
      </Tag>
      <div style={{ position: "absolute", left: L.panel.left, top: L.panel.top, padding: "26px 34px 30px", background: alpha(c.bg, 0.82 * appear(t, was, 0.5)), borderRadius: 8 }}>
        <div style={{ ...small, color: alpha(INK.amber, 0.9), marginBottom: 12, opacity: appear(t, was, 0.5) }}>Russia as a crude supplier to India</div>
        <div style={{ ...caps(c, L.panel.size), display: "flex", alignItems: "baseline", gap: 26 }}>
          <span style={{ color: c.text }}>
            <Rise p={between(t, was + 0.2, seconds + 1)}>0.2%</Rise>
          </span>
          <span style={{ color: alpha(c.text, 0.6), opacity: appear(t, was + 0.8, 0.5) }}>→</span>
          <span style={{ color: INK.red }}>
            <Rise p={between(t, now, seconds + 1)}>No. 1</Rise>
          </span>
        </div>
      </div>
      <Note c={c} W={W} H={H} tall={tall} p={appear(t, 1.2, 0.6)}>Illustrative routes · ships not to scale</Note>
    </>
  )
}
