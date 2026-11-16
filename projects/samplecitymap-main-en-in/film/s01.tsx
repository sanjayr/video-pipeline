import React from "react"

import { appear, between, blurIn, Camera, Label, mix, onBeat, Rise, tween, type SceneProps } from "../../src/kit"

type Point = [number, number]

/** The point a share `p` of the way along a path of straight pieces. */
function along(points: Point[], p: number): { x: number; y: number } {
  const lengths = points.slice(1).map(([x, y], n) => Math.hypot(x - points[n][0], y - points[n][1]))
  let left = lengths.reduce((a, b) => a + b, 0) * Math.max(0, Math.min(1, p))
  for (let n = 0; n < lengths.length; n++) {
    if (left <= lengths[n] || n === lengths.length - 1) {
      const share = lengths[n] ? Math.min(1, left / lengths[n]) : 0
      return { x: points[n][0] + (points[n + 1][0] - points[n][0]) * share, y: points[n][1] + (points[n + 1][1] - points[n][1]) * share }
    }
    left -= lengths[n]
  }
  return { x: points[0][0], y: points[0][1] }
}

/**
 * REFERENCE SCENE 5, "Dinner is on its way" (minimal look on a light ground, 10 seconds): an animated street map.
 *
 * The motif is the red dot. It marks the kitchen, the streets of an invented town draw outwards from it, it rides
 * the route to the door while the minutes count down and the route is drawn behind it, and at the end the streets
 * fold away and it is left where it arrived.
 *
 * What to take from it: a map is streets, a river and a park drawn as plain strokes, not a picture; the route is one
 * path drawn with pathLength and a tip found by `along`; the map runs off the edges of the frame and the words keep
 * to a clear band above it; the camera leans towards where the story is going.
 */
