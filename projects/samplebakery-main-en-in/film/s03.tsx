import React from "react"

import { alpha, between, blurIn, heat, Label, mix, morph, Rise, settle, tween, when, type SceneProps } from "../../src/kit"

/**
 * s03 "Saturday evening rush" (7.4 seconds), the closing scene.
 *
 * The motif is the blue square, resting where s02 left it on the doorstep. It hops a short way and widens into one
 * cell, Saturday evening, and the week draws outward from it: seven days by morning, afternoon and evening, every
 * other cell the same pale blue (no invented figures). The cell swells as "busiest" is said and the rest fall quiet
 * on "of the week" while the camera leans in toward Saturday. After "plan ahead" tied kraft gift boxes rise behind
 * the week, the week folds back into the cell as the cell grows, already labelled, into the large "Order early"
 * button. The scene ends on the button and the boxes, still: the call to action stays.
 */

type Rect = { left: number; top: number; width: number; height: number; radius?: number; colour?: string }
type BoxAt = { x: number; ground: number; w: number; h: number; at: number }

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const TIMES = ["Morning", "Afternoon", "Evening"]
const PEAK = { row: 2, column: 5 }
/** Only the stated peak is marked; every other slot is the same, with no figure. */
const SLOTS = TIMES.map((_, r) => DAYS.map((_, d) => (r === PEAK.row && d === PEAK.column ? 1 : 0)))

