import React from "react"

import { alpha, appear, between, Globe, onBeat, Rise, settle, Space, tween, when, type SceneProps } from "../../src/kit"

/**
 * s01 "Five cities" (minimal look, 9.7 seconds).
 *
 * The motif is a solid coral leaf lying on Assam on a large globe of land dots. On "sends" it lifts and folds into a
 * map pin as large as the leaf; the pin flies a solid coral arc to Delhi, shrinking to a city pin as it lands, then
 * on to Singapore and Tokyo, and as it makes the long flight to London the Earth turns under it; it crosses the
 * Atlantic to New York with the five routes still in view. Each city's name rises on the sea side of its pin, and
 * the camera pushes in toward the pin all the while.
 * Then the arcs run back, the globe closes round the pin, and the scene ends on the last pin alone, on New York.
 */

const R = 2.6
const ASSAM: [number, number] = [93.5, 26.5]
/* `side` is the open-sea side of each city, where its name sits on the plain ball */
const CITIES: { name: string; at: [number, number]; say: string; fallback: number; side: "left" | "right" }[] = [
  { name: "Delhi", at: [77.2, 28.6], say: "Delhi", fallback: 5.2, side: "left" },
  { name: "Singapore", at: [103.8, 1.35], say: "Singapore", fallback: 5.9, side: "right" },
  { name: "Tokyo", at: [139.7, 35.7], say: "Tokyo", fallback: 6.6, side: "right" },
  { name: "London", at: [-0.1, 51.5], say: "London", fallback: 7.3, side: "left" },
  { name: "New York", at: [-74.0, 40.7], say: "New York", fallback: 8.0, side: "right" },
]

type V = [number, number, number]
const unit = (lon: number, lat: number): V => {
  const phi = (lat * Math.PI) / 180
  const theta = (lon * Math.PI) / 180
  return [Math.cos(phi) * Math.sin(theta), Math.sin(phi), Math.cos(phi) * Math.cos(theta)]
}
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a: V): V => {
  const l = Math.hypot(...a)
  return [a[0] / l, a[1] / l, a[2] / l]
}

