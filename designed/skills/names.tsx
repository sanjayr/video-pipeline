import React from "react"

import { Camera, fitType, Label, Letters, NameStrip, tween, type SceneProps } from "../src/kit"

/**
 * TECHNIQUE SCENE "names" (8 seconds): a person quoted, without drawing them.
 *
 * The motif is the opening quotation mark. It lands large in the accent, the words arrive letter by letter in
 * two lines fitted to the width, and only when the last word is down does the caption draw in: a bar, the name,
 * the role.
 *
 * What to take from it: the words are the hero and the person is a caption (`NameStrip`), never a drawing; one
 * opening mark, no closing one; the caption comes after the quotation, not with it.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const edge = tall ? 80 : 150
  const width = W - edge * 2
  const size = Math.min(tall ? 150 : 190, fitType("We closed the month", width, c.look.display, c.look.weight))
  const top = tall ? 760 : 330
  const mark = tween(t, [0.3, 0.9], [0, 1], "out")
  const leave = tween(t, [seconds - 0.6, seconds - 0.2], [1, 0], "in")
  return (
    <Camera t={t} seconds={seconds} W={W} H={H} move="push" amount={0.04}>
      <div style={{ position: "absolute", left: edge - size * 0.06, top: top - size * 1.3, fontFamily: c.look.display, fontWeight: c.look.weight, fontSize: size * 2.4, lineHeight: 1, color: c.accent, opacity: mark * leave, transform: `translateY(${(1 - mark) * 40}px)` }}>“</div>
      <div style={{ position: "absolute", left: edge, top, opacity: leave, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, lineHeight: 1.06, color: c.text }}>
        <div><Letters t={t} at={0.8} gap={0.04} style={{ fontSize: size }}>We closed the month</Letters></div>
        <div><Letters t={t} at={1.9} gap={0.04} style={{ fontSize: size, color: c.accent }}>in a single day.</Letters></div>
      </div>
      <div style={{ opacity: leave }}>
        <NameStrip c={c} p={tween(t, [3.4, 4.8], [0, 1], "linear")} name="Asha Rao" role="Owner, sample shop" left={edge} top={top + size * 2.5} size={tall ? 60 : 68} />
      </div>
      <div style={{ position: "absolute", left: edge, top: tall ? H - 170 : H - 110, opacity: tween(t, [0.8, 1.3], [0, 1]) * leave }}>
        <Label c={c} size={tall ? 26 : 24}>Sample quotation</Label>
      </div>
    </Camera>
  )
}
