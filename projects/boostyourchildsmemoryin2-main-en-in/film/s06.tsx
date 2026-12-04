import React from "react"
import { PiCheck } from "react-icons/pi"

import { alpha, appear, between, Card, Cursor, Label, morph, onBeat, settle, slide, tween, when, type SceneProps } from "../../src/kit"
import { lerp, Lines, R0, SKY } from "./shared"

/**
 * s06, "Register before midnight".
 *
 * The motif is the memory dot, at the centre where s05 left it. It stretches into the full-width "Register ₹99"
 * button, and the registration screen grows up out of it with a huge ₹99. A wall clock draws itself beside it and
 * its minute hand sweeps up to twelve: midnight. As it arrives, "Then ₹999" rises under the price. A pointer
 * presses the button, which answers with a tick and holds. The screen folds back into the button and the button
 * draws itself in to the dot, held, alone at the centre.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look

  /* the moments of the scene */
  const stretch = 0.2
  const grow = 0.75
  const price = when(voice, "99 only", 1.2)
  const clockIn = when(voice, "this offer", 2.4)
  const midnight = when(voice, "then the price", 4.4)
  const seats = when(voice, "seats are", 6.1)
  const press = on(7.7)
  const leave = seconds - 0.85
  const gone = seconds - 0.3

  /* one layout for each stage */
  const L = tall
    ? {
        head: { left: 70, top: 250, size: 96 },
        card: { left: 70, top: 520, width: 940, height: 660 },
        button: { left: 110, top: 1050, width: 860, height: 100 },
        fig: 220,
        clock: { x: 540, y: 1640, r: 300 },
        labels: { left: 70, top: 1206 },
      }
    : {
        head: { left: 1040, top: 96, size: 88 },
        card: { left: 110, top: 120, width: 840, height: 780 },
        button: { left: 150, top: 770, width: 760, height: 96 },
        fig: 240,
        clock: { x: 1310, y: 565, r: 225 },
        labels: { left: 1040, top: 836 },
      }
  const C = L.card
  const Bt = L.button

  /* the dot becomes the button and, at the end, the dot again */
  const s1 = settle(t, stretch, 9)
  const s2 = tween(t, [leave + 0.2, gone], [0, 1], "inOut")
  const dot = { left: W / 2 - R0, top: H / 2 - R0, width: 2 * R0, height: 2 * R0, radius: R0, colour: c.accent }
  const btn = { left: Bt.left, top: Bt.top, width: Bt.width, height: Bt.height, radius: 20, colour: c.accent }
  const shape = s2 > 0 ? morph(s2, btn, dot) : morph(s1, dot, btn)
  const pressed = tween(t, [press, press + 0.09], [0, 1], "out") * tween(t, [press + 0.09, press + 0.3], [1, 0], "inOut")
  const done = tween(t, [press + 0.1, press + 0.5], [0, 1], "out")
  const words = tween(s1, [0.6, 1], [0, 1]) * (1 - tween(t, [leave, leave + 0.2], [0, 1], "in"))

  /* the screen grows up out of the button and folds back into it */
  const up = tween(t, [grow, grow + 0.7], [0, 1], "out") * (1 - tween(t, [leave, leave + 0.3], [0, 1], "in"))
  const row = (n: number) => appear(t, grow + 0.35 + n * 0.12, 0.45) * (1 - tween(t, [leave - 0.1, leave + 0.15], [0, 1], "in"))
  const rowStyle = (n: number): React.CSSProperties => ({ opacity: row(n), transform: `translate3d(0, ${((1 - row(n)) * 16).toFixed(1)}px, 0)` })

  /* the clock: the face draws, the minute hand climbs to twelve */
  const face = tween(t, [clockIn, clockIn + 0.6], [0, 1], "out") * (1 - tween(t, [leave, leave + 0.35], [0, 1], "in"))
  const sweep = tween(t, [clockIn + 0.3, midnight], [0, 1], "inOut")
  const minute = -60 + 60 * sweep
  const hour = -5 + 5 * sweep
  const K = L.clock

  return (
    <>
      <Lines c={c} left={L.head.left} top={L.head.top} size={L.head.size} p={(n) => between(t, 0.35 + n * 0.15, leave + 0.2)} lines={["Register now", <>for <span key="p" style={{ color: c.accent }}>₹99</span> only</>]} />

      {/* the registration screen */}
      <div style={{ position: "absolute", left: C.left, top: C.top, width: C.width, height: C.height, clipPath: `inset(${((1 - up) * 100).toFixed(2)}% 0 0 0 round 22px)` }}>
        <Card c={c} left={0} top={0} width={C.width} height={C.height} radius={22}>
          <div style={{ position: "absolute", left: 40, right: 40, top: 36, display: "flex", justifyContent: "space-between", ...rowStyle(0) }}>
            <Label c={c} size={tall ? 26 : 22} colour={c.cardMuted}>Live webinar</Label>
            <Label c={c} size={tall ? 26 : 22} colour={c.cardMuted}>Sun 6 Dec · 4:00 PM</Label>
          </div>
          <div style={{ position: "absolute", left: 40, top: 88, fontFamily: look.display, fontSize: tall ? 52 : 50, fontWeight: look.weight, letterSpacing: look.tracking, color: c.cardText, ...rowStyle(1) }}>Boost Your Child's Memory</div>
          <div style={{ position: "absolute", left: 40, right: 40, top: 172, height: 2, background: c.line, transform: `scaleX(${row(1)})`, transformOrigin: "0 0" }} />
          <div style={{ position: "absolute", left: 32, top: tall ? 208 : 220, fontFamily: look.numeral, fontSize: L.fig, fontWeight: look.weight, letterSpacing: "-0.05em", lineHeight: 1, color: c.accent, whiteSpace: "nowrap" }}>
            <span style={{ display: "inline-block", overflow: "hidden", paddingBottom: "0.06em" }}>
              <span style={{ display: "inline-block", transform: `translate3d(0, ${((1 - tween(t, [price, price + 0.6], [0, 1], "out") * row(2)) * 108).toFixed(1)}%, 0)` }}>₹99</span>
            </span>
          </div>
          <div style={{ position: "absolute", left: tall ? 470 : 540, top: tall ? 300 : 320, display: "flex", flexDirection: "column", gap: 6, ...slide(appear(t, midnight, 0.55) * row(2), "up", 24) }}>
            <span style={{ fontFamily: look.text, fontSize: tall ? 40 : 36, color: c.cardMuted }}>Then</span>
            <span style={{ fontFamily: look.numeral, fontSize: tall ? 84 : 80, fontWeight: look.weight, letterSpacing: "-0.04em", color: c.cardText, lineHeight: 1 }}>₹999</span>
          </div>
          <div style={{ position: "absolute", left: 40, top: tall ? 470 : 520, display: "flex", gap: 14, alignItems: "center", ...rowStyle(3) }}>
            <div style={{ fontFamily: look.text, fontSize: tall ? 36 : 32, color: c.cardMuted }}>Free ebook · Recordings included</div>
          </div>
        </Card>
      </div>

      {/* the button, which is the dot */}
      <div style={{ ...shape, transform: `scale(${(appear(t, 0, 0.25) * (1 - 0.03 * pressed)).toFixed(4)})`, display: "grid", placeItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, opacity: words, fontFamily: look.text, fontSize: tall ? 42 : 40, fontWeight: 600, color: c.bg, whiteSpace: "nowrap" }}>
          <span style={{ display: "inline-flex", width: (tall ? 46 : 44) * done, overflow: "hidden" }}>
            <PiCheck size={tall ? 44 : 42} />
          </span>
          Register ₹99
        </div>
      </div>

      {/* the clock */}
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <g transform={`translate(${K.x} ${K.y}) scale(${face})`} opacity={face > 0 ? 1 : 0}>
          <circle r={K.r} fill={SKY} />
          <circle r={K.r * 0.86} fill={c.card} />
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x={-5} y={-K.r * 0.8} width={10} height={i % 3 === 0 ? K.r * 0.16 : K.r * 0.08} rx={5} fill={c.text} transform={`rotate(${i * 30})`} />
          ))}
          <rect x={-9} y={-K.r * 0.48} width={18} height={K.r * 0.52} rx={9} fill={c.text} transform={`rotate(${hour * 6})`} />
          <rect x={-6} y={-K.r * 0.7} width={12} height={K.r * 0.74} rx={6} fill={c.accent} transform={`rotate(${minute * 6})`} />
          <circle r={16} fill={c.text} />
        </g>
      </svg>

      <div style={{ position: "absolute", left: L.labels.left, top: L.labels.top, display: "flex", gap: 40, whiteSpace: "nowrap" }}>
        {[
          ["Before midnight", clockIn + 0.4],
          ["Limited seats", seats],
        ].map(([w, at]) => (
          <Label key={w as string} c={c} size={tall ? 28 : 24} colour={c.text} style={{ opacity: between(t, at as number, leave + 0.1, 0.5), transform: `translate3d(0, ${((1 - appear(t, at as number, 0.5)) * 14).toFixed(1)}px, 0)` }}>
            {w as string}
          </Label>
        ))}
      </div>

      <Cursor t={t} size={52} stops={[{ at: press - 0.8, x: Bt.left + Bt.width * 0.7 + 200, y: Bt.top + 220 }, { at: press, x: Bt.left + Bt.width * 0.62, y: Bt.top + Bt.height * 0.55, click: true }, { at: press + 0.9, x: Bt.left + Bt.width * 0.62 + 260, y: Bt.top + Bt.height + 200 }]} />
    </>
  )
}
