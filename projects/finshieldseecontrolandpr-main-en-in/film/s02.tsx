import React from "react"

import { alpha, appear, blurIn, Camera, countTo, Figure, Label, Line, Rule, Shot, slide, Title, tween, type, when, type SceneProps, type Colours } from "../../src/kit"

/* A statement file as a sheet of paper: the format in the corner, sample rows below. */
function Sheet({ c, left, top, width, kind, rows, rotate, p }: { c: Colours; left: number; top: number; width: number; kind: string; rows: number; rotate: number; p: number }) {
  const height = width * 1.3
  const pad = width * 0.1
  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        width,
        height,
        background: c.card,
        border: `1px solid ${c.line}`,
        borderRadius: 6,
        boxShadow: `0 30px 60px ${alpha(c.text, 0.1)}`,
        transform: `translateY(${(1 - p) * 120}px) rotate(${rotate * p}deg)`,
        opacity: p,
        overflow: "hidden",
      }}
    >
      <div style={{ position: "absolute", left: pad, top: pad, right: pad, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontFamily: c.look.mono, fontSize: width * 0.085, fontWeight: 500, letterSpacing: "0.12em", color: c.accent }}>{kind}</div>
        <Line width={width * 0.22} height={width * 0.035} colour={c.line} />
      </div>
      <div style={{ position: "absolute", left: pad, right: pad, top: pad + width * 0.2, height: 2, background: c.accent, opacity: 0.8 }} />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} style={{ position: "absolute", left: pad, right: pad, top: pad + width * 0.3 + i * width * 0.095, display: "flex", justifyContent: "space-between", opacity: appear(p * 2, 1 + i * 0.05, 0.3) }}>
          <Line width={width * (0.3 + ((i * 37) % 5) * 0.05)} height={width * 0.032} colour={c.line} />
          <Line width={width * 0.18} height={width * 0.032} colour={i % 4 === 2 ? alpha(c.accent, 0.5) : c.line} />
        </div>
      ))}
    </div>
  )
}

const AGING = [
  { name: "0–30", v: 0.92 },
  { name: "31–60", v: 0.62 },
  { name: "61–90", v: 0.38 },
  { name: "90+", v: 0.24, late: true },
]
const MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"]
const GST_RISK = [7, 9]

