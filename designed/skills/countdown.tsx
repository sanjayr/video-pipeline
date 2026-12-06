import React from "react"

import { alpha, Bar, between, Label, Rise, tween, type SceneProps } from "../src/kit"

const FROM = 10 // whole seconds counted down
const RUN: [number, number] = [0.6, 6.6] // when the count runs, in seconds of the scene

/**
 * The count as a number that can roll, from FROM down to 0. Each whole second holds still, and the digits roll
 * over during its last 40%, so on every whole second the figure reads exactly that second.
 */
function countdown(t: number): number {
  const elapsed = tween(t, RUN, [0, FROM], "linear")
  const whole = Math.floor(elapsed)
  const roll = tween(elapsed - whole, [0.6, 1], [0, 1], "inOut")
  return FROM - whole - roll
}

/**
 * TECHNIQUE SCENE "countdown" (8 seconds): a deadline counting to zero, the digits rolling over like an odometer.
 *
 * The motif is the drum: two columns of digits, each a strip that moves by the digit's place. The bar under the
 * figure drains with the same value, so the figure and the bar cannot disagree. At zero the count stops on 00 and
 * the call to action is set under it and stays.
 *
 * What to take from it: the value is computed from the clock (`t`) every frame and never stored; the strips roll
 * continuously through the value, so the digits never jump; `Bar` takes the same value and drains.
 */
export default function Scene({ t, seconds, tall, c }: SceneProps) {
  const L = tall
    ? { head: { left: 80, top: 330 }, drum: { left: 80, top: 520, size: 300 }, bar: { left: 80, top: 1080, width: 920 }, tail: { left: 80, top: 1150 }, text: 84 }
    : { head: { left: 200, top: 250 }, drum: { left: 200, top: 380, size: 340 }, bar: { left: 200, top: 820, width: 1520 }, tail: { left: 200, top: 880 }, text: 80 }
  const value = countdown(t)
  const leave = tween(t, [seconds - 0.8, seconds - 0.3], [1, 0], "in")
  const cellWidth = L.drum.size * 0.62
  // The tens turn over as the units go past zero; the units strip runs 0, 9, 8 ... 1, 0 so it rolls the right way.
  const columns = [
    { digits: [0, 1], index: Math.max(0, Math.min(1, value - 9)) },
    { digits: Array.from({ length: 11 }, (_, n) => (10 - n) % 10), index: 10 - value },
  ]

  return (
    <>
      <div style={{ position: "absolute", left: L.head.left, top: L.head.top, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: L.text, lineHeight: 1.1, color: c.text, whiteSpace: "nowrap" }}>
        <Rise p={between(t, 0.3, RUN[1] + 0.6)}>Offer ends in</Rise>
      </div>
      <div style={{ position: "absolute", left: L.drum.left, top: L.drum.top, display: "flex", gap: L.drum.size * 0.08, opacity: leave }}>
        {columns.map((column, n) => (
          <div key={n} style={{ position: "relative", width: cellWidth, height: L.drum.size, overflow: "hidden" }}>
            <div style={{ position: "absolute", left: 0, top: -column.index * L.drum.size, width: "100%" }}>
              {column.digits.map((digit, k) => (
                <div key={k} style={{ height: L.drum.size, lineHeight: `${L.drum.size}px`, textAlign: "center", fontFamily: c.look.numeral, fontSize: L.drum.size, fontWeight: c.look.weight, fontVariantNumeric: "tabular-nums", color: c.text }}>
                  {digit}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div style={{ opacity: leave }}>
        <Bar c={c} left={L.bar.left} top={L.bar.top} width={L.bar.width} height={14} value={value / FROM} p={1} colour={c.accent} />
      </div>
      <div style={{ position: "absolute", left: L.tail.left, top: L.tail.top, opacity: tween(t, [RUN[1], RUN[1] + 0.6], [0, 1]) * leave }}>
        <Label c={c} size={tall ? 30 : 26} colour={alpha(c.text, 0.8)}>Register before it closes</Label>
      </div>
    </>
  )
}