export default function Scene({ t, seconds, tall, W, H, c, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look

  /* the moments of the scene */
  const ride = on(2.68)
  const arrive = on(6.96)
  const leave = 9.2

  /* one town for each stage: where its streets run (`wide` marks the main roads), its river, park and route */
  const L = tall
    ? {
        top: 640,
        down: [90, 310, 540, 770, 990],
        across: [700, 880, 1060, 1240, 1420, 1600, 1780],
        main: { down: 3, across: 4 },
        river: "M-60 1530 C 280 1450, 700 1590, 1140 1500",
        park: { x: 104, y: 894, width: 192, height: 152 },
        route: [[310, 1780], [310, 1420], [770, 1420], [770, 1060], [540, 1060], [540, 880]] as Point[],
        head: { left: 70, top: 250, size: 96 },
        read: { left: 70, top: 380, width: 940, align: "left" as const },
        origin: "50% 55%",
      }
    : {
        top: 290,
        down: [80, 300, 520, 760, 980, 1210, 1440, 1660, 1880],
        across: [380, 520, 660, 800, 940],
        main: { down: 3, across: 1 },
        river: "M-60 610 C 400 560, 700 730, 1100 690 S 1700 560, 1990 630",
        park: { x: 994, y: 674, width: 202, height: 112 },
        route: [[300, 940], [300, 800], [760, 800], [760, 520], [1440, 520], [1440, 380]] as Point[],
        head: { left: 110, top: 96, size: 88 },
        read: { left: 1110, top: 84, width: 700, align: "right" as const },
        origin: "70% 45%",
      }
  const [kx, ky] = L.route[0]
  const [hx, hy] = L.route[L.route.length - 1]
  const street = mix(c.bg, c.text, 0.13)

  /* the streets draw outwards from the kitchen and, at the end, fold away towards the door */
  const far = (d: number) => Math.min(1, Math.abs(d) / 1500)
  const drawn = (d: number, from: number) => Math.min(tween(t, [0.5 + far(d) * 1.1, 1.3 + far(d) * 1.1], [0, 1], "out"), tween(t, [leave + (1 - far(from)) * 0.2, leave + 0.35 + (1 - far(from)) * 0.2], [1, 0], "in"))
  const ground = Math.min(appear(t, 1.2, 0.8), tween(t, [leave, leave + 0.4], [1, 0], "in"))

  /* the ride */
  const p = tween(t, [ride, arrive], [0, 1], "inOut")
  const rider = along(L.route, p)
  const arrived = t >= arrive
  const minutes = Math.ceil(12 * (1 - p))
  const here = tween(t, [arrive, arrive + 0.5], [0, 1], "out")
  const routeGone = tween(t, [leave, leave + 0.4], [1, 0], "in")

  return (
    <>
      <Camera t={t} seconds={seconds} W={W} H={H} from={ride} to={leave} amount={0.06} origin={L.origin}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <path d={L.river} fill="none" stroke={mix(c.bg, "#4f86b5", 0.3)} strokeWidth={58} strokeLinecap="round" opacity={ground} />
          <rect {...L.park} rx={12} fill={mix(c.bg, "#4f9a6a", 0.26)} opacity={ground} />
          {L.down.map((x, n) => {
            const width = n === L.main.down ? 16 : 7
            const s = drawn(x - kx, x - hx)
            return <rect key={`d${n}`} x={x - width / 2} y={L.top - 60} width={width} height={H - L.top + 120} fill={street} transform={`translate(0 ${ky}) scale(1 ${s}) translate(0 ${-ky})`} />
          })}
          {L.across.map((y, n) => {
            const width = n === L.main.across ? 16 : 7
            const s = drawn(y - ky, y - hy)
            return <rect key={`a${n}`} x={-60} y={y - width / 2} width={W + 120} height={width} fill={street} transform={`translate(${kx} 0) scale(${s} 1) translate(${-kx} 0)`} />
          })}

          <path d={"M" + L.route.map(([x, y]) => `${x},${y}`).join(" L")} fill="none" stroke={c.accent} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p * routeGone} />

          {/* the door: a ring that the dot fills when it arrives */}
          <circle cx={hx} cy={hy} r={22 * Math.min(appear(t, on(1.9), 0.5), routeGone)} fill={c.bg} stroke={c.text} strokeWidth={4} />
          {/* the kitchen, left behind as a small mark once the dot has set off */}
          <circle cx={kx} cy={ky} r={8 * routeGone} fill={c.text} opacity={p > 0 ? 1 : 0} />
          {/* the motif */}
          <circle cx={rider.x} cy={rider.y} r={15 * appear(t, 0.1, 0.5) + 5 * here} fill={c.accent} stroke={c.bg} strokeWidth={p > 0 && !arrived ? 4 : 0} />
        </svg>
        <div style={{ position: "absolute", left: kx + 30, top: ky - 34, ...blurIn(between(t, 0.9, leave, 0.4), 5) }}>
          <Label c={c} size={20} colour={c.text}>Kitchen</Label>
        </div>
        <div style={{ position: "absolute", left: hx + 36, top: hy - 34, ...blurIn(between(t, on(1.9) + 0.2, leave, 0.4), 5) }}>
          <Label c={c} size={20} colour={c.text}>Your door</Label>
        </div>
      </Camera>

      <div style={{ position: "absolute", left: L.head.left, top: L.head.top, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.1, whiteSpace: "nowrap", color: c.text }}>
        <Rise p={between(t, 0.5, arrive + 0.1)}>Dinner is on its way.</Rise>
      </div>
      <div style={{ position: "absolute", left: L.head.left, top: L.head.top, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.1, whiteSpace: "nowrap", color: c.accent }}>
        <Rise p={between(t, arrive + 0.25, leave + 0.1)}>Delivered.</Rise>
      </div>

      <div style={{ position: "absolute", left: L.read.left, top: L.read.top + (tall ? 0 : 0), width: L.read.width, textAlign: L.read.align }}>
        <div style={{ display: "inline-block", ...blurIn(between(t, ride - 0.3, leave, 0.4), 5) }}>
          <Label c={c} size={22} colour={arrived ? c.accent : c.muted}>{arrived ? "Kitchen to door · 3.4 km" : `Arriving in · ${(3.4 * (1 - p)).toFixed(1)} km to go`}</Label>
        </div>
        <div style={{ marginTop: 12, fontFamily: look.numeral, fontSize: tall ? 150 : 130, fontWeight: look.weight, letterSpacing: "-0.045em", lineHeight: 1, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", color: c.text }}>
          <Rise p={between(t, ride - 0.3, leave)}>
            {arrived ? 12 : minutes}
            <span style={{ fontSize: "0.42em", letterSpacing: "-0.02em", marginLeft: 14, color: c.muted }}>min</span>
          </Rise>
        </div>
      </div>
    </>
  )
}