export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const ty = type(tall)
  const m = tall ? 70 : 110

  const csvAt = when(voice, "CSV", 0.7)
  const pdfAt = Math.max(csvAt + 0.35, when(voice, "PDF", 1.2))
  const tallyAt = Math.max(pdfAt + 0.35, when(voice, "Tally XML", 1.8))
  const noLoginAt = Math.max(tallyAt + 0.5, when(voice, "no bank login", 3.0))
  const b = Math.max(noLoginAt + 1.0, when(voice, "See collections", 4.4))
  const gstAt = Math.max(b + 0.8, when(voice, "GST risk", b + 1.0))
  const d = Math.max(b + 2.2, when(voice, "and a credit rating", 6.1))
  const scoreAt = Math.max(d + 0.3, when(voice, "72.4", d + 0.9))
  const lendAt = Math.max(scoreAt + 1.0, when(voice, "16 plus lenders", d + 3.0))

  /* ---------- shot 1: statements go in, no bank login ---------- */
  const strike = appear(t, noLoginAt + 0.25, 0.5)
  const noLogin = (left: number, top: number, width: number) => (
    <div style={{ position: "absolute", left, top, width, ...blurIn(appear(t, noLoginAt, 0.5)) }}>
      <Label c={c} size={ty.label}>Bank login</Label>
      <div style={{ position: "relative", marginTop: 16, height: 70, borderBottom: `2px solid ${c.hair}`, display: "flex", alignItems: "center", gap: 18 }}>
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} style={{ width: 14, height: 14, borderRadius: 7, background: c.muted, opacity: 0.6 }} />
        ))}
        <div style={{ position: "absolute", left: -10, top: 33, height: 4, width: (width * 0.62 + 20) * strike, background: c.accent }} />
      </div>
      <div style={{ marginTop: 26, fontFamily: c.look.text, fontSize: ty.body, color: c.text, fontWeight: 400, ...slide(appear(t, noLoginAt + 0.55, 0.5), "left", 30), opacity: appear(t, noLoginAt + 0.55, 0.5) }}>
        No bank login needed
      </div>
    </div>
  )
  const sheets = tall
    ? [
        { kind: "CSV", at: csvAt, left: 90, top: 900, rot: -6 },
        { kind: "PDF", at: pdfAt, left: 360, top: 860, rot: 1 },
        { kind: "TALLY XML", at: tallyAt, left: 630, top: 910, rot: 6 },
      ]
    : [
        { kind: "CSV", at: csvAt, left: 1040, top: 330, rot: -6 },
        { kind: "PDF", at: pdfAt, left: 1290, top: 290, rot: 1 },
        { kind: "TALLY XML", at: tallyAt, left: 1540, top: 340, rot: 6 },
      ]
  const sheetW = tall ? 360 : 300
  const shot1 = (
    <Shot t={t} from={0} to={b} W={W} H={H} enter="cut">
      <Title c={c} t={t} tall={tall} at={0.05} size={tall ? ty.display : ty.display} top={tall ? 270 : 150} width={tall ? 940 : 860} align={tall ? "center" : "left"}>
        Upload CSV, PDF or <b>Tally XML</b>
      </Title>
      <Camera t={t} seconds={seconds} W={W} H={H} from={0} to={b} move="push" amount={0.04} origin={tall ? "50% 60%" : "75% 45%"}>
        {tall ? (
          // the ledger the statements become, running to the bottom edge
          <>
            {Array.from({ length: 11 }, (_, i) => {
              const y = 1440 + i * 58
              const p = appear(t, tallyAt + 0.3 + i * 0.05, 0.5)
              return (
                <React.Fragment key={i}>
                  <Rule c={c} left={m} top={y} width={W - 2 * m} p={p} />
                  <div style={{ position: "absolute", left: m, top: y + 20, opacity: p * 0.8 }}>
                    <Line width={180 + ((i * 53) % 4) * 60} height={12} colour={c.line} />
                  </div>
                  <div style={{ position: "absolute", left: W - m - 160, top: y + 20, opacity: p * 0.8 }}>
                    <Line width={160} height={12} colour={i % 3 === 1 ? alpha(c.accent, 0.45) : c.line} />
                  </div>
                </React.Fragment>
              )
            })}
          </>
        ) : null}
        {sheets.map((s) => (
          <Sheet key={s.kind} c={c} left={s.left} top={s.top} width={sheetW} kind={s.kind} rows={tall ? 8 : 9} rotate={s.rot} p={tween(t, [s.at, s.at + 0.7], [0, 1], "out")} />
        ))}
      </Camera>
      {tall ? noLogin(m + 170, 560, 600) : noLogin(m, 520, 640)}
    </Shot>
  )

  /* ---------- shot 2: collections aging and GST risk ---------- */
  const barW = tall ? 190 : 210
  const gap = tall ? 60 : 70
  // tall: the bars stand on y 1240 so every label stays in the reading area; the GST year runs below to the edge
  const base = tall ? 1240 : 820
  const maxH = tall ? 600 : 470
  const barsLeft = m
  const gstLeft = tall ? m : 1260
  const gstTop = tall ? 1310 : base - 300
  const gstW = tall ? W - 2 * m : 1810 - 1260
  const gstH = tall ? H - 1310 : 300
  const shot2 = (
    <Shot t={t} from={b} to={d} W={W} H={H}>
      <Title c={c} t={t} tall={tall} at={b + 0.05} size={ty.title} top={tall ? 270 : 110} width={tall ? 940 : 1100} align="left" left={m}>
        Collections aging and <b>GST risk</b>
      </Title>
      <Camera t={t} seconds={seconds} W={W} H={H} from={b} to={d} move="up" amount={0.03}>
        {AGING.map((a, i) => {
          const p = tween(t, [b + 0.3 + i * 0.15, b + 1.1 + i * 0.15], [0, 1], "out")
          const h = maxH * a.v * p
          const x = barsLeft + i * (barW + gap)
          return (
            <React.Fragment key={a.name}>
              <div style={{ position: "absolute", left: x, top: base - h, width: barW, height: h, background: a.late ? c.accent : alpha(c.text, 0.85) }} />
              <div style={{ position: "absolute", left: x, top: base - maxH * a.v - 50, ...blurIn(appear(t, b + 0.6 + i * 0.15, 0.4)) }}>
                <Label c={c} size={ty.label} colour={a.late ? c.accent : c.muted}>{a.name}</Label>
              </div>
            </React.Fragment>
          )
        })}
        <Rule c={c} left={m} top={base} width={tall ? W - 2 * m : 1810 - m} p={appear(t, b + 0.1, 0.6)} colour={c.muted} />
        {/* GST risk: a year of filings, the two risky months in the accent and named */}
        {MONTHS.map((mo, i) => {
          const risk = GST_RISK.includes(i)
          const p = appear(t, gstAt + 0.1 + i * 0.04, 0.35)
          const colW = gstW / 12
          const x = gstLeft + colW * i
          return (
            <React.Fragment key={mo}>
              <div style={{ position: "absolute", left: x, top: gstTop, width: colW - 8, height: gstH, background: risk ? c.accent : alpha(c.text, 0.15), transform: `scaleY(${p})`, transformOrigin: tall ? "50% 0%" : "50% 100%" }} />
              {risk && !tall ? (
                <div style={{ position: "absolute", left: x + (colW - 8) / 2 - 60, width: 120, top: gstTop - 50, textAlign: "center", ...blurIn(appear(t, gstAt + 0.4, 0.4)) }}>
                  <Label c={c} size={ty.label} colour={c.accent}>{mo}</Label>
                </div>
              ) : null}
            </React.Fragment>
          )
        })}
      </Camera>
    </Shot>
  )

  /* ---------- shot 3: credit rating A, 72.4/100, 16+ lenders ---------- */
  const score = 72.4
  const gP = tween(t, [scoreAt - 0.1, scoreAt + 1.4], [0, 1], "out")
  const r = tall ? 330 : 300
  const gx = tall ? W / 2 : m + r + 70
  const gy = tall ? 800 : 680
  const arc = (from: number, to: number) => {
    // a half circle, left to right over the top
    const a0 = Math.PI * (1 - from)
    const a1 = Math.PI * (1 - to)
    const x0 = gx + r * Math.cos(a0)
    const y0 = gy - r * Math.sin(a0)
    const x1 = gx + r * Math.cos(a1)
    const y1 = gy - r * Math.sin(a1)
    return `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`
  }
  const lendCount = 16
  const lendLeft = tall ? m : 1100
  const lendW = tall ? W - 2 * m : 1810 - 1100
  const lendTop = tall ? 1140 : 520
  const lendBottom = tall ? H : 900
  const shot3 = (
    <Shot t={t} from={d} to={seconds} W={W} H={H}>
      <div style={{ position: "absolute", left: tall ? 0 : m, width: tall ? W : 800, top: tall ? 270 : 130, textAlign: tall ? "center" : "left", ...blurIn(appear(t, d + 0.1, 0.5)) }}>
        <Label c={c} size={ty.label}>Credit rating</Label>
      </div>
      <Camera t={t} seconds={seconds} W={W} H={H} from={d} move="push" amount={0.04} origin={tall ? "50% 45%" : "35% 55%"}>
        <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <path d={arc(0, appear(t, d + 0.1, 0.8))} fill="none" stroke={c.hair} strokeWidth={tall ? 22 : 20} strokeLinecap="round" />
          {gP > 0.01 ? <path d={arc(0, (score / 100) * gP)} fill="none" stroke={c.accent} strokeWidth={tall ? 22 : 20} strokeLinecap="round" /> : null}
          {Array.from({ length: 11 }, (_, i) => {
            const a = Math.PI * (1 - i / 10)
            const r0 = r + 30
            const r1 = r + (i % 5 === 0 ? 56 : 44)
            return <line key={i} x1={gx + r0 * Math.cos(a)} y1={gy - r0 * Math.sin(a)} x2={gx + r1 * Math.cos(a)} y2={gy - r1 * Math.sin(a)} stroke={c.muted} strokeWidth={2} opacity={appear(t, d + 0.2 + i * 0.04, 0.3)} />
          })}
        </svg>
        <div style={{ position: "absolute", left: gx - 300, width: 600, top: gy - r * 0.78, textAlign: "center", ...blurIn(appear(t, d + 0.35, 0.6)) }}>
          <Figure c={c} size={tall ? 280 : 260}>A</Figure>
        </div>
        <div style={{ position: "absolute", left: gx - 300, width: 600, top: gy + 30, textAlign: "center", opacity: appear(t, scoreAt, 0.5) }}>
          <Figure c={c} size={tall ? 96 : 88}>
            {countTo(score, gP, 1)}
            <span style={{ fontSize: "0.5em", color: c.muted }}> / 100</span>
          </Figure>
        </div>
        {/* 16 lenders: one line each, lit as they are checked */}
        {Array.from({ length: lendCount }, (_, i) => {
          const x = lendLeft + (lendW / (lendCount - 1)) * i
          const p = appear(t, lendAt + 0.1 + i * 0.035, 0.45)
          const lit = appear(t, lendAt + 0.35 + i * 0.035, 0.3)
          return (
            <div key={i} style={{ position: "absolute", left: x - 1, top: lendTop + (tall ? 120 : 160), width: 3, height: (lendBottom - lendTop - (tall ? 120 : 160)) * p, background: lit > 0.5 ? c.accent : c.hair, opacity: 0.3 + 0.7 * p }} />
          )
        })}
      </Camera>
      <div style={{ position: "absolute", left: lendLeft, top: lendTop, width: lendW, display: "flex", alignItems: "baseline", gap: 24, justifyContent: tall ? "center" : "flex-start", ...slide(appear(t, lendAt, 0.6), "left", 40), opacity: appear(t, lendAt, 0.6) }}>
        <Figure c={c} size={tall ? 96 : 88} colour={c.accent}>16+</Figure>
        <Label c={c} size={ty.label}>lenders checked</Label>
      </div>
    </Shot>
  )

  return (
    <>
      {shot1}
      {shot2}
      {shot3}
    </>
  )
}
