import React from "react"

import { alpha, appear, between, blurIn, Camera, Label, onBeat, Rise, tween, type SceneProps } from "../../src/kit"

const DAYS = 365
const MINUTES = 20

/**
 * REFERENCE SCENE 8, "Twenty minutes a day" (cinematic look, 10 seconds): a chart made of units.
 *
 * The motif is one dot: one day. It becomes a year of 365 dots, the year fills day by day while the hours add up,
 * and then the same dots travel into three blocks of forty hours: the total, seen as three working weeks. At the
 * end the dots go out and the first one is left.
 *
 * What to take from it: every dot is drawn from its number, so the same 365 dots can be a calendar and then three
 * blocks, moving from one to the other instead of being swapped; a figure too big to feel (121 hours) is turned
 * into something the viewer knows (three working weeks); the stagger is worked out from the dot's number.
 */
export default function Scene({ t, seconds, tall, W, H, c, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look

  /* the moments of the scene */
  const spread = 1.2
  const fill = on(2.81)
  const filled = 6.3
  const group = on(6.56)
  const leave = 9.15

  /* one layout for each stage: the year as a calendar, then as three blocks of 122 days */
  const L = tall
    ? { head: { left: 70, top: 250, size: 96 }, heads: [["Twenty minutes", "a day."], ["Three full", "work weeks."]], label: { left: 70, top: 500 }, figure: { left: 64, top: 532, size: 100 }, cell: 42, r: 12, year: (i: number) => ({ x: 70 + (i % 14) * 42, y: 670 + Math.floor(i / 14) * 42 }), block: (b: number, j: number) => ({ x: 70 + (j % 14) * 42, y: 670 + b * 400 + Math.floor(j / 14) * 42 }), tag: (b: number) => ({ left: 700, top: 670 + b * 400 + 4 }), origin: "40% 60%" }
    : { head: { left: 110, top: 96, size: 88 }, heads: [["Twenty minutes a day."], ["Three full work weeks."]], label: { left: 110, top: 250 }, figure: { left: 104, top: 286, size: 190 }, cell: 32, r: 10, year: (i: number) => ({ x: 110 + Math.floor(i / 7) * 32, y: 600 + (i % 7) * 32 }), block: (b: number, j: number) => ({ x: 110 + b * 600 + (j % 14) * 32, y: 560 + Math.floor(j / 14) * 32 }), tag: (b: number) => ({ left: 110 + b * 600, top: 868 }), origin: "50% 62%" }

  const days = DAYS * tween(t, [fill, filled], [0, 1], "inOut")
  const hours = Math.floor((days * MINUTES) / 60)
  const gone = (i: number) => (i === 0 ? 1 : tween(t, [leave + (1 - i / DAYS) * 0.25, leave + 0.25 + (1 - i / DAYS) * 0.25], [1, 0], "in"))
  const accentWords = (text: string) => text.split(/(work weeks\.)/).map((part, n) => (part === "work weeks." ? <span key={n} style={{ color: c.accent }}>work weeks</span> : part)).concat(text.includes("work weeks.") ? ["."] : [])

  return (
    <>
      {L.heads.map((lines, h) =>
        lines.map((text, n) => (
          <div key={`${h}-${n}`} style={{ position: "absolute", left: L.head.left, top: L.head.top + n * L.head.size * 1.14, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.12, whiteSpace: "nowrap", color: c.text }}>
            <Rise p={h === 0 ? between(t, 0.4 + n * 0.12, group + 0.1) : between(t, group + 0.35 + n * 0.12, leave + 0.1)}>{h ? accentWords(text) : text}</Rise>
          </div>
        )),
      )}

      <div style={{ position: "absolute", ...L.label, ...blurIn(between(t, fill - 0.2, leave, 0.4), 5) }}>
        <Label c={c} size={22} colour={c.accent}>{t < group ? `Day ${Math.max(1, Math.ceil(days))}` : "In one year"}</Label>
      </div>
      <div style={{ position: "absolute", left: L.figure.left, top: L.figure.top, fontFamily: look.numeral, fontSize: L.figure.size, fontWeight: look.weight, letterSpacing: "-0.04em", lineHeight: 1, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", color: c.text }}>
        <Rise p={between(t, fill - 0.2, leave)}>
          {hours}
          <span style={{ fontSize: "0.4em", letterSpacing: "-0.01em", marginLeft: 18, color: c.muted }}>hours</span>
        </Rise>
      </div>

      <Camera t={t} seconds={seconds} W={W} H={H} from={group} to={leave} amount={0.03} origin={L.origin}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {Array.from({ length: DAYS }, (_, i) => {
            const born = i === 0 ? appear(t, 0.2, 0.5) : tween(t, [spread + i * 0.0036, spread + 0.35 + i * 0.0036], [0, 1], "out")
            const size = born * gone(i)
            if (size <= 0) return null
            const from = L.year(i)
            const to = L.block(Math.floor(i / 122), i % 122)
            const move = tween(t, [group + (i % 122) * 0.004, group + 0.8 + (i % 122) * 0.004], [0, 1], "inOut")
            const lit = i === 0 ? 1 : tween(days, [i, i + 1], [0, 1], "linear")
            return <circle key={i} cx={from.x + (to.x - from.x) * move + L.cell / 2} cy={from.y + (to.y - from.y) * move + L.cell / 2} r={L.r * size} fill={lit > 0 ? c.accent : alpha(c.text, 0.22)} fillOpacity={lit > 0 ? 0.35 + 0.65 * lit : 1} />
          })}
        </svg>
        {[0, 1, 2].map((b) => (
          <div key={b} style={{ position: "absolute", ...L.tag(b), ...blurIn(between(t, group + 1.0 + b * 0.3, leave, 0.4), 5) }}>
            <Label c={c} size={20}>Week {b + 1} · 40 hours</Label>
          </div>
        ))}
      </Camera>
    </>
  )
}
