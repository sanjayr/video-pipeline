import React from "react"

import { along, between, Camera, drawn, Rise, shape, shapeTo, tween, type SceneProps } from "../src/kit"

/**
 * TECHNIQUE SCENE "morph" (8 seconds): one filled shape that becomes the next thing.
 *
 * The motif is a dot. It rides a drawn curve across the frame, lands, swells into an arrow (sent), turns into a
 * star (rated), then into a wide rounded block that holds the last word. Nothing is swapped: it is one path all
 * the way, so the eye never loses it.
 *
 * What to take from it: `shapeTo(a, b)(p)` between any two closed paths; `along(d, p)` for a thing riding a path;
 * `drawn(d, p)` for the path drawing itself; every shape built round the same centre so it changes in place.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const L = tall ? { x: 540, y: 1120, r: 400, from: { x: 120, y: 620 }, head: { left: 70, top: 250, size: 92 } } : { x: 1240, y: 600, r: 370, from: { x: 150, y: 820 }, head: { left: 110, top: 110, size: 88 } }
  const track = `M${L.from.x},${L.from.y} C${L.from.x + (L.x - L.from.x) * 0.45},${L.from.y + 190} ${L.x - 320},${L.y - 380} ${L.x},${L.y}`
  const ride = tween(t, [0.2, 1.1], [0, 1], "inOut")
  const dot = shape.circle(L.x, L.y, 64)
  const arrow = shape.arrow(L.x, L.y, L.r * 2.3)
  const star = shape.star(L.x, L.y, L.r * 1.1)
  const block = shape.rect(L.x, L.y, tall ? 940 : 1180, tall ? 520 : 560, 90)
  const stages: [number, string, string][] = [
    [1.1, dot, arrow],
    [3.0, arrow, star],
    [4.9, star, block],
  ]
  const now = [...stages].reverse().find(([at]) => t >= at) ?? stages[0]
  const d = t < 1.1 ? dot : shapeTo(now[1], now[2])(tween(t, [now[0], now[0] + 0.8], [0, 1], "inOut"))
  const rider = along(track, ride)
  const leave = tween(t, [seconds - 0.7, seconds - 0.2], [1, 0], "in")
  const words = ["Made.", "Sent.", "Rated.", "Remembered."]
  const at = [0.2, 1.2, 3.1, 5.0]
  return (
    <Camera t={t} seconds={seconds} W={W} H={H} move="push" amount={0.04}>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={track} fill="none" stroke={c.muted} strokeWidth={7} strokeLinecap="round" {...drawn(track, ride)} opacity={tween(t, [1.1, 1.7], [1, 0], "in")} />
        <g transform={t < 1.1 ? `translate(${rider.x - L.x},${rider.y - L.y})` : undefined} opacity={leave}>
          <path d={d} fill={c.accent} />
        </g>
      </svg>
      <div style={{ position: "absolute", left: L.head.left, top: L.head.top, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: L.head.size, lineHeight: 1.1, color: c.text }}>
        {words.map((word, n) => (
          <div key={word} style={{ position: n ? "absolute" : "relative", left: 0, top: 0, whiteSpace: "nowrap" }}>
            <Rise p={between(t, at[n], n === 3 ? seconds - 0.5 : at[n + 1] - 0.1)}>{word}</Rise>
          </div>
        ))}
      </div>
    </Camera>
  )
}
