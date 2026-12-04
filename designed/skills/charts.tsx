import React from "react"

import { alpha, between, Camera, countTo, drawn, Label, plot, Rise, tiles, tween, type SceneProps } from "../src/kit"

const MONTHS = [12, 14, 13, 17, 21, 20, 26, 31, 30, 38, 44, 52]
const SPEND = [38, 24, 16, 12, 10]

/**
 * TECHNIQUE SCENE "charts" (8 seconds): charts worked out from their figures.
 *
 * The motif is the tip of the line. Gridlines rule themselves in at the scale's own ticks, the line draws through
 * twelve sample months with the area filling under it and the figure counting with the tip, then the area folds
 * into a treemap of where the total went, the largest tile in the accent.
 *
 * What to take from it: `plot` gives the path, the area and every point from the numbers, so the figure and the
 * drawing cannot disagree; `ticks()` are the scale's round values; `tiles` shares a frame out by value.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const frame = tall ? { left: 80, top: 760, width: 920, height: 760 } : { left: 120, top: 330, width: 1680, height: 600 }
  const head = tall ? { left: 80, top: 230, size: 84 } : { left: 120, top: 90, size: 80 }
  const chart = plot(MONTHS, frame, { to: 60, smooth: true })
  const draw = tween(t, [0.8, 3.6], [0, 1], "inOut")
  const fold = tween(t, [4.4, 5.2], [0, 1], "inOut")
  const leave = tween(t, [seconds - 0.6, seconds - 0.15], [1, 0], "in")
  const reached = Math.min(MONTHS.length - 1, Math.floor(draw * (MONTHS.length - 1)))
  const tip = chart.at(reached)
  const blocks = tiles(SPEND, frame, 10)
  return (
    <Camera t={t} seconds={seconds} W={W} H={H} move="push" amount={0.04}>
      <div style={{ position: "absolute", left: head.left, top: head.top, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: head.size, lineHeight: 1.1, color: c.text, whiteSpace: "nowrap" }}>
        <Rise p={between(t, 0.3, 4.3)}>
          Orders a month: <span style={{ color: c.accent, fontFamily: c.look.numeral }}>{countTo(MONTHS[reached], 1)}k</span>
        </Rise>
      </div>
      <div style={{ position: "absolute", left: head.left, top: head.top, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: head.size, lineHeight: 1.1, color: c.text, whiteSpace: "nowrap" }}>
        <Rise p={between(t, 4.6, seconds - 0.4)}>Where they came from</Rise>
      </div>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, opacity: 1 - fold }}>
        {chart.ticks(4).map((value, n) => (
          <g key={value} opacity={tween(t, [0.4 + n * 0.08, 0.9 + n * 0.08], [0, 1])}>
            <line x1={frame.left} x2={frame.left + frame.width} y1={chart.y(value)} y2={chart.y(value)} stroke={c.hair} strokeWidth={2} />
            <text x={frame.left} y={chart.y(value) - 12} fill={c.muted} fontFamily={c.look.mono} fontSize={tall ? 26 : 24}>{value}k</text>
          </g>
        ))}
        <clipPath id="swept"><rect x={frame.left} y={frame.top - 40} width={frame.width * draw} height={frame.height + 40} /></clipPath>
        <path d={chart.area} fill={alpha(c.accent, 0.22)} clipPath="url(#swept)" />
        <path d={chart.line} fill="none" stroke={c.accent} strokeWidth={8} strokeLinecap="round" {...drawn(chart.line, draw)} />
        <circle cx={tip.x} cy={tip.y} r={16} fill={c.accent} />
      </svg>
      {blocks.map((block, n) => {
        const p = tween(t, [4.6 + n * 0.12, 5.3 + n * 0.12], [0, 1], "out") * leave
        return (
          <div key={n} style={{ position: "absolute", left: block.left, top: block.top + (1 - p) * block.height, width: block.width, height: block.height * p, overflow: "hidden", background: n === 0 ? c.accent : alpha(c.text, 0.1 + 0.07 * (4 - n)) , borderRadius: c.look.radius }}>
            <div style={{ position: "absolute", left: 28, top: 22, fontFamily: c.look.numeral, fontSize: Math.min(110, block.height * 0.34, block.width * 0.3), fontWeight: c.look.weight, color: n === 0 ? c.bg : c.text }}>{block.value}%</div>
            <div style={{ position: "absolute", left: 30, bottom: 22 }}><Label c={c} size={tall ? 24 : 22} colour={n === 0 ? c.bg : c.muted}>{["Search", "Referrals", "Social", "Email", "Direct"][block.index]}</Label></div>
          </div>
        )
      })}
    </Camera>
  )
}
