import React from "react"

import { alpha, between, Rise, tween, wander, wave, type SceneProps } from "../src/kit"

/**
 * TECHNIQUE SCENE "organic" (8 seconds): movement that is alive, not mechanical.
 *
 * The motif is a float. Five bands of water rise from the foot of the frame, each a slow wave travelling at its
 * own pace, deeper in tone towards the front; the float rides the middle band and wanders a little as it sits.
 * At the end the water sinks away and the float settles on the bare ground.
 *
 * What to take from it: `wave` for a line that breathes (closed down to the foot of the frame it is a filled
 * band); `wander` for a thing that floats instead of sitting; depth by tone, the palest at the back; nothing
 * loops, so it never looks like a screensaver.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const rise = tween(t, [0.2, 2.4], [0, 1], "out") * tween(t, [seconds - 1, seconds - 0.2], [1, 0], "in")
  const level = (n: number) => H - rise * (H * (tall ? 0.56 : 0.6) - n * (tall ? 150 : 96))
  const bands = [0, 1, 2, 3, 4].map((n) => ({ n, d: wave(`band${n}`, t, -40, level(n), W + 80, 46 - n * 4, 0.22 + n * 0.05) + ` L${W + 40},${H + 40} L-40,${H + 40} Z`, tone: 0.16 + n * 0.19 }))
  const drift = wander("float", t, 16, 0.35)
  const ride = wave("band2", t, -40, level(2), W + 80, 38, 0.32)
  const y = Number(ride.split(/[LC]/)[Math.round(48 * 0.62)]?.split(",").pop()) || level(2)
  const head = tall ? { left: 70, top: 240, size: 96 } : { left: 110, top: 110, size: 92 }
  return (
    <>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        {bands.slice(0, 3).map((band) => <path key={band.n} d={band.d} fill={alpha(c.accent, band.tone)} />)}
        <circle cx={W * 0.62 + drift.x} cy={y - 46 + drift.y * 0.4} r={54} fill={c.text} />
        {bands.slice(3).map((band) => <path key={band.n} d={band.d} fill={alpha(c.accent, band.tone)} />)}
      </svg>
      <div style={{ position: "absolute", left: head.left, top: head.top, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: head.size, lineHeight: 1.08, color: c.text }}>
        <div><Rise p={between(t, 0.5, seconds - 0.9)}>Cash flow rises and falls.</Rise></div>
        <Rise p={between(t, 0.9, seconds - 0.8)}>
          Stay <span style={{ color: c.accent }}>afloat</span>.
        </Rise>
      </div>
    </>
  )
}
