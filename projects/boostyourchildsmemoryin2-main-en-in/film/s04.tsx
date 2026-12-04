import React from "react"

import { alpha, appear, between, Camera, Label, onBeat, settle, tween, when, type SceneProps } from "../../src/kit"
import { Dot, lerp, Lines, R0, SKY } from "./shared"

const YEARS = 22
const PEOPLE = 25000
const KINDS = ["Students", "Teachers", "Professionals", "Housewives"]

/**
 * s04, "Your memory coach".
 *
 * The motif is the memory dot, at the centre where s03 left it. It drops onto the first of 22 columns, one for each
 * year of the coach's work, and climbs their tops as they rise and the figure counts to 22. On "trained over" the
 * columns sink, and the dot becomes the first of a grid of dots, one for every hundred people (fifty on the tall
 * stage); the dots light one by one as "25,000+" counts, while the four kinds of people are named. The grid goes
 * out from the last dot back to the first, and that dot returns to the centre alone.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look

  /* the moments of the scene */
  const rise = on(0.9)
  const risen = 3.6
  const trained = when(voice, "and has trained", 4.5)
  const spread = trained + 0.45
  const light = on(trained + 0.9)
  const lit = 8.6
  const kindAt = [when(voice, "students", 6.0), when(voice, "teachers", 6.7), when(voice, "professionals", 7.4), when(voice, "housewives", 8.2)]
  const leave = seconds - 0.8
  const gone = seconds - 0.3

  /* one layout for each stage */
  const L = tall
    ? {
        label: { left: 70, top: 250 },
        name: { left: 70, top: 292, size: 96 },
        sub: { left: 70, top: 420, width: 900 },
        years: { left: 64, top: 560, size: 168 },
        col: (i: number) => ({ x: 70 + i * (940 / YEARS), w: 940 / YEARS - 10 }),
        base: 1880,
        colH: (i: number) => 220 + (i / (YEARS - 1)) * 900,
        fig: { left: 62, top: 300, size: 168 },
        what: { left: 70, top: 478 },
        kinds: { left: 70, top: 536, perRow: 2, dx: 470, dy: 50 },
        cols: 20,
        rows: 25,
        cell: 47,
        grid: { left: 70, top: 700 },
        per: 50,
        r0: 30,
      }
    : {
        label: { left: 110, top: 96 },
        name: { left: 110, top: 136, size: 104 },
        sub: { left: 110, top: 270, width: 1200 },
        years: { left: 102, top: 380, size: 168 },
        col: (i: number) => ({ x: 110 + i * (1700 / YEARS), w: 1700 / YEARS - 16 }),
        base: 900,
        colH: (i: number) => 90 + (i / (YEARS - 1)) * 440,
        fig: { left: 100, top: 136, size: 168 },
        what: { left: 1530, top: 372 },
        kinds: { left: 1530, top: 440, perRow: 1, dx: 0, dy: 60 },
        cols: 25,
        rows: 10,
        cell: 54,
        grid: { left: 110, top: 360 },
        per: 100,
        r0: 30,
      }
  const DOTS = L.cols * L.rows

  /* shot 1: the years */
  const grown = (i: number) => tween(t, [rise + i * 0.12, rise + 0.5 + i * 0.12], [0, 1], "out")
  const sink = tween(t, [trained, trained + 0.4], [0, 1], "in")
  const years = Array.from({ length: YEARS }, (_, i) => (grown(i) > 0.5 ? 1 : 0)).reduce((a: number, b: number) => a + b, 0)
  const climb = Math.max(0, Math.min(YEARS - 1, (t - rise - 0.25) / 0.12))
  const ci = Math.floor(climb)
  const cf = climb - ci
  const topAt = (i: number) => L.base - L.colH(Math.min(YEARS - 1, i)) * grown(Math.min(YEARS - 1, i))
  const colX = (i: number) => L.col(i).x + L.col(i).w / 2
  const onCol = { x: lerp(colX(ci), colX(Math.min(YEARS - 1, ci + 1)), cf), y: lerp(topAt(ci), topAt(Math.min(YEARS - 1, ci + 1)), cf) - L.r0 - 8 }

  /* shot 2: the people */
  const cellAt = (i: number) => ({ x: L.grid.left + (i % L.cols) * L.cell + L.cell / 2, y: L.grid.top + Math.floor(i / L.cols) * L.cell + L.cell / 2 })
  const lighting = tween(t, [light, lit], [0, 1], "inOut")
  const count = Math.round(lighting * DOTS)
  const out = (i: number) => (i === 0 ? 0 : tween(t, [leave + (1 - i / DOTS) * 0.3, leave + 0.2 + (1 - i / DOTS) * 0.3], [0, 1], "in"))

  /* the dot: from the centre, up the columns, into the grid, back to the centre */
  const land = settle(t, 0.2, 10)
  const toGrid = settle(t, trained, 12)
  const end = tween(t, [leave + 0.15, gone], [0, 1], "inOut")
  const k = 1 + 0.03 * tween(t, [spread, leave], [0, 1], "inOut")
  const first = { x: W / 2 + (cellAt(0).x - W / 2) * k, y: H / 2 + (cellAt(0).y - H / 2) * k }
  const climbing = { x: lerp(W / 2, onCol.x, land), y: lerp(H / 2, onCol.y, land) }
  const dx = lerp(lerp(climbing.x, first.x, toGrid), W / 2, end)
  const dy = lerp(lerp(climbing.y, first.y, toGrid), H / 2, end)
  const dr = lerp(lerp(lerp(R0, L.r0, land), L.cell * 0.4, toGrid), R0, end)

  const head1 = (at: number) => between(t, at, trained + 0.05)
  const head2 = (at: number) => between(t, at, leave + 0.3)

  return (
    <>
      <div style={{ position: "absolute", ...L.label, opacity: head1(0.3) }}>
        <Label c={c} size={tall ? 28 : 24}>Your coach</Label>
      </div>
      <Lines c={c} left={L.name.left} top={L.name.top} size={L.name.size} p={() => head1(0.45)} lines={["Deepak T.R"]} />
      <div style={{ position: "absolute", ...L.sub, fontFamily: look.text, fontSize: tall ? 40 : 36, lineHeight: 1.3, color: c.muted, opacity: head1(0.9), filter: appear(t, 0.9, 0.5) < 1 ? `blur(${((1 - appear(t, 0.9, 0.5)) * 6).toFixed(1)}px)` : undefined }}>
        President, World Memory Sports Council, Karnataka
      </div>
      <div style={{ position: "absolute", left: L.years.left, top: L.years.top, fontFamily: look.numeral, fontSize: L.years.size, fontWeight: look.weight, letterSpacing: "-0.045em", lineHeight: 1, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", color: c.text }}>
        <Lines c={c} left={0} top={0} size={L.years.size} p={() => head1(rise)} lines={[<>{years}<span key="y" style={{ fontSize: "0.32em", letterSpacing: "-0.01em", marginLeft: 16, color: c.muted }}>years</span></>]} />
      </div>

      <div style={{ position: "absolute", ...L.label, opacity: head2(trained + 0.3) }}>
        <Label c={c} size={tall ? 28 : 24}>Deepak T.R · 22 years' experience</Label>
      </div>
      <div style={{ position: "absolute", left: L.fig.left, top: L.fig.top }}>
        <Lines
          c={c}
          left={0}
          top={0}
          size={L.fig.size}
          p={() => head2(trained + 0.4)}
          lines={[
            <span key="f" style={{ fontFamily: look.numeral, letterSpacing: "-0.045em", fontVariantNumeric: "tabular-nums", color: c.accent }}>
              {(count * L.per).toLocaleString("en-IN")}
              <span style={{ opacity: appear(t, lit, 0.3) }}>+</span>
            </span>,
          ]}
        />
      </div>
      <div style={{ position: "absolute", ...L.what, opacity: head2(trained + 0.7) }}>
        <div style={{ fontFamily: look.text, fontSize: tall ? 40 : 36, color: c.text }}>People trained</div>
      </div>
      {KINDS.map((k, n) => (
        <div key={k} style={{ position: "absolute", left: L.kinds.left + (n % L.kinds.perRow) * L.kinds.dx, top: L.kinds.top + Math.floor(n / L.kinds.perRow) * L.kinds.dy + (tall ? 0 : 0), fontFamily: look.text, fontSize: tall ? 36 : 32, color: c.muted, whiteSpace: "nowrap", opacity: head2(kindAt[n]), transform: `translate3d(${((1 - appear(t, kindAt[n], 0.5)) * -24).toFixed(1)}px, 0, 0)` }}>
          {k}
        </div>
      ))}
      {!tall ? (
        <div style={{ position: "absolute", left: L.kinds.left, top: L.kinds.top + 4 * L.kinds.dy + 40, opacity: head2(light) }}>
          <Label c={c} size={22}>1 dot = {L.per} people</Label>
        </div>
      ) : (
        <div style={{ position: "absolute", left: 600, top: 500, opacity: head2(light) }}>
          <Label c={c} size={24}>1 dot = {L.per} people</Label>
        </div>
      )}

      <Camera t={t} seconds={seconds} W={W} H={H} from={spread} to={leave} amount={0.03} origin="50% 50%">
        {t < trained + 0.5
          ? Array.from({ length: YEARS }, (_, i) => {
              const col = L.col(i)
              const h = L.colH(i) * grown(i) * (1 - sink)
              return h > 0.5 ? <div key={i} style={{ position: "absolute", left: col.x, top: L.base - h, width: col.w, height: h, borderRadius: `${Math.min(col.w / 2, 14)}px ${Math.min(col.w / 2, 14)}px 4px 4px`, background: i === YEARS - 1 ? alpha(c.text, 0.85) : SKY }} /> : null
            })
          : null}

        {t >= trained ? (
          <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
            {Array.from({ length: DOTS }, (_, i) => {
              if (i === 0) return null
              const p = cellAt(i)
              const dist = Math.hypot((i % L.cols) / L.cols, Math.floor(i / L.cols) / L.rows)
              const born = tween(t, [spread + dist * 0.8, spread + dist * 0.8 + 0.35], [0, 1], "out")
              const size = born * (1 - out(i))
              if (size <= 0) return null
              const on = i < count
              return <circle key={i} cx={p.x} cy={p.y} r={L.cell * 0.36 * size} fill={on ? c.accent : alpha(c.text, 0.2)} />
            })}
          </svg>
        ) : null}
      </Camera>

      <Dot x={dx} y={dy} r={dr * appear(t, 0, 0.3)} colour={c.accent} />
    </>
  )
}
