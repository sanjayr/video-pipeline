import React from "react"

import { alpha, appear, Atlas, atlasPoint, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { fit, INK, Lines, Place, Sea, Tag, tagAt, Trail } from "./shared"

/**
 * s24, the strait. The camera closes in from the Gulf of Oman until the narrow water between Iran and Oman fills
 * the frame. A ring lands on it and its name stands beside the ring; the two shores are named. Then the caption
 * says what it is: a chokepoint.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const between2 = when(voice, "between Iran", seconds * 0.22)
  const choke = when(voice, "It is one", seconds * 0.68)
  const L = tagAt(tall)
  const view = viewBetween(fit({ lon: 62, lat: 22, span: 46 }, tall, 60, 24), fit({ lon: 56.2, lat: 25.6, span: 15 }, tall, 56.4, 26), tween(t, [0.2, Math.min(4.2, seconds * 0.5)], [0, 1], "inOut"))
  const strait = atlasPoint(view, W, H, 56.45, 26.55)
  const ring = appear(t, 1.2, 0.8)
  return (
    <>
      <Sea W={W} H={H} x={0.5} y={0.5} />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.34 }, { code: "IRN", colour: alpha(c.text, 0.7), fill: 0.12, p: appear(t, between2, 0.6) }, { code: "OMN", colour: alpha(c.text, 0.7), fill: 0.12, p: appear(t, between2 + 0.4, 0.6) }]} />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="gulf" p={1} colour={INK.amber} width={tall ? 10 : 8} />
        <circle cx={strait.x} cy={strait.y} r={(tall ? 70 : 62) * (2 - ring)} fill="none" stroke={alpha(c.text, 0.9 * ring)} strokeWidth={4} />
      </Lines>
      <div style={{ position: "absolute", left: strait.x + (tall ? -150 : 84), top: strait.y - (tall ? 190 : 46), fontFamily: c.look.mono, fontSize: tall ? 30 : 28, fontWeight: 600, letterSpacing: "0.2em", lineHeight: 1.35, textTransform: "uppercase", color: c.text, opacity: appear(t, 1.6, 0.6), textShadow: `0 0 16px ${c.bg}` }}>
        <span style={{ fontSize: "0.7em", color: alpha(c.text, 0.7) }}>Strait of</span>
        <br />
        Hormuz
      </div>
      <Place c={c} view={view} W={W} H={H} at={[57.6, 28.6]} p={appear(t, between2, 0.6)}>Iran</Place>
      <Place c={c} view={view} W={W} H={H} at={[58.3, 23.1]} p={appear(t, between2 + 0.4, 0.6)}>Oman</Place>
      <Tag c={c} t={t} from={choke} to={seconds + 1} left={L.left} top={L.top} size={L.size} small="One of the world's most important">
        Energy chokepoints
      </Tag>
    </>
  )
}
