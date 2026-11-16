import React from "react"

import { alpha, appear, blurIn, Camera, Label, mix, Shot, slide, Title, tween, type, when, type Colours, type SceneProps } from "../../src/kit"

const frac = (v: number) => v - Math.floor(v)

/* ---------- shot 1: suppliers feeding one chip factory ---------- */

type Pt = { x: number; y: number }

// A soft S-curve from a supplier to the factory, along x (wide) or y (tall).
const curve = (a: Pt, b: Pt, down: boolean) => {
  const c1 = down ? { x: a.x, y: (a.y + b.y) / 2 } : { x: (a.x + b.x) / 2, y: a.y }
  const c2 = down ? { x: b.x, y: (a.y + b.y) / 2 } : { x: (a.x + b.x) / 2, y: b.y }
  const at = (u: number): Pt => {
    const v = 1 - u
    return {
      x: v * v * v * a.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * b.x,
      y: v * v * v * a.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * b.y,
    }
  }
  return { d: `M ${a.x} ${a.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.x} ${b.y}`, at }
}

const SUPPLIERS = ["Chemicals", "Materials", "Machines", "Wafers"]

// The factory floor in its own units: u runs in from the side the supply lines enter, v across it.
// The upper bays are fed by the Chemicals line (its pipe runs along v = 0.25); a corridor splits the floor.
type Bay = { u0: number; u1: number; v0: number; v1: number; fed: boolean }
const BAYS: Bay[] = [
  { u0: 0.07, u1: 0.4, v0: 0.06, v1: 0.44, fed: true },
  { u0: 0.43, u1: 0.93, v0: 0.06, v1: 0.225, fed: true },
  { u0: 0.43, u1: 0.65, v0: 0.275, v1: 0.44, fed: true },
  { u0: 0.68, u1: 0.93, v0: 0.275, v1: 0.44, fed: true },
  { u0: 0.07, u1: 0.27, v0: 0.56, v1: 0.94, fed: false },
  { u0: 0.3, u1: 0.7, v0: 0.56, v1: 0.77, fed: false },
  { u0: 0.3, u1: 0.7, v0: 0.8, v1: 0.94, fed: false },
  { u0: 0.73, u1: 0.93, v0: 0.56, v1: 0.94, fed: false },
]
const ENTRY_V = [0.25, 0.62, 0.75, 0.88]

