import React from "react"

import { alpha, appear, between, blurIn, Camera, countTo, Label, onBeat, Rise, tween, type SceneProps } from "../../src/kit"

const SALARY = 60000
const PARTS = [
  { name: "Rent", share: 35 },
  { name: "Food", share: 20 },
  { name: "Travel", share: 10 },
  { name: "Everything else", share: 15 },
  { name: "Savings", share: 20 },
]

/**
 * REFERENCE SCENE 7, "Where does a salary go?" (minimal look, 10 seconds): a donut chart.
 *
 * The motif is the ring. A hairline ring is drawn, the five parts are drawn round it one beat apart with their rows
 * of the list, then every part but the savings falls quiet, the savings arc thickens, and the figure in the middle
 * changes from the salary to what is saved in a month and then in a year. At the end the arcs run back.
 *
 * What to take from it: four parts are shades of the text colour and only the part the scene is about takes the
 * accent; each arc is a stroked circle drawn by its dash length, so it grows round the ring; the list beside the
 * chart is plain rows on hairlines, not a legend of coloured boxes; invented figures are labelled as sample figures.
 */
export default function Scene({ t, seconds, tall, W, H, c, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look

  /* the moments of the scene */
  const first = 1.67
  const every = 0.833
  const focus = on(5.83)
  const yearly = on(7.5)
  const leave = 9.15

  /* one layout for each stage */
  const L = tall
    ? { head: { left: 70, top: 250, size: 84 }, ring: { x: 540, y: 1130, r: 300, stroke: 86 }, middle: 96, list: { left: 70, top: 430, width: 940, pitch: 52, name: 30, share: 36 }, origin: "50% 59%" }
    : { head: { left: 110, top: 96, size: 88 }, ring: { x: 600, y: 610, r: 230, stroke: 70 }, middle: 84, list: { left: 1080, top: 392, width: 730, pitch: 88, name: 36, share: 48 }, origin: "31% 56%" }
  const around = 2 * Math.PI * L.ring.r
  const shades = [0.85, 0.6, 0.42, 0.27]
  const focused = tween(t, [focus, focus + 0.6], [0, 1], "inOut")
  const gone = tween(t, [leave, leave + 0.45], [1, 0], "in")
  let before = 0
  const parts = PARTS.map((part, n) => {
    const start = before
    before += part.share / 100
    const saved = part.name === "Savings"
    return { ...part, n, start, saved, at: on(first + n * every), colour: saved ? c.accent : alpha(c.text, shades[n]) }
  })
  const saved = (SALARY * 20) / 100

  return (
    <>
      <div style={{ position: "absolute", left: L.head.left, top: L.head.top, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.1, whiteSpace: "nowrap", color: c.text }}>
        <Rise p={between(t, 0.3, focus + 0.3)}>Where does a salary go?</Rise>
      </div>
      <div style={{ position: "absolute", left: L.head.left, top: L.head.top, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.1, whiteSpace: "nowrap", color: c.text }}>
        <Rise p={between(t, focus + 0.45, leave + 0.1)}>
          <span style={{ color: c.accent }}>One fifth</span>, kept.
        </Rise>
      </div>

      <Camera t={t} seconds={seconds} W={W} H={H} from={focus} to={leave} amount={0.04} origin={L.origin}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <g transform={`rotate(-90 ${L.ring.x} ${L.ring.y})`}>
            <circle cx={L.ring.x} cy={L.ring.y} r={L.ring.r} fill="none" stroke={c.hair} strokeWidth={2} strokeDasharray={`${around * Math.min(tween(t, [0.8, 1.7], [0, 1], "inOut"), gone)} ${around}`} />
            {parts.map((part) => {
              const p = Math.min(tween(t, [part.at, part.at + 0.7], [0, 1], "out"), part.saved ? tween(t, [leave + 0.15, leave + 0.55], [1, 0.012], "in") : gone)
              const length = Math.max(0, ((part.share / 100) * around - 6) * p)
              if (length <= 0) return null
              return (
                <circle
                  key={part.name}
                  cx={L.ring.x}
                  cy={L.ring.y}
                  r={L.ring.r}
                  fill="none"
                  stroke={part.colour}
                  strokeWidth={L.ring.stroke + (part.saved ? 26 * focused * gone : 0)}
                  strokeDasharray={`${length} ${around}`}
                  strokeDashoffset={-(part.start * around + 3)}
                  opacity={part.saved ? 1 : 1 - 0.62 * focused}
                />
              )
            })}
          </g>
        </svg>

        {/* the figure in the middle: the salary, then what is kept in a month, then in a year */}
        <div style={{ position: "absolute", left: L.ring.x - 220, width: 440, top: L.ring.y - L.middle * 0.62, textAlign: "center", fontFamily: look.numeral, fontSize: L.middle, fontWeight: look.weight, letterSpacing: "-0.045em", lineHeight: 1, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
          <div style={{ position: "absolute", left: 0, width: 440, color: c.text }}>
            <Rise p={between(t, on(0.83), focus + 0.2)}>₹{countTo(SALARY, 1)}</Rise>
          </div>
          <div style={{ position: "absolute", left: 0, width: 440, color: c.accent }}>
            <Rise p={between(t, focus + 0.3, leave + 0.1)}>₹{countTo(saved + saved * 11 * tween(t, [yearly, yearly + 0.9], [0, 1], "out"), 1)}</Rise>
          </div>
        </div>
        <div style={{ position: "absolute", left: L.ring.x - 220, width: 440, top: L.ring.y + L.middle * 0.55, display: "flex", justifyContent: "center", ...blurIn(between(t, on(0.83) + 0.3, leave, 0.4), 5) }}>
          <Label c={c} size={20} colour={t >= focus + 0.3 ? c.accent : c.muted}>{t < focus + 0.3 ? "A month" : t < yearly ? "Kept every month" : "Kept in a year"}</Label>
        </div>
      </Camera>

      {/* the list: one row for each part, arriving with its arc */}
      {parts.map((part) => {
        const p = Math.min(appear(t, part.at + 0.1, 0.5), gone)
        const dim = part.saved ? 1 : 1 - 0.55 * focused
        return (
          <div key={part.name} style={{ position: "absolute", left: L.list.left, top: L.list.top + part.n * L.list.pitch, width: L.list.width, height: L.list.pitch, opacity: p * dim, transform: `translate3d(${((1 - p) * 30).toFixed(2)}px, 0, 0)` }}>
            <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 1.5, background: c.hair }} />
            <div style={{ position: "absolute", left: 0, bottom: L.list.pitch * 0.2, fontSize: L.list.name, fontWeight: part.saved ? 600 : 400, color: part.saved ? c.accent : c.text, whiteSpace: "nowrap" }}>{part.name}</div>
            <div style={{ position: "absolute", right: tall ? 130 : 170, bottom: L.list.pitch * 0.24, fontFamily: look.mono, fontSize: tall ? 22 : 24, letterSpacing: "0.06em", color: c.muted, whiteSpace: "nowrap" }}>₹{countTo((SALARY * part.share) / 100, 1)}</div>
            <div style={{ position: "absolute", right: 0, bottom: L.list.pitch * 0.16, fontFamily: look.numeral, fontSize: L.list.share, fontWeight: look.weight, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums", color: part.saved ? c.accent : c.text, whiteSpace: "nowrap" }}>{part.share}%</div>
          </div>
        )
      })}

      <div style={{ position: "absolute", left: L.head.left, top: tall ? 372 : 216, opacity: Math.min(appear(t, 1.2, 0.5), gone) }}>
        <Label c={c} size={18}>Sample figures</Label>
      </div>
    </>
  )
}
