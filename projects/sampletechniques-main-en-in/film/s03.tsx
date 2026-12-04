import React from "react"

import { between, Camera, drawn, onBeat, Rise, settle, shape, shapeTo, tween, when, type SceneProps } from "../../src/kit"

/**
 * s03 "Leaf to brand" (minimal look, 6.2 seconds).
 *
 * The motif is the large coral dot s02 left at the top of the orders line. It glides to the centre and unfolds into a
 * big solid leaf, a ground-coloured vein drawing down it. On "cup" the leaf morphs into a cup, its saucer ruling out
 * beneath and its handle opening. On "habit" the cup rounds into a disc, the disc opens into a ring, the ring drops
 * into its place in a margin-to-margin grid and repeats, a ring rising in each place in turn, until the grid is full
 * and holds: day after day.
 * On "brand" every ring flies back to the centre and closes into one solid coral disc, and a leaf is cut out of it:
 * the brand mark. The camera pushes toward the shape throughout; the film ends on the mark and "Brand.", held.
 */

type Pt = [number, number]
const outline = (points: Pt[]): string => {
  const f = (q: Pt) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`
  let d = `M${f(points[0])}`
  for (let i = 1; i < points.length; i += 3) d += ` C${f(points[i])} ${f(points[i + 1])} ${f(points[i + 2])}`
  return d + " Z"
}
/* the leaf of s01, centred on its middle */
function leaf(len: number, w: number): string {
  const p: Pt[] = [
    [0, 0],
    [0.55 * w, -0.05 * len], [w, -0.3 * len], [w, -0.5 * len],
    [w, -0.72 * len], [0.42 * w, -0.95 * len], [0, -len],
    [-0.42 * w, -0.95 * len], [-w, -0.72 * len], [-w, -0.5 * len],
    [-w, -0.3 * len], [-0.55 * w, -0.05 * len], [0, 0],
  ]
  return outline(p.map(([x, y]) => [x, y + len / 2]))
}
/* a cup with a solid handle, centred with its saucer; kx and ky are its scale */
const DX = -80
const DY = -26
function cup(kx: number, ky: number): string {
  const P = (x: number, y: number) => `${((x + DX) * kx).toFixed(1)} ${((y + DY) * ky).toFixed(1)}`
  return `M${P(-240, -210)} L${P(240, -210)} L${P(232, -150)} C${P(420, -175)} ${P(440, 75)} ${P(204, 60)} L${P(196, 100)} C${P(184, 195)} ${P(140, 210)} ${P(90, 210)} L${P(-90, 210)} C${P(-140, 210)} ${P(-184, 195)} ${P(-196, 100)} Z`
}

export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look

  /* the moments of the scene */
  const leafAt = on(0.3)
  const cupAt = Math.max(1.3, when(voice, "one cup", 1.25) + 0.12)
  const habitAt = Math.max(cupAt + 1.3, when(voice, "habit", 3.0))
  const brandAt = Math.min(seconds - 1.0, Math.max(habitAt + 1.5, when(voice, "brand", 5.0)))
  const go = habitAt - 0.3
  const merge = brandAt - 0.3

  /* one layout for each stage; the ring shrinks from the centre of the shapes into the grid's place `home` */
  const L = tall
    ? {
        from: { x: 930, y: 683, r: 62 },
        centre: { x: 560, y: 1250 },
        leaf: [1250, 380],
        cup: [1.4, 1.9],
        saucer: 290,
        disc: 430,
        mark: 440,
        cols: 5,
        cell: 196,
        r: 84,
        grid: { left: 64, top: 640 },
        count: 30,
        home: 17,
        word: { left: 64, top: 250, size: 180 },
        line: { left: 70, top: 460, size: 50, width: 960 },
      }
    : {
        from: { x: 1670, y: 399, r: 58 },
        centre: { x: 1270, y: 575 },
        leaf: [1060, 320],
        cup: [1.85, 1.85],
        saucer: 340,
        disc: 370,
        mark: 380,
        cols: 6,
        cell: 200,
        r: 85,
        grid: { left: 640, top: 280 },
        count: 18,
        home: 9,
        word: { left: 102, top: 330, size: 180 },
        line: { left: 110, top: 560, size: 50, width: 470 },
      }
  const C = L.centre
  const [kx, ky] = L.cup

  /* the shapes, all round one centre (0, 0) */
  const DOT = shape.circle(0, 0, L.from.r)
  const LEAF = leaf(L.leaf[0], L.leaf[1])
  const CUP = cup(kx, ky)
  const DISC = shape.circle(0, 0, L.disc)
  const TURN = 32

  /* shot 1: the dot comes to the centre and unfolds into the leaf */
  const travel = tween(t, [0, 0.8], [0, 1], "inOut")
  const leafP = tween(t, [0.08, 0.88], [0, 1], "inOut")
  const vein = Math.min(tween(t, [0.7, 1.25], [0, 1], "out"), tween(t, [cupAt - 0.55, cupAt - 0.3], [1, 0], "in"))
  /* shot 2: the leaf becomes the cup */
  /* the cup is whole, level, its handle open and its saucer ruled, before "Cup." lands */
  const cupP = tween(t, [cupAt - 0.7, cupAt - 0.2], [0, 1], "inOut")
  const roundAt = habitAt - 0.85
  const saucer = Math.min(tween(t, [cupAt - 0.5, cupAt - 0.2], [0, 1], "out"), tween(t, [roundAt, roundAt + 0.3], [1, 0], "in"))
  const handle = Math.min(tween(t, [cupAt - 0.45, cupAt - 0.2], [0, 1], "out"), tween(t, [roundAt - 0.02, roundAt + 0.15], [1, 0], "in"))
  /* shot 3: the cup rounds into a disc, the disc opens into a ring */
  const discP = tween(t, [roundAt, roundAt + 0.6], [0, 1], "inOut")
  const hole = tween(t, [roundAt + 0.5, roundAt + 0.8], [0, 1], "out")

  let d = DOT
  if (t < cupAt - 0.7) d = shapeTo(DOT, LEAF)(leafP)
  else if (cupP >= 1 && t < roundAt) d = CUP
  else if (t < roundAt) d = shapeTo(LEAF, CUP)(cupP)
  else d = shapeTo(CUP, DISC)(discP)
  const turn = TURN * (1 - tween(t, [cupAt - 0.7, cupAt - 0.25], [0, 1], "inOut"))
  const pos = { x: L.from.x + (C.x - L.from.x) * travel, y: L.from.y + (C.y - L.from.y) * travel }

  /* the grid of places the ring repeats into */
  const slot = (i: number) => ({ x: L.grid.left + L.r + (i % L.cols) * L.cell, y: L.grid.top + L.r + Math.floor(i / L.cols) * L.cell })
  /* the ring shrinks into its place, then repeats, each copy rising in its own place, nearest places first;
     the whole grid has landed a second before it merges */
  const home = slot(L.home)
  const order = Array.from({ length: L.count }, (_, i) => i).sort((a, b) => Math.hypot(slot(a).x - home.x, slot(a).y - home.y) - Math.hypot(slot(b).x - home.x, slot(b).y - home.y))
  const rank = (i: number) => order.indexOf(i)
  const first = habitAt - 0.1
  const rise = 0.3
  const step = Math.min(0.05, (merge - 1.0 - rise - first) / (L.count - 2))
  const rings = Array.from({ length: L.count }, (_, i) => {
    let x: number
    let y: number
    let R: number
    let shown = 1
    if (i === L.home) {
      const g = tween(t, [go, go + 0.4], [0, 1], "inOut")
      x = C.x + (home.x - C.x) * g
      y = C.y + (home.y - C.y) * g
      R = L.disc + (L.r - L.disc) * g
    } else {
      const at = first + (rank(i) - 1) * step
      const s = tween(t, [at, at + rise], [0, 1], "out")
      shown = t >= at ? 1 : 0
      const b = slot(i)
      x = b.x
      y = b.y
      R = L.r * Math.max(0, s)
    }
    const m = tween(t, [merge + rank(i) * 0.008, merge + 0.65 + rank(i) * 0.008], [0, 1], "inOut")
    return { i, x: x + (C.x - x) * m, y: y + (C.y - y) * m, R: R + (L.mark - R) * m, frac: 0.5 * hole * (1 - m), shown }
  })

  /* the mark: a leaf cut out of the solid disc */
  const cut = settle(t, brandAt + 0.35, 11)
  const markVein = tween(t, [brandAt + 0.6, brandAt + 1.0], [0, 1], "out")
  const MARK_LEAF = leaf(L.mark * 1.32, L.mark * 0.4)
  const markVeinD = `M0 ${(L.mark * 0.6).toFixed(1)} Q ${(L.mark * 0.05).toFixed(1)} 0 0 ${(-L.mark * 0.5).toFixed(1)}`

  const veinD = `M0 ${(L.leaf[0] * 0.46).toFixed(1)} Q ${(L.leaf[1] * 0.12).toFixed(1)} 0 0 ${(-L.leaf[0] * 0.38).toFixed(1)}`
  const P = (x: number, y: number) => ({ x: (x + DX) * kx, y: (y + DY) * ky })
  const hp = P(300, -45)
  const sauc = { a: P(-L.saucer, 228), b: P(L.saucer, 258) }
  const rimL = P(-236, -186)

  const origin = `${((C.x / W) * 100).toFixed(1)}% ${((C.y / H) * 100).toFixed(1)}%`
  const ringMode = t >= go
  /* each word the shape becomes, with the narration's full sentence for that beat */
  const words: [string, string, number, number][] = [
    ["Leaf.", "", leafAt, cupAt - 0.25],
    ["Cup.", "One leaf becomes one cup.", cupAt - 0.2, habitAt - 0.25],
    ["Habit.", "One cup becomes a habit.", habitAt - 0.2, brandAt - 0.25],
    ["Brand.", "And a habit becomes a brand.", brandAt - 0.15, seconds + 1],
  ]

  return (
    <>
      <Camera t={t} seconds={seconds} W={W} H={H} from={0} to={seconds} amount={0.045} origin={origin}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {!ringMode ? (
            <g transform={`translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)})`}>
              {saucer > 0 ? <rect x={sauc.a.x * saucer} y={sauc.a.y} width={(sauc.b.x - sauc.a.x) * saucer} height={sauc.b.y - sauc.a.y} rx={14 * kx} fill={c.text} /> : null}
              <g transform={`rotate(${turn.toFixed(2)})`}>
                <path d={d} fill={c.accent} />
                {vein > 0 ? <path d={veinD} fill="none" stroke={c.bg} strokeWidth={tall ? 12 : 11} strokeLinecap="round" {...drawn(veinD, vein)} /> : null}
              </g>
              {handle > 0 ? (
                <>
                  <ellipse cx={hp.x} cy={hp.y} rx={42 * kx * handle} ry={64 * ky * handle} fill={c.bg} />
                  <rect x={(rimL.x - DX * kx) * handle + DX * kx} y={rimL.y} width={-(rimL.x - DX * kx) * 2 * handle} height={10 * ky} fill={c.bg} />
                </>
              ) : null}
              {hole > 0 ? <circle cx={0} cy={0} r={L.disc * 0.5 * hole} fill={c.bg} /> : null}
            </g>
          ) : (
            [...rings].sort((a, b) => rank(b.i) - rank(a.i)).map((ring, n) =>
              ring.shown ? (
                <circle key={n} cx={ring.x} cy={ring.y} r={(ring.R * (1 + ring.frac)) / 2} fill="none" stroke={c.accent} strokeWidth={ring.R * (1 - ring.frac)} />
              ) : null,
            )
          )}

          {/* the leaf cut out of the mark */}
          {cut > 0.001 ? (
            <g transform={`translate(${C.x} ${C.y}) rotate(${TURN}) scale(${cut.toFixed(4)})`}>
              <path d={MARK_LEAF} fill={c.bg} />
              {markVein > 0 ? <path d={markVeinD} fill="none" stroke={c.accent} strokeWidth={tall ? 14 : 12} strokeLinecap="round" {...drawn(markVeinD, markVein)} /> : null}
            </g>
          ) : null}
        </svg>
      </Camera>

      {/* the word the shape has just become, and its line */}
      {words.map(([word, line, from, to], n) => (
        <React.Fragment key={word}>
          <div style={{ position: "absolute", left: L.word.left, top: L.word.top, fontFamily: look.display, fontSize: L.word.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.05, whiteSpace: "nowrap", color: n === 3 ? c.accent : c.text }}>
            <Rise p={between(t, from, to)}>{word}</Rise>
          </div>
          {line ? (
            <div style={{ position: "absolute", left: L.line.left, top: L.line.top, width: L.line.width, fontFamily: look.display, fontSize: L.line.size, fontWeight: 400, letterSpacing: "-0.01em", lineHeight: 1.15, color: c.muted }}>
              <Rise p={between(t, from + 0.12, to + 0.04)}>{line}</Rise>
            </div>
          ) : null}
        </React.Fragment>
      ))}
    </>
  )
}
