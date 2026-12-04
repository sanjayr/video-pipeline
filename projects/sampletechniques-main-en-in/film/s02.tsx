import React from "react"

import { alpha, along, appear, between, blurIn, Camera, drawn, Label, onBeat, plot, Rise, settle, tween, when, type SceneProps } from "../../src/kit"

/**
 * s02 "Orders in a year" (minimal look, 8.2 seconds).
 *
 * The motif is the coral pin s01 left on New York. It stands on the chart's first month and rounds into a solid dot:
 * the head of the orders line, with "12,000" set above it. Shot 2: gridlines rule in and the dot rides the line up
 * through twelve months, the soft coral area filling beneath it. Shot 3: at the top it grows large, "52,000" takes
 * the headline's place on its level, a navy bar drops from it to the 12,000 level and "over 4×" arrives; the camera
 * pushes toward it all the while. Then the line runs back into it and the scene ends on the large dot alone, at the top.
 *
 * Only the two stated figures are shown; the months between are a smooth sample curve, labelled "Sample figures".
 */

const FROM = 12
const TO = 52
/* a smooth sample climb between the two stated figures (thousands); never shown as numbers */
const MONTHS = Array.from({ length: 12 }, (_, i) => FROM * Math.pow(TO / FROM, Math.pow(i / 11, 1.25)))
const MARKS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]

/* the pin and the dot share one outline of four curves, so one can become the other point by point */
type Pt = [number, number]
function pinPoints(h: number, r: number): Pt[] {
  const k = 0.552
  const p: Pt[] = [
    [0, 0],
    [0.3 * r, -0.4 * h], [r, -h + 0.75 * r], [r, -h],
    [r, -h - k * r], [k * r, -h - r], [0, -h - r],
    [-k * r, -h - r], [-r, -h - k * r], [-r, -h],
    [-r, -h + 0.75 * r], [-0.3 * r, -0.4 * h], [0, 0],
  ]
  /* centred on the head, so the head stays where the dot will be */
  return p.map(([x, y]) => [x, y + h])
}
function dotPoints(r: number): Pt[] {
  const k = 0.552
  return [
    [0, r],
    [k * r, r], [r, k * r], [r, 0],
    [r, -k * r], [k * r, -r], [0, -r],
    [-k * r, -r], [-r, -k * r], [-r, 0],
    [-r, k * r], [-k * r, r], [0, r],
  ]
}
const blend = (a: Pt[], b: Pt[], m: number): Pt[] => a.map((q, i) => [q[0] + (b[i][0] - q[0]) * m, q[1] + (b[i][1] - q[1]) * m])
function outline(points: Pt[], x: number, y: number): string {
  const f = (q: Pt) => `${(x + q[0]).toFixed(1)} ${(y + q[1]).toFixed(1)}`
  let d = `M${f(points[0])}`
  for (let i = 1; i < points.length; i += 3) d += ` C${f(points[i])} ${f(points[i + 1])} ${f(points[i + 2])}`
  return d + " Z"
}

