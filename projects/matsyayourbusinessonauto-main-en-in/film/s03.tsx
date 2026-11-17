import React from "react"

import { alpha, appear, between, Camera, countTo, Label, mix, onBeat, Rise, settle, tween, when, type SceneProps } from "../../src/kit"

/* sample data: today's balance and the monthly burn (lakh), and the ninety-day forecast, one knot every ten days */
const BALANCE = 24.8
const BURN = 3.8
const KNOTS = [24.8, 26.4, 25.6, 28.8, 27.4, 23.0, 17.8, 11.6, 7.4, 12.6]
const MIN = 10
const TOP = 35
const WARN_DAY = 60
const ACCOUNTS = [
  { name: "Current account ··4821", amount: 1240500 },
  { name: "Payroll account ··1093", amount: 618200 },
  { name: "Collections ··7710", amount: 402300 },
  { name: "Tax account ··3302", amount: 219000 },
]

/** The forecast balance (lakh) on day `d`: a Catmull-Rom curve through the knots. */
const bal = (d: number) => {
  const x = Math.max(0, Math.min(90, d)) / 10
  const i = Math.min(8, Math.floor(x))
  const u = x - i
  const k = (n: number) => KNOTS[Math.max(0, Math.min(KNOTS.length - 1, n))]
  const [p0, p1, p2, p3] = [k(i - 1), k(i), k(i + 1), k(i + 2)]
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u)
}
/** The first day the forecast falls below the minimum balance. */
const SHORT_DAY = (() => {
  for (let d = 0; d <= 90; d += 0.25) if (bal(d) < MIN) return Math.round(d)
  return 90
})()

type Sh = { x: number; y: number; w: number; h: number; r: number }
type Frame = { x0: number; x1: number; top: number; floor: number; fill: number }

