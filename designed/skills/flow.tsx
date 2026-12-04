import React from "react"

import { along, between, drawn, Label, link, Rise, stations, tween, type SceneProps } from "../src/kit"

const STEPS = ["Order", "Pack", "Ship", "Track", "Deliver"]

/**
 * TECHNIQUE SCENE "flow" (8 seconds): a process as one line.
 *
 * The motif is the marker on the line. A thick line draws itself through five stations; the marker rides its tip;
 * each station's ring fills as the marker arrives and its step is set large in one fixed place, replacing the one
 * before; at the end the line runs out behind the marker.
 *
 * What to take from it: the line is the hero, not boxes with arrows; `stations` lays the steps across the wide
 * stage and down the tall one; `link` is the one path, `drawn` draws it and `along` carries the marker.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const frame = tall ? { left: 150, top: 760, width: 0, height: 900 } : { left: 200, top: 700, width: 1520, height: 0 }
  const places = stations(STEPS.length, frame, tall ? "down" : "across")
  const path = link(places)
  const run = tween(t, [0.9, seconds - 1.9], [0, 1], "inOut")
  const gone = tween(t, [seconds - 1.2, seconds - 0.35], [0, 1], "in")
  const marker = along(path, run)
  const reached = (n: number) => run >= n / (STEPS.length - 1) - 0.004
  const now = STEPS.reduce((last, _, n) => (reached(n) ? n : last), 0)
  const moments = STEPS.map((_, n) => 0.9 + (n / (STEPS.length - 1)) * (seconds - 2.8))
  const head = tall ? { left: 80, top: 210, size: 60 } : { left: 200, top: 110, size: 56 }
  const big = tall ? { left: 80, top: 330, size: 190 } : { left: 200, top: 200, size: 300 }
  const length = tall ? frame.height : frame.width
  return (
    <>
      <div style={{ position: "absolute", left: head.left, top: head.top, fontFamily: c.look.display, fontWeight: 500, fontSize: head.size, color: c.muted }}>
        <Rise p={between(t, 0.3, seconds - 0.6)}>From the tap to the door</Rise>
      </div>
      {STEPS.map((step, n) => (
        <div key={step} style={{ position: "absolute", left: big.left, top: big.top, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: big.size, lineHeight: 1.05, color: n === STEPS.length - 1 ? c.accent : c.text, whiteSpace: "nowrap" }}>
          <Rise p={between(t, moments[n] + (n ? 0.05 : -0.3), n === STEPS.length - 1 ? seconds - 0.5 : moments[n + 1] + 0.05, 0.45, 0.2)}>{step}</Rise>
        </div>
      ))}
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        <path d={path} fill="none" stroke={c.hair} strokeWidth={6} strokeLinecap="round" opacity={tween(t, [0.4, 0.9], [0, 1]) * (1 - gone)} />
        <path d={path} fill="none" stroke={c.accent} strokeWidth={14} strokeLinecap="round" strokeDasharray={`${length * (run - gone * run)} ${length * 2}`} strokeDashoffset={-length * gone * run} />
        {places.map((place, n) => {
          const p = tween(t, [0.5 + n * 0.08, 0.9 + n * 0.08], [0, 1], "out") * (1 - gone)
          const full = reached(n) ? tween(t, [moments[n], moments[n] + 0.3], [0, 1], "out") : 0
          return (
            <g key={n} opacity={p}>
              <circle cx={place.x} cy={place.y} r={22 + 6 * full} fill={c.bg} stroke={full ? c.accent : c.muted} strokeWidth={6} />
              <circle cx={place.x} cy={place.y} r={13 * full} fill={c.accent} />
            </g>
          )
        })}
        <circle cx={marker.x} cy={marker.y} r={30} fill={c.accent} opacity={tween(t, [0.7, 0.9], [0, 1]) * tween(t, [seconds - 0.5, seconds - 0.25], [1, 0], "in")} />
        <circle cx={marker.x} cy={marker.y} r={11} fill={c.bg} opacity={tween(t, [0.7, 0.9], [0, 1]) * tween(t, [seconds - 0.5, seconds - 0.25], [1, 0], "in")} />
      </svg>
      {places.map((place, n) => (
        <div key={n} style={{ position: "absolute", left: tall ? place.x + 70 : place.x - 150, top: tall ? place.y - 22 : place.y + 64, width: tall ? 600 : 300, textAlign: tall ? "left" : "center", opacity: tween(t, [0.6 + n * 0.08, 1.0 + n * 0.08], [0, 1]) * (1 - gone) }}>
          <Label c={c} size={tall ? 30 : 26} colour={n === now ? c.text : c.muted}>{`0${n + 1} ${STEPS[n]}`}</Label>
        </div>
      ))}
      <div style={{ position: "absolute", left: tall ? 80 : 200, top: tall ? H - 150 : H - 110, opacity: between(t, 1.2, seconds - 0.6) }}>
        <Label c={c} size={tall ? 26 : 24}>Sample process</Label>
      </div>
    </>
  )
}