const Network: React.FC<{ c: Colours; t: number; W: number; H: number; tall: boolean; feed: number }> = ({ c, t, W, H, tall, feed }) => {
  const sz = type(tall)
  // The factory, seen from above as a floor plan.
  const fab = tall ? { x: 130, y: 1010, w: 820, h: 1000 } : { x: 1250, y: 250, w: 520, h: 600 }
  // Floor units to stage pixels. Tall: lines enter from the top, leaving room for the factory's name.
  const at = (u: number, v: number): Pt => (tall ? { x: fab.x + v * fab.w, y: fab.y + (0.1 + u * 0.9) * fab.h } : { x: fab.x + u * fab.w, y: fab.y + v * fab.h })
  const nodes: Pt[] = SUPPLIERS.map((_, k) => (tall ? { x: 175 + k * 243, y: 760 } : { x: 900, y: 300 + k * 160 }))
  const ends: Pt[] = SUPPLIERS.map((_, k) => (tall ? { x: fab.x + ENTRY_V[k] * fab.w, y: fab.y } : { x: fab.x, y: fab.y + ENTRY_V[k] * fab.h }))
  const fabOn = appear(t, 0.05, 0.7)
  // The copper process pipe inside the factory, drawn on as the first chemicals arrive.
  const pipe = tween(t, [feed - 0.1, feed + 0.5], [0, 1], "out")
  const pA = ends[0]
  const pB = at(0.93, ENTRY_V[0])
  const corr0 = at(0.03, 0.475)
  const corr1 = at(0.97, 0.525)
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {/* the factory */}
        <g opacity={fabOn}>
          <rect x={fab.x} y={fab.y} width={fab.w} height={fab.h} fill={mix(c.bg, c.text, 0.05)} stroke={alpha(c.text, 0.5)} strokeWidth={2} />
          <rect x={fab.x + 18} y={fab.y + 18} width={fab.w - 36} height={fab.h - 36} fill="none" stroke={alpha(c.text, 0.18)} strokeWidth={1.2} />
          {/* the central corridor */}
          {tall ? (
            <>
              <line x1={corr0.x} y1={corr0.y} x2={corr0.x} y2={corr1.y} stroke={alpha(c.text, 0.22)} strokeWidth={1.2} strokeDasharray="10 8" />
              <line x1={corr1.x} y1={corr0.y} x2={corr1.x} y2={corr1.y} stroke={alpha(c.text, 0.22)} strokeWidth={1.2} strokeDasharray="10 8" />
            </>
          ) : (
            <>
              <line x1={corr0.x} y1={corr0.y} x2={corr1.x} y2={corr0.y} stroke={alpha(c.text, 0.22)} strokeWidth={1.2} strokeDasharray="10 8" />
              <line x1={corr0.x} y1={corr1.y} x2={corr1.x} y2={corr1.y} stroke={alpha(c.text, 0.22)} strokeWidth={1.2} strokeDasharray="10 8" />
            </>
          )}
          {BAYS.map((b, i) => {
            const p0 = at(b.u0, b.v0)
            const p1 = at(b.u1, b.v1)
            const x = Math.min(p0.x, p1.x)
            const y = Math.min(p0.y, p1.y)
            const w = Math.abs(p1.x - p0.x)
            const h = Math.abs(p1.y - p0.y)
            const p = appear(t, 0.25 + i * 0.04, 0.5)
            // Only the bays on the Chemicals line light up, in order along the pipe.
            const warm = b.fed ? tween(t, [feed + 0.15 + b.u0 * 0.6, feed + 0.75 + b.u0 * 0.6], [0, 1], "out") : 0
            return (
              <g key={i} opacity={p}>
                <rect x={x} y={y} width={w} height={h} fill={b.fed ? alpha(c.accent, 0.04 + 0.24 * warm) : alpha(c.text, 0.03)} stroke={b.fed ? mix(alpha(c.text, 0.3), c.accent, warm) : alpha(c.text, 0.26)} strokeWidth={b.fed ? 1.2 + warm * 0.8 : 1.2} />
              </g>
            )
          })}
          <line x1={pA.x} y1={pA.y} x2={pA.x + (pB.x - pA.x) * pipe} y2={pA.y + (pB.y - pA.y) * pipe} stroke={c.accent} strokeWidth={3} />
        </g>

        {/* supply lines drawing themselves, then shipments travelling them */}
        {nodes.map((n, k) => {
          const cv = curve(n, ends[k], tall)
          const draw = tween(t, [0.6 + k * 0.15, 1.5 + k * 0.15], [0, 1], "out")
          const key = k === 0
          const stroke = key ? c.accent : alpha(c.text, 0.45)
          const flows = draw >= 1 ? [0, 0.34, 0.67] : []
          return (
            <g key={k}>
              <path d={cv.d} fill="none" stroke={stroke} strokeWidth={key ? 3 : 1.8} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} />
              <circle cx={n.x} cy={n.y} r={tall ? 14 : 12} fill={c.bg} stroke={stroke} strokeWidth={2.5} opacity={appear(t, 0.5 + k * 0.15, 0.4)} />
              {flows.map((ph, j) => {
                const u = frac((t - 1.5) / 1.6 + ph + k * 0.13)
                const p = cv.at(u)
                const fade = Math.min(1, u * 8, (1 - u) * 8)
                return <rect key={j} x={p.x - 7} y={p.y - 7} width={14} height={14} fill={key ? c.accent : c.text} opacity={fade * appear(t, 1.5 + k * 0.15, 0.4)} />
              })}
            </g>
          )
        })}
      </svg>

      {/* names of the suppliers, and of the factory */}
      {nodes.map((n, k) => {
        const p = appear(t, 0.7 + k * 0.15, 0.5)
        return (
          <Label
            key={k}
            c={c}
            size={sz.label}
            colour={k === 0 ? c.accent : c.muted}
            style={{ position: "absolute", ...(tall ? { left: n.x - 120, width: 240, textAlign: "center", top: n.y - 70 } : { left: n.x - 20, top: n.y - 56 }), ...blurIn(p, 6) }}
          >
            {SUPPLIERS[k]}
          </Label>
        )
      })}
      <Label c={c} size={sz.label} colour={c.text} style={{ position: "absolute", ...(tall ? { left: fab.x + 0.3 * fab.w, top: fab.y + 50 } : { left: fab.x, top: fab.y - 52 }), ...blurIn(appear(t, 0.3, 0.5), 6) }}>
        Chip factory
      </Label>
    </>
  )
}