/**
 * s03, "Fin Shield protects cash" (minimal look, 11.1 seconds).
 *
 * The motif is the saffron block s02 left in the middle. It thins and stretches into a bar along the chart's floor,
 * then draws back into a small tip at today's balance and rides the ninety-day forecast to its end, counting the days.
 * On "warns you" it glides back to day 60 and swells into the warning marker as the shortage below ₹10L is coloured.
 * On "runway and burn" the whole chart lifts and flattens into the top half (on the tall stage it sinks to the bottom
 * edge); the two figures rise beside it, the ledger of bank accounts opens, and on "reconcile" the
 * marker hops down the four bank accounts, reconciling each. Then the line undraws, the ledger folds, and the block
 * settles alone in the middle for s04 to split into four.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look
  const lerp = (a: number, b: number, p: number) => a + (b - a) * p
  const toward = (a: Sh, b: Sh, p: number): Sh => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), w: lerp(a.w, b.w, p), h: lerp(a.h, b.h, p), r: lerp(a.r, b.r, p) })
  const teal = c.text
  const pale = mix(c.bg, c.text, 0.1)

  /* the moments of the scene */
  const head = when(voice, "Fin Shield", on(0.2))
  const thin = 0.12
  const tipAt = 0.95
  const draw = when(voice, "ninety day forecast", on(1.7))
  const drawEnd = draw + 2.0
  const warn = Math.max(drawEnd + 0.15, when(voice, "warns you", on(3.9)))
  const shrink = Math.max(warn + 1.2, when(voice, "Watch runway", on(5.6)) - 0.4)
  const runwayAt = Math.max(shrink + 0.3, when(voice, "runway", 5.7))
  const burnAt = Math.max(runwayAt + 0.45, when(voice, "burn", 6.3))
  const rec = Math.max(burnAt + 0.5, when(voice, "reconcile", on(7.3)))
  const rowAt = ACCOUNTS.map((_, n) => rec + 0.35 + n * 0.42)
  const leave = seconds - 0.8

  /* three sizes: M headline, S everything small, the figures large */
  const M = 72
  const S = 24

  /* one layout for each stage: the chart large (A), then lifted (B) above the figures and the ledger */
  const L = tall
    ? {
        start: { x: W / 2 - 170, y: H / 2 - 100, w: 340, h: 200, r: 30 },
        eyebrow: { left: 70, top: 250 },
        lines1: ["90 days of cash,", "seen ahead"],
        lines2: ["Runway, burn,", "every bank account"],
        head: { left: 70, top: 292 },
        A: { x0: 150, x1: 1010, top: 520, floor: 1240, fill: 1240 } as Frame,
        B: { x0: 70, x1: 1010, top: 1000, floor: 1560, fill: H + 20 } as Frame,
        levelLeft: 70,
        tip: 36,
        marker: 60,
        /* tall: the note sits above the falling line to the right of the marker, set flush to the margin */
        warnSide: "margin" as "margin" | "right",
        fig: { label: 520, top: 556, size: 104, runway: 70, burn: 540 },
        sample: { left: 70, top: 680 },
        card: { left: 70, top: 728, w: 940, h: 316, pad: 40, header: 28, row: 84, step: 56, slot: 36 },
        end: { x: W / 2 - 70, y: H / 2 - 70, w: 140, h: 140, r: 32 },
        origin: "50% 45%",
      }
    : {
        start: { x: W / 2 - 200, y: H / 2 - 120, w: 400, h: 240, r: 34 },
        eyebrow: { left: 110, top: 100 },
        lines1: ["90 days of cash, seen ahead"],
        lines2: ["Runway, burn, every bank account"],
        head: { left: 110, top: 138 },
        A: { x0: 240, x1: 1810, top: 320, floor: 820, fill: 820 } as Frame,
        B: { x0: 240, x1: 1810, top: 286, floor: 540, fill: 540 } as Frame,
        levelLeft: 110,
        tip: 34,
        marker: 56,
        warnSide: "right" as "margin" | "right",
        fig: { label: 630, top: 668, size: 104, runway: 110, burn: 520 },
        sample: { left: 110, top: 870 },
        card: { left: 960, top: 606, w: 850, h: 304, pad: 40, header: 26, row: 76, step: 54, slot: 34 },
        end: { x: W / 2 - 70, y: H / 2 - 70, w: 140, h: 140, r: 32 },
        origin: "50% 50%",
      }

  /* the chart's frame: large, then lifted and flattened */
  const sh = settle(t, shrink, 14)
  const F: Frame = { x0: lerp(L.A.x0, L.B.x0, sh), x1: lerp(L.A.x1, L.B.x1, sh), top: lerp(L.A.top, L.B.top, sh), floor: lerp(L.A.floor, L.B.floor, sh), fill: lerp(L.A.fill, L.B.fill, sh) }
  const px = (d: number) => F.x0 + (d / 90) * (F.x1 - F.x0)
  const py = (v: number) => F.floor - (v / TOP) * (F.floor - F.top)
  const gone = tween(t, [leave, leave + 0.4], [0, 1], "in")
  const frameIn = appear(t, 0.7, 0.6) * (1 - gone)
  const labelsIn = frameIn
  /* tall: once the chart sinks, its axis lies under the phone's buttons, so the day labels go */
  const daysIn = tall ? 1 - tween(t, [shrink, shrink + 0.3], [0, 1], "in") : 1
  const tallIn = tall ? sh : 0

  /* the line: drawn to day D, then undrawn as the scene leaves */
  const D = 90 * Math.min(tween(t, [draw, drawEnd], [0, 1], "inOut"), 1 - tween(t, [leave, leave + 0.45], [0, 1], "in"))
  const steps = Math.max(1, Math.ceil(D * 1.5))
  const days = Array.from({ length: steps + 1 }, (_, i) => (D * i) / steps)
  const curve = days.map((d) => `${px(d).toFixed(1)},${py(bal(d)).toFixed(1)}`)
  const area = D > 0 ? [`${px(0).toFixed(1)},${F.fill.toFixed(1)}`, ...curve, `${px(D).toFixed(1)},${F.fill.toFixed(1)}`].join(" ") : ""
  const lowDays = days.filter((d) => bal(d) < MIN)
  const low = lowDays.length > 1 ? [...lowDays.map((d) => `${px(d).toFixed(1)},${py(bal(d)).toFixed(1)}`), ...[...lowDays].reverse().map((d) => `${px(d).toFixed(1)},${py(MIN).toFixed(1)}`)].join(" ") : ""
  const lowIn = tween(t, [warn + 0.45, warn + 0.95], [0, 1], "out")

  /* where the tip is: riding the line as it draws, then back to the warning day */
  const back = tween(t, [warn, warn + 0.6], [0, 1], "inOut")
  const tipDay = lerp(D, WARN_DAY, back)
  const at = (d: number, s: number): Sh => ({ x: px(d) - s / 2, y: py(bal(d)) - s / 2, w: s, h: s, r: s * 0.28 })

  /* the ledger */
  const C = L.card
  const ledger = shrink + 0.35
  const opened = Math.min(tween(t, [ledger, ledger + 0.6], [0, 1], "out"), 1 - tween(t, [leave, leave + 0.4], [0, 1], "in"))
  const rowTop = (n: number) => C.top + C.row + n * C.step
  const slotX = C.left + C.w - C.pad - C.slot
  const slot = (n: number): Sh => {
    const s = C.slot + 10
    return { x: slotX - 5, y: rowTop(n) + (S * 1.25 - s) / 2, w: s, h: s, r: s * 0.26 }
  }
  const done = ACCOUNTS.map((_, n) => tween(t, [rowAt[n] + 0.2, rowAt[n] + 0.45], [0, 1], "out"))
  const matched = done.filter((p) => p > 0.5).length
  const rowIn = (n: number) => tween(t, [ledger + 0.2 + n * 0.1, ledger + 0.7 + n * 0.1], [0, 1], "out")

  /* the motif: the s02 block, a bar on the floor, the tip, the marker, the four reconciles, the block again */
  let m: Sh = L.start
  m = toward(m, { x: L.A.x0, y: L.A.floor - 7, w: L.A.x1 - L.A.x0, h: 14, r: 7 }, settle(t, thin, 12))
  m = toward(m, at(tipDay, L.tip), settle(t, tipAt, 14))
  m = toward(m, at(WARN_DAY, L.marker), settle(t, warn + 0.45, 16))
  ACCOUNTS.forEach((_, n) => (m = toward(m, slot(n), settle(t, rowAt[n] - 0.12, 16))))
  m = toward(m, L.end, settle(t, leave + 0.12, 14))

  /* read-outs */
  const tipP = at(tipDay, 0)
  const readP = Math.min(tween(t, [draw, draw + 0.4], [0, 1], "out"), 1 - tween(t, [warn + 0.1, warn + 0.35], [0, 1], "in"))
  const warnP = Math.min(tween(t, [warn + 0.55, warn + 1.1], [0, 1], "out"), 1 - tween(t, [rec, rec + 0.25], [0, 1], "in"))
  /* the read-out sits well above the tip, or below it when a level line would run through the type */
  const above = tipP.y - 110
  const readTop = [10, 20, 30].some((v) => Math.abs(py(v) - (above + S * 0.6)) < 30) ? tipP.y + 48 : above
  const mk = at(WARN_DAY, 0)
  const mono: React.CSSProperties = { fontFamily: look.numeral, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.04em", whiteSpace: "nowrap", lineHeight: 1 }
  const textS: React.CSSProperties = { fontFamily: look.text, fontSize: S, lineHeight: 1.25, color: teal, whiteSpace: "nowrap" }
  const runP = between(t, runwayAt, leave + 0.1, 0.6, 0.3)
  const burnP = between(t, burnAt, leave + 0.15, 0.6, 0.3)
  const inr = (n: number) => "₹" + countTo(n, 1)

  return (
    <>
      {/* Fin Shield's name, and the two headlines, one replacing the other in place */}
      <div style={{ position: "absolute", ...L.eyebrow, opacity: Math.min(appear(t, head, 0.5), 1 - gone) }}>
        <Label c={c} size={S} colour={teal}>Fin Shield</Label>
      </div>
      {[L.lines1, L.lines2].map((lines, k) =>
        lines.map((line, n) => (
          <div key={`${k}-${n}`} style={{ position: "absolute", left: L.head.left, top: L.head.top + n * M * 1.08, fontFamily: look.display, fontSize: M, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.08, whiteSpace: "nowrap", color: teal }}>
            <Rise p={k === 0 ? between(t, head + 0.1 + n * 0.15, shrink - 0.1, 0.6, 0.3) : between(t, shrink + 0.1 + n * 0.15, leave + 0.05, 0.6, 0.3)}>
              {line.split(" ").map((w, i) => (
                <span key={i} style={{ color: /^\d/.test(w) ? c.accent : teal }}>
                  {i > 0 ? " " : ""}
                  {w}
                </span>
              ))}
            </Rise>
          </div>
        )),
      )}

      <Camera t={t} seconds={seconds} W={W} H={H} from={tipAt} to={leave} amount={0.022} origin={L.origin}>
        {/* the chart's levels, the minimum balance, the days */}
        {[10, 20, 30].map((v, n) => (
          <React.Fragment key={v}>
            {v !== MIN ? <div style={{ position: "absolute", left: F.x0, top: py(v), width: F.x1 - F.x0, height: 2, background: c.hair, opacity: frameIn, transform: `scaleX(${appear(t, 0.8 + n * 0.1, 0.6)})`, transformOrigin: "0 0" }} /> : null}
            {/* on the tall stage, once the chart runs margin to margin, the levels move inside it, above their lines at the right */}
            <div style={{ position: "absolute", left: lerp(L.levelLeft, F.x1 - 160, tallIn), width: lerp(F.x0 - L.levelLeft - 24, 160, tallIn), top: py(v) - 15 - 24 * tallIn, textAlign: "right", fontFamily: look.mono, fontSize: S, letterSpacing: "0.06em", color: v === MIN ? teal : c.muted, opacity: labelsIn * (v === MIN ? 1 - tallIn : v === 20 ? 1 - tallIn * warnP : 1) }}>₹{v}L</div>
          </React.Fragment>
        ))}
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {/* tall: the ground below the axis is the chart's own, so the picture runs to the bottom edge */}
          {tall && frameIn > 0 ? <rect x={-20} y={F.floor} width={W + 40} height={H + 40 - F.floor} fill={pale} opacity={frameIn} /> : null}
          {area ? <polygon points={area} fill={pale} /> : null}
          {low ? <polygon points={low} fill={alpha(c.bad, 0.42 * lowIn)} /> : null}
          <line x1={F.x0} x2={lerp(F.x0, F.x1, appear(t, 1.0, 0.8))} y1={py(MIN)} y2={py(MIN)} stroke={teal} strokeWidth={3} strokeDasharray="10 10" opacity={frameIn} />
          {D > 0 ? <polyline points={curve.join(" ")} fill="none" stroke={teal} strokeWidth={tall ? 9 : 7} strokeLinecap="round" strokeLinejoin="round" /> : null}
        </svg>
        <div style={{ position: "absolute", left: F.x0, top: F.floor - 1.5, width: F.x1 - F.x0, height: 3, background: teal, transform: `scaleX(${(tween(t, [thin + 0.3, tipAt + 0.3], [0, 1], "out") * (1 - gone)).toFixed(4)})`, transformOrigin: "0 0" }} />
        <div style={{ position: "absolute", left: F.x0 + 20, top: py(MIN) - 42, opacity: labelsIn }}>
          <Label c={c} size={S} colour={teal}>Minimum ₹{MIN}L</Label>
        </div>
        {[0, 30, 60, 90].map((d, n) => (
          <div key={d} style={{ position: "absolute", left: d === 0 ? F.x0 : d === 90 ? F.x1 - 200 : px(d) - 100, width: 200, top: F.floor + 16, textAlign: d === 0 ? "left" : d === 90 ? "right" : "center", opacity: labelsIn * daysIn * appear(t, 0.9 + n * 0.12, 0.5) }}>
            <Label c={c} size={S} colour={D >= d - 0.5 && D > 0 ? teal : c.muted}>{d === 0 ? "Today" : `Day ${d}`}</Label>
          </div>
        ))}

        {/* the running read-out above the tip */}
        {readP > 0 ? (
          <div style={{ position: "absolute", left: Math.min(tipP.x - 40, F.x1 - 260), top: readTop, opacity: readP, display: "flex", alignItems: "baseline", gap: 14 }}>
            <Label c={c} size={S} colour={c.muted}>Day {Math.round(tipDay)}</Label>
            <span style={{ ...mono, fontSize: S, fontWeight: look.weight, color: teal }}>₹{bal(tipDay).toFixed(1)}L</span>
          </div>
        ) : null}

        {/* the warning, at the marker */}
        {warnP > 0 ? (
          <div style={{ position: "absolute", top: mk.y - (tall ? 148 : 128), ...(L.warnSide === "right" ? { left: mk.x + 54 } : { right: 70, textAlign: "right" as const }), opacity: warnP, transform: `translate3d(${((1 - warnP) * (L.warnSide === "right" ? -24 : 24)).toFixed(2)}px, 0, 0)` }}>
            <Label c={c} size={S} colour={c.bad}>Shortage ahead</Label>
            <div style={{ ...textS, marginTop: 10 }}>
              Below ₹{MIN}L on <span style={{ color: c.accent }}>day {SHORT_DAY}</span>
            </div>
          </div>
        ) : null}

        {/* runway and burn, read from the same numbers */}
        <div style={{ position: "absolute", left: L.fig.runway, top: L.fig.label, opacity: runP }}>
          <Label c={c} size={S} colour={c.muted}>Runway</Label>
        </div>
        <div style={{ position: "absolute", left: L.fig.runway - 6, top: L.fig.top, ...mono, fontSize: L.fig.size, fontWeight: look.weight, color: c.accent }}>
          <Rise p={runP}>
            {countTo(BALANCE / BURN, tween(t, [runwayAt, runwayAt + 0.9], [0, 1], "out"), 1)}
            <span style={{ fontFamily: look.text, fontSize: S, letterSpacing: 0, marginLeft: 14, color: teal }}>months</span>
          </Rise>
        </div>
        <div style={{ position: "absolute", left: L.fig.burn, top: L.fig.label, opacity: burnP }}>
          <Label c={c} size={S} colour={c.muted}>Burn</Label>
        </div>
        <div style={{ position: "absolute", left: L.fig.burn - 6, top: L.fig.top, ...mono, fontSize: L.fig.size, fontWeight: look.weight, color: c.accent }}>
          <Rise p={burnP}>
            ₹{countTo(BURN, tween(t, [burnAt, burnAt + 0.9], [0, 1], "out"), 1)}L
            <span style={{ fontFamily: look.text, fontSize: S, letterSpacing: 0, marginLeft: 14, color: teal }}>a month</span>
          </Rise>
        </div>
        <div style={{ position: "absolute", ...L.sample, opacity: opened }}>
          <Label c={c} size={S} colour={c.muted}>Sample data</Label>
        </div>

        {/* the bank accounts, reconciled one by one */}
        {opened > 0 ? (
          <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, clipPath: `inset(${C.top - 4}px 0 ${Math.max(0, H - (C.top + (C.h + 8) * opened)).toFixed(1)}px 0)` }}>
            <div style={{ position: "absolute", left: C.left, top: C.top, width: C.w, height: C.h, background: c.card, border: `2px solid ${c.line}`, borderRadius: 26 }} />
            <div style={{ position: "absolute", left: C.left + C.pad, top: C.top + C.header, opacity: rowIn(0) }}>
              <Label c={c} size={S} colour={c.cardMuted}>Bank accounts · {ACCOUNTS.length}</Label>
            </div>
            <div style={{ position: "absolute", right: W - (C.left + C.w - C.pad), top: C.top + C.header, opacity: rowIn(0) }}>
              <Label c={c} size={S} colour={matched === ACCOUNTS.length ? c.cardText : c.cardMuted}>
                Reconciled {matched} of {ACCOUNTS.length}
              </Label>
            </div>
            {ACCOUNTS.map((a, n) => {
              const p = rowIn(n + 1)
              const s = slot(n)
              return (
                <div key={a.name} style={{ opacity: p, transform: `translate3d(0, ${((1 - p) * 14).toFixed(2)}px, 0)` }}>
                  <div style={{ position: "absolute", left: C.left + C.pad, top: rowTop(n), ...textS, color: c.cardText }}>{a.name}</div>
                  <div style={{ position: "absolute", right: W - (slotX - 28), top: rowTop(n), ...textS, fontVariantNumeric: "tabular-nums", color: mix(c.cardMuted, c.cardText, done[n]) }}>{inr(a.amount)}</div>
                  <svg width={C.slot} height={C.slot} viewBox="0 0 30 30" style={{ position: "absolute", left: s.x + 5, top: s.y + 5 }}>
                    <rect x={1.5} y={1.5} width={27} height={27} rx={7} fill={done[n] > 0 ? mix(c.card, teal, done[n]) : "none"} stroke={mix(c.card, teal, 0.35 + 0.65 * done[n])} strokeWidth={2.5} />
                    <path d="M8 15.5 L13 20.5 L22 10" fill="none" stroke={c.card} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - done[n]} opacity={done[n] > 0 ? 1 : 0} />
                  </svg>
                </div>
              )
            })}
          </div>
        ) : null}

        {/* the motif */}
        <div style={{ position: "absolute", left: m.x, top: m.y, width: m.w, height: m.h, borderRadius: m.r, background: c.accent }} />
      </Camera>
    </>
  )
}