export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look

  /* the moments of the scene */
  const round = 0.25
  const head = on(0.5)
  const twelve = when(voice, "twelve thousand", 1.9)
  const draw = Math.max(twelve + 0.3, 2.2)
  const top = Math.max(draw + 1.6, when(voice, "fifty-two thousand", 3.7) + 0.35)
  const four = Math.max(top + 0.6, when(voice, "four times", 5.4))
  const leave = seconds - 0.8

  /* one layout for each stage */
  const L = tall
    ? {
        frame: { left: 90, top: 600, width: 840, height: 620 },
        ticks: { left: 950, size: 28 },
        marks: { top: 1238, size: 28, every: 2 },
        head: { left: 66, top: 250, size: 120 },
        sub: { left: 70, top: 392 },
        figure: { left: 58, top: 240, size: 230 },
        orders: { left: 70, top: 484 },
        over: { size: 120 },
        tag: { size: 120, dy: -210 },
        clear: 400,
        levelFrom: 70,
        small: 28,
        pin: [74, 30],
        dot: 24,
        big: 62,
        stroke: 10,
        floorToBottom: true,
      }
    : {
        frame: { left: 130, top: 330, width: 1540, height: 520 },
        ticks: { left: 1700, size: 22 },
        marks: { top: 872, size: 22, every: 1 },
        head: { left: 106, top: 96, size: 120 },
        sub: { left: 112, top: 246 },
        figure: { left: 102, top: 96, size: 230 },
        orders: { left: 900, top: 168 },
        over: { size: 120 },
        tag: { size: 120, dy: -150 },
        clear: 420,
        levelFrom: 830,
        small: 22,
        pin: [64, 26],
        dot: 22,
        big: 58,
        stroke: 8,
        floorToBottom: false,
      }
  const F = L.frame
  const floor = F.top + F.height
  const chart = plot(MONTHS, F, { from: 0, to: 60, smooth: true })
  const start = chart.at(0)
  const end = chart.at(11)

  /* the line: drawn up to the top, then run back from the start into the dot */
  const p = tween(t, [draw, top], [0, 1], "inOut")
  const erase = tween(t, [leave, leave + 0.55], [0, 1], "in")
  const tipAt = along(chart.line, p)
  const tip = t < draw ? start : tipAt
  const tail = along(chart.line, erase)
  const reached = Math.round(p * 11)

  /* the motif: the pin rounds into the head, rides, and grows large at the top */
  const r = L.dot + (L.big - L.dot) * settle(t, top - 0.1, 14)
  const shape = blend(pinPoints(L.pin[0], L.pin[1]), dotPoints(r), settle(t, round, 14))
  const hole = 1 - tween(t, [round, round + 0.4], [0, 1], "inOut")

  /* the frame of the chart */
  const grid = (n: number) => Math.min(tween(t, [0.35 + n * 0.09, 1.0 + n * 0.09], [0, 1], "out"), tween(t, [leave + n * 0.05, leave + 0.35 + n * 0.05], [1, 0], "in"))
  const marks = (n: number) => Math.min(appear(t, 0.7 + n * 0.04, 0.5), tween(t, [leave, leave + 0.3], [1, 0], "in"))
  const floorP = Math.min(tween(t, [round + 0.2, round + 1.1], [0, 1], "out"), tween(t, [leave + 0.1, leave + 0.55], [1, 0], "in"))

  /* shot 3: the climb measured */
  const bar = Math.min(tween(t, [four - 0.2, four + 0.4], [0, 1], "out"), tween(t, [leave, leave + 0.3], [1, 0], "in"))
  const levelP = Math.min(tween(t, [top + 0.1, top + 0.8], [0, 1], "out"), tween(t, [leave, leave + 0.3], [1, 0], "in"))
  const startLevel = Math.min(tween(t, [four - 0.3, four + 0.5], [0, 1], "out"), tween(t, [leave, leave + 0.3], [1, 0], "in"))

  const mono: React.CSSProperties = { fontFamily: look.numeral, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.045em", whiteSpace: "nowrap", lineHeight: 1 }
  const origin = `${((end.x / W) * 100).toFixed(1)}% ${((end.y / H) * 100).toFixed(1)}%`

  return (
    <>
      <Camera t={t} seconds={seconds} W={W} H={H} from={0} to={seconds} amount={0.05} origin={origin}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <defs>
            <clipPath id="s02-swept">
              <rect x={tail.x} y={0} width={Math.max(0, tip.x - tail.x)} height={H} />
            </clipPath>
          </defs>

          {/* gridlines at the scale's round values */}
          {/* gridlines at the scale's round values; the lower two leave room for "12,000" */}
          {[20, 40, 60].map((v, n) => {
            const x1 = v < 60 ? start.x + L.clear : F.left
            return <line key={v} x1={x1} x2={x1 + (F.left + F.width - x1) * grid(n)} y1={chart.y(v)} y2={chart.y(v)} stroke={c.hair} strokeWidth={2} />
          })}

          {/* the soft solid area under the line (on the tall stage it runs on to the bottom edge, under the months passed) */}
          {p > 0 && erase < 1 ? (
            <g clipPath="url(#s02-swept)">
              <path d={chart.area} fill={alpha(c.accent, 0.24)} />
              {L.floorToBottom ? <rect x={F.left} y={floor} width={F.width} height={H - floor} fill={alpha(c.accent, 0.24)} /> : null}
            </g>
          ) : null}

          {/* the floor, drawn out from the dot */}
          <line x1={F.left} x2={F.left + F.width * floorP} y1={floor} y2={floor} stroke={alpha(c.text, 0.55)} strokeWidth={2.5} />

          {/* the 12,000 level, and the bar that measures the climb */}
          {startLevel > 0 ? <line x1={start.x} x2={start.x + (end.x - start.x) * startLevel} y1={start.y} y2={start.y} stroke={alpha(c.text, 0.6)} strokeWidth={3} strokeDasharray="3 12" strokeLinecap="round" /> : null}
          {levelP > 0 ? <line x1={L.levelFrom} x2={L.levelFrom + (end.x - L.levelFrom) * levelP} y1={end.y} y2={end.y} stroke={alpha(c.text, 0.6)} strokeWidth={3} strokeDasharray="3 12" strokeLinecap="round" /> : null}
          {bar > 0 ? <rect x={end.x - 5} y={end.y} width={10} height={(start.y - end.y) * bar} fill={c.text} /> : null}

          {/* the line */}
          {p > 0 && erase < 1 ? (
            <path d={chart.line} fill="none" stroke={c.accent} strokeWidth={L.stroke} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={erase > 0 ? -erase : 1 - p} />
          ) : null}

          {/* the motif */}
          <path d={outline(shape, tip.x, tip.y)} fill={c.accent} />
          {hole > 0 ? <circle cx={tip.x} cy={tip.y} r={L.pin[1] * 0.38 * hole} fill={c.bg} /> : null}
        </svg>

        {/* the scale's values, at the right */}
        {[20, 40, 60].map((v, n) => (
          <div key={v} style={{ position: "absolute", left: L.ticks.left, top: chart.y(v) - L.ticks.size * 0.6, fontFamily: look.mono, fontSize: L.ticks.size, letterSpacing: "0.06em", color: c.muted, opacity: grid(n) }}>
            {v}K
          </div>
        ))}

        {/* the months, each lighting as the dot passes it */}
        {MARKS.map((m, n) => {
          if (n % L.marks.every && n !== 11) return null
          const x = chart.at(n).x
          const passed = n <= reached && p > 0
          return (
            <div key={m} style={{ position: "absolute", left: x - 50, width: 100, top: L.marks.top, textAlign: "center", fontFamily: look.mono, fontSize: L.marks.size, letterSpacing: "0.1em", color: passed ? c.text : c.muted, opacity: marks(n) * (passed ? 1 : 0.6) }}>
              {m}
            </div>
          )
        })}

        {/* 12,000 above the first month */}
        <div style={{ position: "absolute", left: start.x - 8, top: start.y + L.tag.dy, ...mono, fontSize: L.tag.size, fontWeight: look.weight, color: c.text }}>
          <Rise p={between(t, twelve, leave + 0.1)}>12,000</Rise>
        </div>

        {/* "over 4×" beside the navy bar it measures */}
        <div style={{ position: "absolute", right: W - (end.x - 36), top: (start.y + end.y) / 2, transform: "translateY(-50%)", fontFamily: look.display, fontSize: L.over.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1, whiteSpace: "nowrap", color: c.text, textAlign: "right" }}>
          <Rise p={between(t, four, leave + 0.15)}>
            <span style={{ fontSize: 44, fontWeight: 400, color: c.muted, marginRight: 18 }}>over</span>4×
          </Rise>
        </div>
      </Camera>

      {/* shot 1 and 2: the line */}
      <div style={{ position: "absolute", left: L.head.left, top: L.head.top, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.1, whiteSpace: "nowrap", color: c.text }}>
        <Rise p={between(t, head, top - 0.05)}>Orders a month</Rise>
      </div>
      <div style={{ position: "absolute", ...L.sub, ...blurIn(between(t, head + 0.4, top - 0.05, 0.5, 0.25), 6) }}>
        <Label c={c} size={L.small}>One year · sample figures</Label>
      </div>

      {/* shot 3: the figure the dot arrived at */}
      <div style={{ position: "absolute", left: L.figure.left, top: L.figure.top, ...mono, fontSize: L.figure.size, fontWeight: look.weight, color: c.accent }}>
        <Rise p={between(t, top, leave + 0.15)}>52,000</Rise>
      </div>
      <div style={{ position: "absolute", ...L.orders, ...blurIn(between(t, top, leave + 0.1, 0.5, 0.25), 6) }}>
        <div style={{ fontFamily: look.display, fontSize: 44, fontWeight: 400, letterSpacing: "-0.01em", color: c.text, whiteSpace: "nowrap" }}>orders a month</div>
        <Label c={c} size={L.small} style={{ marginTop: 12 }}>Sample figures</Label>
      </div>
    </>
  )
}