export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const look = c.look

  /* the moments of the scene */
  const land = 0.05
  const say = Math.max(0.1, when(voice, "Saturday evening", 0.15))
  const busiest = Math.max(1.0, when(voice, "busiest", 1.25))
  const quiet = Math.max(busiest + 0.6, when(voice, "of the week", 2.3))
  const turn = Math.max(quiet + 0.7, when(voice, "plan ahead", 3.4))
  const fold = turn + 0.6
  const grow = turn + 0.5
  const giftBox = Math.max(grow + 0.9,when(voice, "gift box", 5.0))
  const still = seconds - 1.2

  /* one layout for each stage: the week grid, then the button and the boxes */
  const L = tall
    ? {
        from: { x: 360, y: 1230, size: 72 },
        head: { left: 70, top: 250, size: 124, lines: ["Saturday", "evening"] },
        sub: { left: 70, top: 535, size: 50 },
        frame: { left: 150, top: 700, width: 860, height: 560 },
        gap: 6,
        dayAt: "top" as const,
        button: { left: 70, top: 700, width: 940, height: 236, radius: 28 },
        buttonSize: 112,
        boxes: [
          { x: 70, ground: 1960, w: 450, h: 430, at: turn + 0.15 },
          { x: 560, ground: 1960, w: 450, h: 430, at: turn + 0.4 },
          { x: 250, ground: 1530, w: 580, h: 380, at: 0 },
        ] as BoxAt[],
        ground: null as null | { left: number; width: number; top: number },
      }
    : {
        from: { x: 1634, y: 700, size: 84 },
        head: { left: 110, top: 104, size: 128, lines: ["Saturday evening"] },
        sub: { left: 110, top: 270, size: 56 },
        frame: { left: 360, top: 400, width: 1450, height: 440 },
        gap: 6,
        dayAt: "bottom" as const,
        button: { left: 110, top: 560, width: 860, height: 220, radius: 28 },
        buttonSize: 100,
        /* three boxes side by side on the 900 table line, lids from x 1030 to 1810; the last one lands in the middle */
        boxes: [
          { x: 1042, ground: 900, w: 210, h: 300, at: turn + 0.65 },
          { x: 1596, ground: 900, w: 202, h: 380, at: turn + 0.85 },
          { x: 1294, ground: 900, w: 260, h: 230, at: 0 },
        ] as BoxAt[],
        ground: { left: 1030, width: 780, top: 900 },
      }
  /* the box placed in front lands as "gift box" is said */
  L.boxes[2].at = giftBox - 0.25

  const cells = heat(SLOTS, L.frame, L.gap)
  const peak = cells.find((cell) => cell.row === PEAK.row && cell.column === PEAK.column)!
  const radius = Math.min(look.radius, 6)
  const distance = (cell: { row: number; column: number }) => Math.abs(cell.column - PEAK.column) + Math.abs(cell.row - PEAK.row)

  /* the camera: leans in toward Saturday while the week is read, then eases back for the button and boxes */
  const lean = tween(t, [0.6, turn], [0, 1], "inOut") - tween(t, [turn, still], [0, 1], "inOut")
  const zoom = 1 + 0.05 * lean
  const ox = peak.left + peak.width / 2
  const oy = peak.top + peak.height / 2

  /* the motif: square -> Saturday-evening cell -> the button */
  const square: Rect = { left: L.from.x - L.from.size / 2, top: L.from.y - L.from.size / 2, width: L.from.size, height: L.from.size, radius: 0, colour: c.accent }
  /* on "busiest" the cell itself swells about 8%, round its centre: no ring, the scale singles it out */
  const swell = 1 + 0.08 * settle(t, busiest, 14)
  const cell: Rect = { left: ox - (peak.width * swell) / 2, top: oy - (peak.height * swell) / 2, width: peak.width * swell, height: peak.height * swell, radius, colour: c.accent }
  const button: Rect = { ...L.button, colour: c.accent }
  const hop = settle(t, land, 11)
  const widen = settle(t, grow, 9)
  const motif = t < grow ? morph(hop, square, cell) : morph(widen, cell, button)
  /* the label grows with the button, so no blank blue block is ever on screen */
  const label = tween(widen, [0.4, 0.92], [0, 1], "out")

  /* the week: drawn outward from the cell between 0.45 s and "of the week", quiet on "of the week", folded at fold */
  const spread = (quiet - 0.45 - 0.45) / 7
  const pale = 0.78 + 0.08 *tween(t, [quiet, quiet + 0.6], [0, 1], "inOut")
  const born = (cell: { row: number; column: number }) => settle(t, 0.45 + distance(cell) * spread, 16)
  const folded = (cell: { row: number; column: number }) => tween(t, [fold + (7 - distance(cell)) * 0.025, fold + 0.22 + (7 - distance(cell)) * 0.025], [1, 0], "in")
  const gone = tween(t, [fold, fold + 0.25], [1, 0], "in")
  const dayName = (n: number) => Math.min(tween(t, [0.6 + Math.abs(n - PEAK.column) * spread, 1.1 + Math.abs(n - PEAK.column) * spread], [0, 1], "out"), gone)
  const timeName = (n: number) => Math.min(tween(t, [0.6 + Math.abs(n - PEAK.row) * spread, 1.1 + Math.abs(n - PEAK.row) * spread], [0, 1], "out"), gone)
  const marked = tween(t, [busiest + 0.3, busiest + 0.7], [0, 1])

  /* the tied boxes: each lifts out of its ground line, then its string draws round it */
  const kraft = mix("#C9A06A", c.bg, 0.25)
  const kraftEdge = mix("#A97F4C", c.bg, 0.2)
  const kraftSide = mix("#B98E58", c.bg, 0.15)
  const rise = (b: BoxAt) => settle(t, b.at, 13)
  const tie = (b: BoxAt) => tween(t, [b.at + 0.4, b.at + 1.0], [0, 1], "inOut")

  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: `scale(${zoom.toFixed(4)})`, transformOrigin: `${ox}px ${oy}px` }}>
        {/* the table line the boxes stand on */}
        {L.ground ? <div style={{ position: "absolute", left: L.ground.left, top: L.ground.top, width: L.ground.width, height: 3, background: alpha(c.text, 0.25), transform: `scaleX(${tween(t, [turn, turn + 0.6], [0, 1], "out").toFixed(4)})`, transformOrigin: "0 0" }} /> : null}

        {/* the tied gift boxes: they rise behind the week, which folds away to show them */}
        <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <defs>
            {L.boxes.map((b, n) => (
              <clipPath key={n} id={`ground-${n}`}>
                <rect x={b.x - 40} y={-200} width={b.w + 80} height={b.ground + 200} />
              </clipPath>
            ))}
          </defs>
          {L.boxes.map((b, n) => {
            const p = rise(b)
            if (p <= 0) return null
            return (
              <g key={n} clipPath={`url(#ground-${n})`}>
                <g transform={`translate(0 ${((1 - p) * (b.h + 20)).toFixed(2)})`}>
                  <GiftBox b={b} tie={tie(b)} kraft={kraft} edge={kraftEdge} side={kraftSide} string={c.accent} />
                </g>
              </g>
            )
          })}
        </svg>

        {/* the week: one sheet of pale blue cells with fine gutters */}
        {cells.map((one) => {
          if (one === peak) return null
          const p = Math.min(born(one), folded(one))
          if (p <= 0) return null
          return <div key={`${one.row}-${one.column}`} style={{ position: "absolute", left: one.left, top: one.top, width: one.width, height: one.height, borderRadius: radius, background: mix(c.accent, c.bg, pale), transform: `scale(${p.toFixed(4)})` }} />
        })}

        {/* day names on one side, times of day on the other */}
        {DAYS.map((day, n) => {
          const p = dayName(n)
          if (p <= 0) return null
          const col = cells[n]
          const lit = n === PEAK.column
          return (
            <div key={day} style={{ position: "absolute", left: col.left, width: col.width, top: L.dayAt === "bottom" ? L.frame.top + L.frame.height + 24 : L.frame.top - 46, display: "flex", justifyContent: "center", ...blurIn(p, 5) }}>
              <Label c={c} size={26} colour={lit ? mix(c.muted, c.text, marked) : mix(c.muted, c.bg, 0.35 * marked)}>{day}</Label>
            </div>
          )
        })}
        {TIMES.map((time, n) => {
          const p = timeName(n)
          if (p <= 0) return null
          const row = cells[n * DAYS.length]
          const lit = n === PEAK.row
          const colour = lit ? mix(c.muted, c.text, marked) : mix(c.muted, c.bg, 0.35 * marked)
          return tall ? (
            <div key={time} style={{ position: "absolute", left: 96, top: row.top + row.height / 2, transform: "translate(-50%, -50%) rotate(-90deg)", ...blurIn(p, 5) }}>
              <Label c={c} size={24} colour={colour}>{time}</Label>
            </div>
          ) : (
            <div key={time} style={{ position: "absolute", left: 110, top: row.top + row.height / 2 - 16, ...blurIn(p, 5) }}>
              <Label c={c} size={26} colour={colour}>{time}</Label>
            </div>
          )
        })}

        {/* the motif: the square, the cell, the button */}
        <div style={{ ...motif, opacity: tween(t, [0, 0.1], [0.7, 1]), display: "flex", alignItems: "center", justifyContent: "center", gap: L.buttonSize * 0.3 }}>
          {label > 0 ? (
            <>
              <span style={{ fontFamily: look.display, fontSize: L.buttonSize, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1, color: c.bg, whiteSpace: "nowrap", opacity: label, transform: `translateY(${((1 - label) * 40).toFixed(1)}px)` }}>Order early</span>
              <span style={{ fontFamily: look.display, fontSize: L.buttonSize, fontWeight: look.weight, lineHeight: 1, color: c.bg, opacity: label, transform: `translateX(${((1 - label) * -40).toFixed(1)}px)` }}>→</span>
            </>
          ) : null}
        </div>
      </div>

      {/* the claim, in the accent, then the busiest-time line */}
      {L.head.lines.map((line, n) => (
        <div key={line} style={{ position: "absolute", left: L.head.left, top: L.head.top + n * L.head.size * 1.04, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.04, color: c.accent, whiteSpace: "nowrap" }}>
          <Rise p={between(t, say + n * 0.14, seconds + 1)}>{line}</Rise>
        </div>
      ))}
      <div style={{ position: "absolute", left: L.sub.left, top: L.sub.top, fontFamily: look.display, fontSize: L.sub.size, fontWeight: 500, letterSpacing: look.tracking, lineHeight: 1.15, color: c.text, whiteSpace: "nowrap" }}>
        <Rise p={between(t, busiest - 0.1, seconds + 1)}>Our busiest time.</Rise>
      </div>
    </>
  )
}

