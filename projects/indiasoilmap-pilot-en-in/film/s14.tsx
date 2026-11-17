import React from "react"

import { alpha, appear, Atlas, between, Rise, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { caps, fit, INK, Sea, Tag } from "./shared"

/**
 * s14, the turn. The date stands alone on the dark, large; under it, in amber, what it did. When the invasion is
 * named the date leaves and the map comes up on Ukraine, lit in a cold blue with Russia beside it in red.
 * The map stays for s15.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const invaded = when(voice, "Russia invaded", seconds * 0.58)
  const cold = "#7FB2D9"
  const L = tall ? { date: { top: 700, size: 130 }, tag: { left: 70, top: 1010, size: 80 } } : { date: { top: 380, size: 170 }, tag: { left: 110, top: 742, size: 92 } }
  const view = viewBetween(fit({ lon: 31, lat: 46.5, span: 52 }, tall, 32, 47), fit({ lon: 30, lat: 46, span: 44 }, tall, 32, 47), tween(t, [invaded, seconds], [0, 1], "inOut"))
  const row: React.CSSProperties = { position: "absolute", left: 0, width: W, textAlign: "center" }
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: appear(t, invaded - 0.1, 0.8) }}>
        <Sea W={W} H={H} x={0.45} y={0.6} />
        <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "RUS", colour: INK.red, fill: 0.16, p: appear(t, invaded + 0.3, 0.8) }, { code: "UKR", colour: cold, fill: 0.5, p: appear(t, invaded, 0.7) }]} />
      </div>
      <div style={{ ...row, ...caps(c, L.date.size), top: L.date.top, color: c.text }}>
        <Rise p={between(t, 0.2, invaded)}>February 2022</Rise>
      </div>
      <div style={{ ...row, ...caps(c, L.date.size * 0.3), top: L.date.top + L.date.size * 1.2, color: alpha(INK.amber, 0.95), letterSpacing: "0.08em" }}>
        <Rise p={between(t, 0.7, invaded)}>changed everything</Rise>
      </div>
      <Tag c={c} t={t} from={invaded + 0.2} to={seconds + 1} left={L.tag.left} top={L.tag.top} size={L.tag.size}>
        Russia invaded Ukraine
      </Tag>
    </>
  )
}