/* ---------- shot 2: a delivery schedule, every slot filled on time ---------- */

// Deliveries per lane, in the order of SUPPLIERS: Chemicals arrive every day.
const PLAN: number[][] = [
  [0, 1, 2, 3, 4, 5],
  [0, 2, 4],
  [1, 3, 5],
  [2, 5],
]
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

const Schedule: React.FC<{ c: Colours; t: number; W: number; H: number; tall: boolean; from: number; to: number }> = ({ c, t, W, H, tall, from, to }) => {
  const sz = type(tall)
  // Wide: days run across, the Chemicals lane is the hero. Tall: days run down, the lane rules to the bottom edge.
  const g = tall
    ? { start: 520, step: 120, lane0: 210, lanes: [200, 200, 200, 200] }
    : { start: 440, step: 228, lane0: 360, lanes: [190, 100, 100, 100] }
  const laneTop = (m: number) => g.lane0 + g.lanes.slice(0, m).reduce((a, b) => a + b, 0)
  const dayC = (d: number) => g.start + d * g.step + g.step / 2
  const laneC = (m: number) => laneTop(m) + g.lanes[m] / 2
  const along = tween(t, [from + 0.3, to - 0.25], [g.start, g.start + DAYS.length * g.step], "inOut")
  const xy = (m: number, d: number) => (tall ? { x: laneC(m), y: dayC(d) } : { x: dayC(d), y: laneC(m) })
  const hero = (m: number) => !tall && m === 0
  const dim = (m: number) => (tall || m === 0 ? 1 : 0.4)
  const bw = tall ? 92 : 84
  const bh = tall ? 62 : 54
  const lanesEnd = laneTop(PLAN.length)
  const daysEnd = g.start + DAYS.length * g.step
  return (
    <>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {/* lane rules and day ticks */}
        {Array.from({ length: PLAN.length + 1 }, (_, m) => {
          const v = laneTop(m)
          const p = tween(t, [from + 0.05 + m * 0.06, from + 0.75 + m * 0.06], [0, 1], "out")
          return tall ? (
            <line key={m} x1={v} y1={g.start} x2={v} y2={g.start + (H + 40 - g.start) * p} stroke={alpha(c.text, 0.2)} strokeWidth={1.2} />
          ) : (
            <line key={m} x1={g.start - 330} y1={v} x2={g.start - 330 + (daysEnd - g.start + 330) * p} y2={v} stroke={alpha(c.text, 0.2)} strokeWidth={1.2} />
          )
        })}
        {DAYS.map((_, d) => {
          const v = g.start + d * g.step
          const p = appear(t, from + 0.2 + d * 0.05, 0.5)
          return tall ? (
            <line key={d} x1={g.lane0 - 14} y1={v} x2={g.lane0} y2={v} stroke={alpha(c.text, 0.4)} strokeWidth={1.2} opacity={p} />
          ) : (
            <line key={d} x1={v} y1={g.lane0 - 14} x2={v} y2={lanesEnd} stroke={alpha(c.text, 0.1)} strokeWidth={1} opacity={p} />
          )
        })}

        {/* each expected delivery: an outline until it lands, then a crate */}
        {PLAN.map((days, m) =>
          days.map((d) => {
            const { x, y } = xy(m, d)
            const reach = dayC(d) - g.step * 0.25
            const ghost = appear(t, from + 0.35 + d * 0.05, 0.4)
            const land = tween(along, [reach, reach + g.step * 0.4], [0, 1], "out")
            const on = along >= reach ? 1 : 0
            const s = on ? 0.7 + 0.3 * land : 1
            const big = hero(m)
            const w = big ? bw * 2 : bw
            const h = big ? bh * 2 : bh
            return (
              <g key={`${m}-${d}`} opacity={dim(m)}>
                <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={4} fill="none" stroke={alpha(c.text, 0.32)} strokeWidth={1.4} strokeDasharray="6 6" opacity={ghost * (1 - on)} />
                {on ? (
                  <g transform={`translate(${x} ${y}) scale(${s.toFixed(4)})`} opacity={Math.min(1, land * 1.6)}>
                    <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={4} fill={big ? alpha(c.accent, 0.28) : mix(c.bg, c.text, 0.16)} stroke={big ? c.accent : alpha(c.text, 0.75)} strokeWidth={big ? 2.2 : 1.6} />
                    <line x1={-w / 2} y1={0} x2={w / 2} y2={0} stroke={big ? alpha(c.accent, 0.8) : alpha(c.text, 0.45)} strokeWidth={1.2} />
                    <line x1={0} y1={-h / 2} x2={0} y2={h / 2} stroke={big ? alpha(c.accent, 0.8) : alpha(c.text, 0.45)} strokeWidth={1.2} />
                  </g>
                ) : null}
              </g>
            )
          }),
        )}

        {/* the clock: a copper line sweeping through the week */}
        {tall ? (
          <g opacity={appear(t, from + 0.25, 0.3)}>
            <line x1={g.lane0 - 30} y1={along} x2={lanesEnd} y2={along} stroke={c.accent} strokeWidth={3} />
            <circle cx={g.lane0 - 30} cy={along} r={8} fill={c.accent} />
          </g>
        ) : (
          <g opacity={appear(t, from + 0.25, 0.3)}>
            <line x1={along} y1={g.lane0 - 30} x2={along} y2={lanesEnd + 10} stroke={c.accent} strokeWidth={3} />
            <circle cx={along} cy={g.lane0 - 30} r={8} fill={c.accent} />
          </g>
        )}
      </svg>

      {/* lane names and day names */}
      {SUPPLIERS.map((name, m) => {
        const p = appear(t, from + 0.1 + m * 0.07, 0.5)
        return (
          <Label
            key={m}
            c={c}
            size={sz.label}
            colour={hero(m) ? c.accent : c.muted}
            style={{ position: "absolute", ...(tall ? { left: laneC(m) - 100, width: 200, textAlign: "center", top: g.start - 50 } : { left: 110, top: laneC(m) - 16 }), ...slide(p, "right", 30), opacity: Math.min(1, p * 1.6) * dim(m) }}
          >
            {name}
          </Label>
        )
      })}
      {DAYS.map((name, d) => {
        if (tall && dayC(d) > 1240) return null
        const p = appear(t, from + 0.2 + d * 0.05, 0.5)
        return (
          <Label
            key={d}
            c={c}
            size={sz.label}
            colour={alpha(c.text, 0.55)}
            style={{ position: "absolute", ...(tall ? { left: 70, top: dayC(d) - 16 } : { left: dayC(d) - 60, width: 120, textAlign: "center", top: g.lane0 - 74 }), opacity: p }}
          >
            {name}
          </Label>
        )
      })}
    </>
  )
}

