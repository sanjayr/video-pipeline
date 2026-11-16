import React from "react"

import { alpha, appear, blurIn, Camera, countTo, Figure, Label, linePath, Rule, Shot, slide, Title, tween, type, when, type SceneProps } from "../../src/kit"

// Sample 90-day cash path (shape only), one point every 3 days: it dips below the safe line at day 12, then recovers.
const PATH = [62, 57, 50, 42, 35, 39, 47, 54, 58, 61, 63, 64, 66, 67, 69, 70, 71, 72, 73, 74, 75, 75, 76, 77, 78, 78, 79, 80, 80, 81, 82]
const SAFE = 40
const DIP = 4

export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const ty = type(tall)
  const b = when(voice, "FinShield shows", 3.6)
  const d = Math.max(b + 3.2, when(voice, "and flags a shortage", 8.0))
  const cashAt = Math.max(b + 0.2, when(voice, "24.8 lakh", b + 0.5))
  const runAt = Math.max(cashAt + 0.8, when(voice, "14.2 months", cashAt + 1.6))
  const flagAt = Math.max(d + 0.9, when(voice, "12 days ahead", d + 1.4))

  /* ---------- shot 1: the question, over a 90-day horizon ---------- */
  const m = tall ? 70 : 110
  const lineW = W - m * 2
  const horizonY = tall ? 1010 : 760
  const horizon = appear(t, 1.1, 1.4)
  const ticks = Array.from({ length: 91 }, (_, i) => i)

  const shot1 = (
    <Shot t={t} from={0} to={b} W={W} H={H} enter="cut">
      <Title c={c} t={t} tall={tall} at={0.1} size={tall ? ty.hero * 0.82 : ty.hero} top={tall ? 290 : 150} width={tall ? 940 : 1500}>
        Where will your cash be in <b>90 days?</b>
      </Title>
      <Camera t={t} seconds={seconds} W={W} H={H} from={0} to={b} move="left" amount={0.02}>
        {ticks.map((i) => {
          const major = i % 30 === 0
          const p = appear(t, 1.1 + i * 0.012, 0.4)
          const x = m + (lineW * i) / 90
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: x,
                top: horizonY - (major ? 44 : i % 5 === 0 ? 22 : 12),
                width: major ? 2 : 1,
                height: major ? 44 : i % 5 === 0 ? 22 : 12,
                background: i === 90 ? c.accent : major ? c.text : c.muted,
                opacity: p * (major ? 1 : 0.55),
                transform: `scaleY(${p})`,
                transformOrigin: "50% 100%",
              }}
            />
          )
        })}
        <Rule c={c} left={m} top={horizonY} width={lineW} p={horizon} colour={c.muted} />
        {[0, 30, 60, 90].map((dDay, k) => (
          <div key={dDay} style={{ position: "absolute", left: m + (lineW * dDay) / 90 - (k === 3 ? 260 : k === 0 ? 0 : 130), width: 260, top: horizonY + 26, textAlign: k === 3 ? "right" : k === 0 ? "left" : "center", ...blurIn(appear(t, 1.5 + k * 0.25, 0.5)) }}>
            <Label c={c} size={ty.label} colour={k === 3 ? c.accent : c.muted}>{dDay === 0 ? "Today" : `Day ${dDay}`}</Label>
          </div>
        ))}
        {tall ? (
          // the forecast's faint area, already waiting below: it carries into shot 2
          <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
            <path d={`${linePath(PATH.map((v) => v / 100), 0, 1120, W, 760)} L ${W} ${H} L 0 ${H} Z`} fill={alpha(c.accent, 0.16)} opacity={appear(t, 1.3, 1)} />
          </svg>
        ) : null}
      </Camera>
    </Shot>
  )

  /* ---------- shot 2: the answer, two figures ---------- */
  const cashP = appear(t, cashAt, 1.3)
  const runP = appear(t, runAt, 1.1)
  const months = 14.2
  const barTop = tall ? 1000 : 820
  const shot2 = (
    <Shot t={t} from={b} to={d} W={W} H={H}>
      <Camera t={t} seconds={seconds} W={W} H={H} from={b} to={d} move="push" amount={0.05} origin={tall ? "50% 35%" : "20% 45%"}>
        <div style={{ position: "absolute", left: m, top: tall ? 280 : 150, ...blurIn(appear(t, b + 0.1, 0.5)) }}>
          <Label c={c} size={ty.label}>Cash today</Label>
        </div>
        <div style={{ position: "absolute", left: m - 8, top: tall ? 340 : 200, ...blurIn(appear(t, cashAt, 0.6)) }}>
          <Figure c={c} size={tall ? 260 : 300}>
            <span style={{ color: c.accent }}>₹</span>
            {countTo(24.8, cashP, 1)}
            <span style={{ fontSize: "0.55em", color: c.muted }}>L</span>
          </Figure>
        </div>
        <Rule c={c} left={m} top={tall ? 680 : 540} width={tall ? lineW : 1060} p={appear(t, cashAt + 0.4, 0.8)} />
        <div style={{ position: "absolute", left: m, top: tall ? 720 : 580, display: "flex", alignItems: "baseline", gap: 22, ...slide(appear(t, runAt, 0.6), "left", 50), opacity: appear(t, runAt, 0.6) }}>
          <Figure c={c} size={tall ? 150 : 150}>{countTo(months, runP, 1)}</Figure>
          <div style={{ fontFamily: c.look.text, fontSize: ty.body, color: c.muted, fontWeight: 400 }}>months runway</div>
        </div>
        {/* runway as a measured line: one tick per month, filled to 14.2 */}
        {Array.from({ length: 19 }, (_, i) => i).map((i) => {
          const x = m + ((tall ? lineW : 1060) * i) / 18
          const lit = i <= months * runP
          return <div key={i} style={{ position: "absolute", left: x, top: barTop - (i % 6 === 0 ? 30 : 18), width: 2, height: i % 6 === 0 ? 30 : 18, background: lit ? c.accent : c.hair, opacity: appear(t, runAt + 0.1 + i * 0.02, 0.3) }} />
        })}
        <div style={{ position: "absolute", left: m, top: barTop, height: 4, width: (tall ? lineW : 1060) * (months / 18) * runP, background: c.accent }} />
        <Rule c={c} left={m} top={barTop + 1} width={tall ? lineW : 1060} p={appear(t, runAt, 0.7)} colour={c.hair} />
        {tall ? (
          <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
            <path d={`${linePath(PATH.map((v) => v / 100), 0, 1120, W, 760)} L ${W} ${H} L 0 ${H} Z`} fill={alpha(c.accent, 0.16)} />
            <path d={linePath(PATH.map((v) => v / 100), 0, 1120, W, 760)} fill="none" stroke={c.text} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" opacity={appear(t, runAt, 1)} />
          </svg>
        ) : null}
      </Camera>
    </Shot>
  )

  /* ---------- shot 3: the 90-day forecast, the shortage flagged ---------- */
  const cx = m
  const cw = lineW
  const cy = tall ? 520 : 400
  const ch = tall ? 700 : 440
  const draw = appear(t, d + 0.2, 1.8)
  const yOf = (v: number) => cy + (1 - v / 100) * ch
  const pathD = linePath(PATH.map((v) => v / 100), cx, cy, cw, ch)
  const safeY = yOf(SAFE)
  const dipX = cx + (cw * DIP) / (PATH.length - 1)
  const dipY = yOf(PATH[DIP])
  const brY = tall ? cy + ch + 40 : cy + ch + 60
  const flag = appear(t, flagAt, 0.6)
  const shot3 = (
    <Shot t={t} from={d} to={seconds} W={W} H={H}>
      <Title c={c} t={t} tall={tall} at={d + 0.05} size={tall ? ty.display : ty.title} top={tall ? 270 : 110} width={tall ? 940 : 1100} align="left" left={m} eyebrow="Next 90 days">
        A shortage, seen <b>12 days</b> ahead
      </Title>
      <Camera t={t} seconds={seconds} W={W} H={H} from={d} move="push" amount={0.045} origin={`${((dipX / W) * 100).toFixed(1)}% ${((safeY / H) * 100).toFixed(1)}%`}>
        <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <defs>
            <clipPath id="s01draw">
              <rect x={cx - 10} y={0} width={(cw + 20) * draw} height={H} />
            </clipPath>
            <linearGradient id="s01fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={c.accent} stopOpacity={0.22} />
              <stop offset="1" stopColor={c.accent} stopOpacity={0} />
            </linearGradient>
          </defs>
          <line x1={cx} x2={cx + cw * appear(t, d + 0.1, 0.9)} y1={safeY} y2={safeY} stroke={c.muted} strokeWidth={2} strokeDasharray="6 10" />
          <g clipPath="url(#s01draw)">
            <path d={`${pathD} L ${cx + cw} ${tall ? H : cy + ch + 60} L ${cx} ${tall ? H : cy + ch + 60} Z`} fill="url(#s01fill)" />
            <path d={pathD} fill="none" stroke={c.text} strokeWidth={tall ? 5 : 4} strokeLinejoin="round" strokeLinecap="round" />
          </g>
          {/* the flag: a marker on the dip and a bracket back to today */}
          <circle cx={dipX} cy={dipY} r={14 * flag} fill={c.accent} />
          <circle cx={dipX} cy={dipY} r={30} fill="none" stroke={c.accent} strokeWidth={2} opacity={flag} />
          <line x1={dipX} x2={dipX} y1={dipY + 34} y2={brY} stroke={c.accent} strokeWidth={2} opacity={flag} />
          <line x1={cx} x2={cx + (dipX - cx) * flag} y1={brY} y2={brY} stroke={c.accent} strokeWidth={3} />
          <line x1={cx} x2={cx} y1={brY - 20} y2={brY + 20} stroke={c.accent} strokeWidth={3} opacity={flag} />
        </svg>
        <div style={{ position: "absolute", left: cx + cw - 300, width: 300, textAlign: "right", top: safeY + 18, ...blurIn(appear(t, d + 0.5, 0.5)) }}>
          <Label c={c} size={ty.label}>Safe level</Label>
        </div>
        <div style={{ position: "absolute", left: dipX + 40, top: dipY + 48, width: tall ? 520 : 560, ...slide(flag, "left", 40), opacity: flag }}>
          <Label c={c} size={ty.label} colour={c.accent}>Shortage flagged</Label>
        </div>
      </Camera>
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