/** A closed kraft gift box seen from the front: body, overhanging lid, blue string round both, the knot on the lid. */
function GiftBox({ b, tie, kraft, edge, side, string }: { b: BoxAt; tie: number; kraft: string; edge: string; side: string; string: string }) {
  const top = b.ground - b.h
  const lid = Math.round(b.h * 0.24)
  const over = 12
  const band = Math.max(10, b.w * 0.03)
  const mid = b.x + b.w / 2
  const across = top + lid + (b.h - lid) * 0.48
  return (
    <>
      <rect x={b.x} y={top + lid} width={b.w} height={b.h - lid} fill={kraft} />
      <rect x={b.x + b.w * 0.82} y={top + lid} width={b.w * 0.18} height={b.h - lid} fill={side} />
      <rect x={b.x} y={top + lid} width={b.w} height={10} fill={edge} opacity={0.55} />
      <rect x={b.x - over} y={top} width={b.w + over * 2} height={lid} fill={edge} />
      {/* the string: down the front first, then round the body */}
      <rect x={mid - band / 2} y={top} width={band} height={b.h * tie} fill={string} />
      <rect x={b.x} y={across - band / 2} width={b.w * tween(tie, [0.35, 1], [0, 1], "out")} height={band} fill={string} />
      <rect x={mid - band * 1.6} y={top + lid / 2 - band * 1.6} width={band * 3.2} height={band * 3.2} fill={string} opacity={tween(tie, [0.1, 0.35], [0, 1], "out")} />
    </>
  )
}
