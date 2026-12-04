import React from "react"

import { alpha, between, Camera, heat, Label, Rise, tween, type SceneProps } from "../src/kit"

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const HOURS = ["6", "8", "10", "12", "14", "16", "18", "20", "22"]
/** Sample orders in each two-hour slot, a row for each day. */
const ORDERS = [
  [4, 9, 12, 22, 14, 11, 19, 26, 9],
  [3, 8, 11, 21, 13, 12, 20, 27, 8],
  [4, 9, 13, 23, 15, 12, 22, 29, 10],
  [5, 10, 12, 24, 14, 13, 23, 31, 11],
  [5, 11, 14, 26, 17, 16, 30, 44, 21],
  [8, 16, 24, 35, 28, 27, 41, 58, 33],
  [9, 18, 26, 33, 25, 22, 34, 39, 15],
]

/**
 * TECHNIQUE SCENE "time" (8 seconds): a pattern across the week as a heat map.
 *
 * The motif is the strongest cell. The week arrives as a grid, column by column as the day runs from morning to
 * night, each cell as strong as its figure; then every cell but the busiest falls pale, a ring closes on that one
 * and its figure is set large.
 *
 * What to take from it: `heat` works the cells and their strength out from the table, so the picture cannot
 * disagree with the figures; time runs left to right; one cell is the point and only it gets the ring.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const frame = tall ? { left: 170, top: 700, width: 830, height: 900 } : { left: 300, top: 330, width: 1500, height: 610 }
  const head = tall ? { left: 80, top: 210, size: 84 } : { left: 120, top: 90, size: 80 }
  const cells = heat(ORDERS, frame, tall ? 10 : 12)
  const best = cells.reduce((top, cell) => (cell.value > top.value ? cell : top))
  const point = tween(t, [4.2, 5.0], [0, 1], "inOut")
  const leave = tween(t, [seconds - 0.6, seconds - 0.15], [1, 0], "in")
  return (
    <Camera t={t} seconds={seconds} W={W} H={H} move="push" amount={0.04}>
      <div style={{ position: "absolute", left: head.left, top: head.top, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: head.size, lineHeight: 1.1, color: c.text, whiteSpace: "nowrap" }}>
        <Rise p={between(t, 0.3, 4.3)}>When the orders come</Rise>
      </div>
      <div style={{ position: "absolute", left: head.left, top: head.top, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: head.size, lineHeight: 1.1, color: c.text, whiteSpace: "nowrap" }}>
        <Rise p={between(t, 4.6, seconds - 0.4)}>
          Saturday, 8 pm: <span style={{ color: c.accent, fontFamily: c.look.numeral }}>{best.value}</span>
        </Rise>
      </div>
      {cells.map((cell) => {
        const p = tween(t, [0.7 + cell.column * 0.26 + cell.row * 0.03, 1.2 + cell.column * 0.26 + cell.row * 0.03], [0, 1], "out") * leave
        const mine = cell === best
        const level = mine ? cell.level : cell.level * (1 - 0.72 * point)
        return <div key={`${cell.row}-${cell.column}`} style={{ position: "absolute", left: cell.left, top: cell.top + (1 - p) * 14, width: cell.width, height: cell.height, borderRadius: Math.min(c.look.radius, 14), background: alpha(c.accent, 0.1 + 0.9 * level), opacity: p }} />
      })}
      <div style={{ position: "absolute", left: best.left - 14, top: best.top - 14, width: best.width + 28, height: best.height + 28, borderRadius: Math.min(c.look.radius, 14) + 14, border: `6px solid ${c.text}`, boxSizing: "border-box", opacity: point * leave, transform: `scale(${1.5 - 0.5 * point})` }} />
      {DAYS.map((day, n) => (
        <div key={day} style={{ position: "absolute", left: frame.left - (tall ? 100 : 130), top: cells[n * HOURS.length].top + cells[0].height / 2 - 16, opacity: tween(t, [0.4 + n * 0.05, 0.8 + n * 0.05], [0, 1]) * leave }}>
          <Label c={c} size={tall ? 26 : 26} colour={n === best.row && point > 0.5 ? c.text : c.muted}>{day}</Label>
        </div>
      ))}
      {HOURS.map((hour, n) => (
        <div key={hour} style={{ position: "absolute", left: cells[n].left, width: cells[n].width, textAlign: "center", top: frame.top + frame.height + 22, fontFamily: c.look.mono, fontSize: tall ? 24 : 26, color: n === best.column && point > 0.5 ? c.text : alpha(c.text, 0.6), opacity: tween(t, [0.7 + n * 0.26, 1.1 + n * 0.26], [0, 1]) * leave }}>
          {hour}
        </div>
      ))}
      <div style={{ position: "absolute", left: head.left, top: head.top + head.size * 1.45, opacity: between(t, 1.0, seconds - 0.5) }}>
        <Label c={c} size={tall ? 26 : 24}>Sample week, orders every two hours</Label>
      </div>
    </Camera>
  )
}