/* the leaf and the pin share one outline of four curves, so one can become the other point by point */
type Pt = [number, number]
function leafPoints(len: number, w: number): Pt[] {
  return [
    [0, 0],
    [0.55 * w, -0.05 * len], [w, -0.3 * len], [w, -0.5 * len],
    [w, -0.72 * len], [0.42 * w, -0.95 * len], [0, -len],
    [-0.42 * w, -0.95 * len], [-w, -0.72 * len], [-w, -0.5 * len],
    [-w, -0.3 * len], [-0.55 * w, -0.05 * len], [0, 0],
  ]
}
function pinPoints(h: number, r: number): Pt[] {
  const k = 0.552
  return [
    [0, 0],
    [0.3 * r, -0.4 * h], [r, -h + 0.75 * r], [r, -h],
    [r, -h - k * r], [k * r, -h - r], [0, -h - r],
    [-k * r, -h - r], [-r, -h - k * r], [-r, -h],
    [-r, -h + 0.75 * r], [-0.3 * r, -0.4 * h], [0, 0],
  ]
}
function outline(points: Pt[], x: number, y: number, turn = 0): string {
  const a = (turn * Math.PI) / 180
  const p = points.map(([px, py]) => [x + px * Math.cos(a) - py * Math.sin(a), y + px * Math.sin(a) + py * Math.cos(a)])
  const f = (q: number[]) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`
  let d = `M${f(p[0])}`
  for (let i = 1; i < p.length; i += 3) d += ` C${f(p[i])} ${f(p[i + 1])} ${f(p[i + 2])}`
  return d + " Z"
}
const blend = (a: Pt[], b: Pt[], m: number): Pt[] => a.map((q, i) => [q[0] + (b[i][0] - q[0]) * m, q[1] + (b[i][1] - q[1]) * m])

export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look

  /* the moments of the scene */
  const lift = when(voice, "sends", 2.6)
  const five = when(voice, "five cities", 3.6)
  const lands = CITIES.map((city) => when(voice, city.say, city.fallback) + 0.1)
  const flights = CITIES.map((city, n) => {
    const length = n === 3 ? 0.95 : n === 0 ? 0.7 : 0.6
    const start = Math.max(n ? lands[n - 1] + 0.12 : lift + 0.8, lands[n] - length)
    return { start, end: lands[n] }
  })
  const back = on(Math.max(lands[4] + 0.75, seconds - 1.0))
  const close = seconds - 0.55

  /* one layout for each stage */
  const L = tall
    ? { dist: [11.9, 10.4], target: [0, 1.05, 0] as V, aim: 0.4, tilt: [6, 4, 18], head: { left: 70, top: 250, size: 104 }, name: 52, leaf: [230, 72], pin: [74, 30], big: [170, 68], mark: [40, 16], stroke: 12 }
    : { dist: [8.7, 7.6], target: [-1.45, 0.5, 0] as V, aim: 0.35, tilt: [14, 12, 22], head: { left: 110, top: 104, size: 104 }, name: 48, leaf: [210, 66], pin: [64, 26], big: [150, 60], mark: [36, 14], stroke: 10 }

  /* the Earth: it turns from Assam to the first three cities, then follows the long flight west, stopping where
     the earlier cities are still on its edge */
  const spinAt = (x: number) => (x < flights[3].start ? tween(x, [0, flights[0].start], [118, 96], "inOut") : tween(x, [flights[3].start - 0.1, lands[4] - 0.05], [96, 10], "inOut"))
  const tiltAt = (x: number) => (x < flights[3].start - 0.1 ? tween(x, [0, 3], [L.tilt[0], L.tilt[1]], "inOut") : tween(x, [flights[3].start - 0.1, lands[4]], [L.tilt[1], L.tilt[2]], "inOut"))
  const spin = spinAt(t)
  const tilt = tiltAt(t)
  const D = tween(t, [0, seconds], [L.dist[0], L.dist[1]], "inOut")
  const eye: V = [L.target[0], L.target[1] * 0.4, D]

  const toWorldAt = (v: V, r: number, x: number): V => {
    const ts = (tiltAt(x) * Math.PI) / 180
    const sp = (-spinAt(x) * Math.PI) / 180
    const x1 = v[0] * Math.cos(sp) + v[2] * Math.sin(sp)
    const z1 = -v[0] * Math.sin(sp) + v[2] * Math.cos(sp)
    const y1 = v[1]
    return [x1 * r, (y1 * Math.cos(ts) - z1 * Math.sin(ts)) * r, (y1 * Math.sin(ts) + z1 * Math.cos(ts)) * r]
  }
  const toWorld = (v: V, r: number): V => toWorldAt(v, r, t)

  /* the camera pushes toward the coral shape: the aim leans part way to where the pin is, smoothed over a second
     and a half so it never pans */
  const slerp = (a: V, b: V, s: number): V => {
    const omega = Math.acos(Math.max(-1, Math.min(1, dot(a, b))))
    if (omega < 1e-4) return a
    const wa = Math.sin((1 - s) * omega) / Math.sin(omega)
    const wb = Math.sin(s * omega) / Math.sin(omega)
    return [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb]
  }
  const pinAt = (x: number): V => {
    const places = [ASSAM, ...CITIES.map((city) => city.at)].map((p) => unit(...p))
    for (let n = 0; n < 5; n++) {
      if (x < flights[n].start) return places[n]
      if (x < flights[n].end) return slerp(places[n], places[n + 1], tween(x, [flights[n].start, flights[n].end], [0, 1], "inOut"))
    }
    return places[5]
  }
  const seen = Array.from({ length: 13 }, (_, i) => {
    const x = Math.max(0, Math.min(seconds, t - 0.75 + i * 0.125))
    return toWorldAt(pinAt(x), R, x)
  })
  const pinWorld: V = [0, 1, 2].map((k) => seen.reduce((s, q) => s + q[k], 0) / seen.length) as V
  const lean = tween(t, [0, seconds], [0.1, L.aim], "inOut")
  const target: V = [0, 1, 2].map((k) => L.target[k] + (pinWorld[k] - L.target[k]) * lean) as V

  /* where a point of the globe falls on the stage, matching the space's camera */
  const fwd = norm(sub(target, eye))
  const right = norm(cross(fwd, [0, 1, 0]))
  const up = cross(right, fwd)
  const f = 1 / Math.tan((35 / 2) * (Math.PI / 180))
  const screen = (v: V, r: number) => {
    const P = toWorld(v, r)
    const d = sub(P, eye)
    const z = dot(d, fwd)
    const x = W / 2 + ((dot(d, right) * f) / z / (W / H)) * (W / 2)
    const y = H / 2 - ((dot(d, up) * f) / z) * (H / 2)
    /* hidden when the line from the eye meets the ball first */
    const b = dot(eye, d)
    const a = dot(d, d)
    const cc = dot(eye, eye) - R * R
    const disc = b * b - a * cc
    let seen = true
    if (disc > 0) {
      const s = (-b - Math.sqrt(disc)) / a
      if (s > 0.001 && s < 0.995) seen = false
    }
    const facing = dot(norm(P), norm(sub(eye, P)))
    return { x, y, seen, facing }
  }

  /* an arc between two places, raised above the surface in proportion to its length */
  const arcPoints = (a: [number, number], b: [number, number]) => {
    const A = unit(...a)
    const B = unit(...b)
    const omega = Math.acos(Math.max(-1, Math.min(1, dot(A, B))))
    const lift = 0.04 + 0.13 * (omega / Math.PI)
    return Array.from({ length: 49 }, (_, i) => {
      const s = i / 48
      const wa = Math.sin((1 - s) * omega) / Math.sin(omega)
      const wb = Math.sin(s * omega) / Math.sin(omega)
      const v: V = [A[0] * wa + B[0] * wb, A[1] * wa + B[1] * wb, A[2] * wa + B[2] * wb]
      return { s, ...screen(v, R * (1.02 + lift * Math.sin(Math.PI * s))) }
    })
  }
  const arcPath = (points: ReturnType<typeof arcPoints>, from: number, to: number) => {
    let d = ""
    let open = false
    points.forEach((q) => {
      if (q.s < from - 1e-6 || q.s > to + 1e-6 || !q.seen) {
        open = false
        return
      }
      d += `${open ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)} `
      open = true
    })
    return d
  }
  const along = (points: ReturnType<typeof arcPoints>, p: number) => {
    const i = Math.min(47, Math.floor(p * 48))
    const m = p * 48 - i
    const a = points[i]
    const b = points[i + 1]
    return { x: a.x + (b.x - a.x) * m, y: a.y + (b.y - a.y) * m, seen: a.seen && b.seen }
  }

  const stops = [ASSAM, ...CITIES.map((city) => city.at)]
  const arcs = CITIES.map((_, n) => arcPoints(stops[n], stops[n + 1]))
  const flown = (n: number) => tween(t, [flights[n].start, flights[n].end], [0, 1], "inOut")
  const ret = (n: number) => tween(t, [back + n * 0.06, back + 0.45 + n * 0.06], [0, 1], "in")
  const leg = flights.findIndex((fl) => t < fl.end)
  const current = leg === -1 ? 4 : leg
  const flying = leg !== -1 && t >= flights[leg].start
  const arrived = leg === -1 ? 4 : leg - 1

  /* the traveller: the leaf on Assam, then the pin on its way and on each city */
  const home = screen(unit(...ASSAM), R * 1.01)
  const fold = settle(t, lift, 11)
  const born = appear(t, 0.1, 0.6)
  let at = home
  if (flying) at = { ...along(arcs[leg], flown(leg)), facing: 1 }
  else if (arrived >= 0) at = screen(unit(...CITIES[arrived].at), R * 1.01)
  const raise = Math.sin(Math.PI * (flying && leg > 0 ? flown(leg) : 0)) * 0.25
  /* the pin keeps the leaf's scale through the fold and the flight to Delhi, and shrinks to a city pin as it lands */
  const small = tween(t, [lands[0] - 0.3, lands[0] + 0.1], [0, 1], "inOut")
  const pinH = (L.big[0] + (L.pin[0] - L.big[0]) * small) * (1 + raise)
  const pinR = (L.big[1] + (L.pin[1] - L.big[1]) * small) * (1 + raise)
  const shapeNow = blend(leafPoints(L.leaf[0] * born, L.leaf[1] * born), pinPoints(pinH, pinR), fold)
  const leafTurn = 38 * (1 - fold)

  /* the globe closes round the last pin at the end */
  const shut = tween(t, [close, seconds - 0.08], [0, 1], "inOut")
  const whole = Math.hypot(W, H)
  const iris = whole * (1 - shut)

  const nameStyle = (size: number): React.CSSProperties => ({ fontFamily: look.display, fontSize: size, fontWeight: 500, letterSpacing: "-0.02em", lineHeight: 1.1, whiteSpace: "nowrap" })
  const headGone = close - 0.05

  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, clipPath: shut > 0 ? `circle(${iris.toFixed(1)}px at ${at.x.toFixed(1)}px ${(at.y - pinH).toFixed(1)}px)` : undefined }}>
        <Space W={W} H={H} eye={eye} target={target}>
          <Globe c={c} radius={R} spin={spin} tilt={tilt} p={tween(t, [0.1, 2.0], [0, 1], "out")} />
        </Space>

        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {arcs.map((points, n) => {
            const p = flown(n)
            if (p <= 0) return null
            const r = ret(n)
            if (r >= 1) return null
            return <path key={n} d={arcPath(points, r, p)} fill="none" stroke={n === current && !(leg === -1 && t > back) ? c.accent : alpha(c.accent, 0.8)} strokeWidth={L.stroke} strokeLinecap="round" strokeLinejoin="round" />
          })}
          {/* where the leaf grew, once it has left */}
          {home.seen && fold > 0 ? <circle cx={home.x} cy={home.y} r={(tall ? 12 : 10) * fold * (1 - ret(0))} fill={c.text} /> : null}
          {/* the cities the pin has already left */}
          {CITIES.map((city, n) => {
            if (!(flying ? n < leg : n < arrived)) return null
            const q = screen(unit(...city.at), R * 1.01)
            if (!q.seen) return null
            const s = appear(t, flights[n + 1].start, 0.3) * (1 - ret(n))
            return <path key={city.name} d={outline(pinPoints(L.mark[0] * s, L.mark[1] * s), q.x, q.y)} fill={c.text} />
          })}
        </svg>

        {/* each city's name rises beside its pin as the pin lands */}
        {CITIES.map((city, n) => {
          if (t < lands[n] - 0.05) return null
          const q = screen(unit(...city.at), R * 1.01)
          const isNow = n === arrived && !flying
          const show = Math.min(isNow ? 1 : tween(q.facing, [0.06, 0.2], [0, 1]), 1 - tween(t, [back, back + 0.35], [0, 1], "in"))
          if (!q.seen || show <= 0) return null
          const reach = city.name.length * L.name * 0.56 + L.pin[1] + 40
          const leftSide = city.side === "left" ? q.x - reach > 40 : q.x + reach > W - 40
          const size = L.name
          return (
            <div key={city.name} style={{ position: "absolute", top: q.y - size * 0.3, ...(leftSide ? { right: W - q.x + L.pin[1] + 22 } : { left: q.x + L.pin[1] + 22 }), ...nameStyle(size), color: isNow ? c.accent : c.text, opacity: show }}>
              <Rise p={tween(t, [lands[n] - 0.05, lands[n] + 0.45], [0, 1], "out")}>{city.name}</Rise>
            </div>
          )
        })}

        {/* Assam, while the leaf lies on it, set to the south-west over the Bay of Bengal */}
        <div style={{ position: "absolute", top: home.y + (tall ? 120 : 96), left: home.x - (tall ? 64 : 24), transform: "translateX(-50%)", ...nameStyle(L.name), color: c.accent }}>
          <Rise p={between(t, 0.7, lift + 0.5, 0.6, 0.3)}>Assam</Rise>
        </div>
      </div>

      {/* the motif: leaf, then pin, then the last pin alone */}
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {at.seen !== false ? (
          <>
            <path d={outline(shapeNow, at.x, at.y, leafTurn)} fill={c.accent} />
            {fold > 0.6 ? <circle cx={at.x} cy={at.y - pinH} r={pinR * 0.38 * tween(fold, [0.6, 1], [0, 1])} fill={c.bg} /> : null}
          </>
        ) : null}
      </svg>

      {/* the line: one garden, then five cities */}
      <div style={{ position: "absolute", left: L.head.left, top: L.head.top, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.08, color: c.text, whiteSpace: "nowrap" }}>
        <div>
          <Rise p={between(t, on(0.35), headGone)}>One garden.</Rise>
        </div>
        <div>
          <Rise p={between(t, five, headGone + 0.08)}>Five cities.</Rise>
        </div>
      </div>
    </>
  )
}