/* ---------- shot 3: the production line, seen from above, stalling at a gap ---------- */

const Line3: React.FC<{ c: Colours; t: number; W: number; H: number; tall: boolean; from: number; gapAt: number; stall: number }> = ({ c, t, W, H, tall, from, gapAt, stall }) => {
  // The tall stage draws the line about 1.8x larger so it spans the frame's width.
  const k = tall ? 1.8 : 1
  const v = 300 * k // px per second
  const L = 0.7 // seconds to come to rest
  const T = stall - L * 0.6
  const run = Math.max(0, Math.min(t, T) - from)
  const tau = Math.max(0, Math.min(t - T, L))
  const dist = v * run + v * (tau - (tau * tau) / (2 * L))
  const total = v * (T - from) + (v * L) / 2

  const pitch = tall ? 440 : 240
  const size = tall ? 320 : 172
  const half = tall ? 240 : 125
  const S = tall ? 1260 : 1310 // the station, along the line
  const sw = tall ? 600 : 300
  const over = tall ? 230 : 60 // how far the station reaches past the belt
  const inset = 26 * k
  const gapIndex = 4
  const rest = S - sw / 2 - pitch * 0.62 // where the gap comes to rest: the station's empty input
  const X0 = rest + gapIndex * pitch - total
  const start = tall ? 520 : -300
  const stopped = tween(t, [stall - 0.1, stall + 0.3], [0, 1], "out")
  const gapShow = tween(t, [gapAt, gapAt + 0.5], [0, 1], "out")
  const frame = tall ? `translate(540 0) rotate(90)` : `translate(0 ${H * 0.6})`
  const work = frac((t - from) / 0.9)
  const bar = stopped > 0 ? frac((T - from) / 0.9) : work

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <defs>
        <clipPath id="s02-wafer">
          <circle cx={0} cy={0} r={size * 0.36} />
        </clipPath>
        <clipPath id="s02-belt">
          <rect x={start} y={-half - 20} width={2600} height={half * 2 + 40} />
        </clipPath>
      </defs>
      <g transform={frame}>
        <g clipPath="url(#s02-belt)">
          {/* belt and rollers */}
          <rect x={start} y={-half} width={2600} height={half * 2} fill={mix(c.bg, c.text, 0.04)} />
          {Array.from({ length: 70 }, (_, j) => {
            const r = 40 * k
            const x = start + j * r + frac(dist / r) * r - r
            return <line key={j} x1={x} y1={-half} x2={x} y2={half} stroke={alpha(c.text, 0.08)} strokeWidth={2 * k} />
          })}
          <line x1={start} y1={-half} x2={start + 2600} y2={-half} stroke={alpha(c.text, 0.45)} strokeWidth={2} />
          <line x1={start} y1={half} x2={start + 2600} y2={half} stroke={alpha(c.text, 0.45)} strokeWidth={2} />

          {/* wafer carriers */}
          {Array.from({ length: 20 }, (_, n) => {
            const i = n - 6
            const x = X0 - i * pitch + dist
            if (x < start - size || x > 2400) return null
            if (i === gapIndex) {
              return (
                <rect key={i} x={x - size / 2} y={-size / 2} width={size} height={size} rx={16 * k} fill={alpha(c.accent, 0.12 * gapShow)} stroke={c.accent} strokeWidth={3 * k} strokeDasharray={`${14 * k} ${10 * k}`} opacity={gapShow} />
              )
            }
            const inside = Math.abs(x - S) < sw / 2 + size / 2 - 10
            return (
              <g key={i} transform={`translate(${x} 0)`} opacity={inside ? 0.35 : 1}>
                <rect x={-size / 2} y={-size / 2} width={size} height={size} rx={16 * k} fill={mix(c.bg, c.text, 0.1)} stroke={alpha(c.text, 0.42)} strokeWidth={1.6 * k} />
                <circle r={size * 0.36} fill={mix(c.bg, c.text, 0.2)} stroke={alpha(c.text, 0.6)} strokeWidth={1.4} />
                <g clipPath="url(#s02-wafer)">
                  {Array.from({ length: 7 }, (_, j) => {
                    const o = (j - 3) * size * 0.1
                    return (
                      <g key={j}>
                        <line x1={o} y1={-size} x2={o} y2={size} stroke={alpha(c.text, 0.22)} strokeWidth={1} />
                        <line x1={-size} y1={o} x2={size} y2={o} stroke={alpha(c.text, 0.22)} strokeWidth={1} />
                      </g>
                    )
                  })}
                </g>
                <circle r={size * 0.36} fill="none" stroke={alpha(c.accent, 0.5)} strokeWidth={1.2} />
                <rect x={-size / 2 + 14 * k} y={-6 * k} width={8 * k} height={12 * k} fill={alpha(c.text, 0.4)} />
              </g>
            )
          })}
        </g>

        {/* the process tool over the belt */}
        <g>
          <rect x={S - sw / 2} y={-half - over} width={sw} height={half * 2 + over * 2} fill={mix(c.bg, c.text, 0.12)} stroke={alpha(c.text, 0.6)} strokeWidth={2 * k} />
          <rect x={S - sw / 2 + inset} y={-half - over + inset} width={sw - inset * 2} height={half * 2 + over * 2 - inset * 2} fill={mix(c.bg, c.text, 0.05)} stroke={alpha(c.text, 0.25)} strokeWidth={1.2 * k} />
          <circle cx={S} cy={0} r={size * 0.38} fill="none" stroke={alpha(c.text, 0.3 * (1 - stopped) + 0.12)} strokeWidth={1.4 * k} strokeDasharray={`${5 * k} ${7 * k}`} />
          {/* work in progress, frozen when the line stops */}
          <rect x={S - sw / 2 + inset} y={half + over - inset - 18 * k} width={(sw - inset * 2) * bar} height={8 * k} fill={mix(c.good, c.bad, stopped)} />
          <circle cx={S + sw / 2 - inset - 10 * k} cy={-half - over + inset + 14 * k} r={10 * k} fill={mix(c.good, c.bad, stopped)} />
        </g>
      </g>
    </svg>
  )
}

/* ---------- the scene ---------- */

export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const sz = type(tall)
  const b1 = when(voice, "machines and", 3.5) - 0.1
  const b2 = when(voice, "every time", 6.2) - 0.1
  const suppliers = when(voice, "suppliers", 2.3)
  const gapAt = when(voice, "or production", 7.2)
  const stall = when(voice, "stalls", 7.7)

  return (
    <>
      {/* Shot 1: a chip factory fed by its suppliers */}
      <Shot t={t} from={0} to={b1} W={W} H={H} enter="cut">
        <Camera t={t} seconds={seconds} W={W} H={H} from={0} to={b1} move="push" amount={0.05} origin={tall ? "50% 70%" : "75% 50%"}>
          <Network c={c} t={t} W={W} H={H} tall={tall} feed={suppliers} />
        </Camera>
        {tall ? (
          <Title c={c} t={t} tall at={0.15} size={sz.display} top={250} eyebrow="The weak link">
            Chip factories need steady <b>supply</b>
          </Title>
        ) : (
          <Title c={c} t={t} tall={false} at={0.15} size={sz.display} left={110} top={120} width={700} eyebrow="The weak link">
            Chip factories need steady <b>supply</b>
          </Title>
        )}
      </Shot>

      {/* Shot 2: the week's deliveries, each landing as the clock reaches it */}
      <Shot t={t} from={b1} to={b2} W={W} H={H}>
        <Camera t={t} seconds={seconds} W={W} H={H} from={b1} to={b2} move="push" amount={0.04} origin="50% 60%">
          <Schedule c={c} t={t} W={W} H={H} tall={tall} from={b1} to={b2} />
        </Camera>
        {tall ? (
          <Title c={c} t={t} tall at={b1 + 0.05} size={sz.display} top={250}>
            Materials must arrive on <b>time</b>
          </Title>
        ) : (
          <Title c={c} t={t} tall={false} at={b1 + 0.05} size={sz.display} left={110} top={110} width={1300}>
            Materials must arrive on <b>time</b>
          </Title>
        )}
      </Shot>

      {/* Shot 3: the line from above, a gap arriving, production stalling */}
      <Shot t={t} from={b2} to={seconds} W={W} H={H}>
        <Camera t={t} seconds={seconds} W={W} H={H} from={b2} move="left" amount={0.03}>
          <Line3 c={c} t={t} W={W} H={H} tall={tall} from={b2} gapAt={gapAt} stall={stall} />
        </Camera>
        {tall ? (
          <Title c={c} t={t} tall at={b2 + 0.05} size={sz.display} top={250}>
            Gaps can stall <b>production</b>
          </Title>
        ) : (
          <Title c={c} t={t} tall={false} at={b2 + 0.05} size={sz.display} left={110} top={120} width={1100}>
            Gaps can stall <b>production</b>
          </Title>
        )}
      </Shot>
    </>
  )
}
