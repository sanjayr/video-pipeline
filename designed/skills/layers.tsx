import React from "react"

import { apart, between, Label, mix, orbit, Rise, seen, Solid, Space, tween, type SceneProps } from "../src/kit"

const PARTS = ["Glass", "Screen", "Frame", "Board", "Back"]
const MAIN = 3

/**
 * TECHNIQUE SCENE "layers" (8 seconds): a thing taken apart.
 *
 * The motif is the stack. A slim device sits whole, lifts apart into five layers while the eye circles a little,
 * a hairline draws out from each layer to its name, the one layer the scene is about is in the accent, and the
 * stack closes again before the scene leaves.
 *
 * What to take from it: `apart` opens the stack from its middle so it stays put; `seen` gives the place on the
 * stage where each layer's edge is, so the flat labels and their lines belong to the solid thing; one accent.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const open = Math.min(tween(t, [1.0, 2.8], [0, 1], "inOut"), tween(t, [seconds - 1.7, seconds - 0.7], [1, 0], "inOut"))
  const eye = orbit(tween(t, [0, seconds], [-30, -8], "inOut"), tall ? 17.5 : 9.2, tween(t, [0, seconds], [4.6, 3.4], "inOut"))
  const target: [number, number, number] = tall ? [0.75, 1.0, 0] : [1.8, 0.6, 0]
  const arrive = tween(t, [0.2, 1.0], [0, 1], "out")
  const leave = tween(t, [seconds - 0.6, seconds - 0.2], [1, 0], "in")
  const wide = 3.4
  const head = tall ? { left: 70, top: 200, size: 92 } : { left: 110, top: 80, size: 96 }
  const names = tall ? { left: 800, size: 30 } : { left: 1290, size: 40 }
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: arrive * leave }}>
        <Space W={W} H={H} eye={eye} target={target}>
          {PARTS.map((_, n) => {
            const layer = PARTS.length - 1 - n
            return <Solid key={n} shape="slab" size={[wide, 0.13, 2.1]} position={[0, apart(layer, PARTS.length, open, 0.74), 0]} colour={n === MAIN ? c.accent : mix(c.bg, c.text, 0.16 + 0.14 * n)} />
          })}
        </Space>
      </div>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        {PARTS.map((_, n) => {
          const layer = PARTS.length - 1 - n
          const from = seen([wide / 2, apart(layer, PARTS.length, open, 0.74), 0], eye, target, W, H)
          const p = Math.min(tween(t, [2.6 + n * 0.22, 3.2 + n * 0.22], [0, 1], "out"), tween(t, [seconds - 2.0, seconds - 1.6], [1, 0], "in"))
          const to = { x: names.left - 18, y: from.y }
          return p > 0 ? <line key={n} x1={from.x + 10} y1={from.y} x2={from.x + 10 + (to.x - from.x - 10) * p} y2={to.y} stroke={n === MAIN ? c.accent : c.hair} strokeWidth={n === MAIN ? 4 : 3} /> : null
        })}
      </svg>
      {PARTS.map((name, n) => {
        const layer = PARTS.length - 1 - n
        const at = seen([wide / 2, apart(layer, PARTS.length, open, 0.74), 0], eye, target, W, H)
        const p = Math.min(tween(t, [2.9 + n * 0.22, 3.4 + n * 0.22], [0, 1], "out"), tween(t, [seconds - 2.0, seconds - 1.6], [1, 0], "in"))
        return (
          <div key={name} style={{ position: "absolute", left: names.left, top: at.y - names.size * 0.75, opacity: p, transform: `translateX(${(1 - p) * 18}px)`, fontFamily: c.look.display, fontWeight: n === MAIN ? c.look.weight : 500, fontSize: n === MAIN ? names.size * 1.5 : names.size, color: n === MAIN ? c.accent : c.text, whiteSpace: "nowrap" }}>
            <span style={{ fontFamily: c.look.mono, fontSize: names.size * 0.7, color: c.muted, marginRight: 14 }}>0{n + 1}</span>
            {name}
          </div>
        )
      })}
      <div style={{ position: "absolute", left: head.left, top: head.top, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: head.size, lineHeight: 1.08, color: c.text }}>
        <div><Rise p={between(t, 0.3, seconds - 0.5)}>Five layers.</Rise></div>
        <Rise p={between(t, 0.6, seconds - 0.4)}>
          One does the <span style={{ color: c.accent }}>thinking</span>.
        </Rise>
      </div>
      <div style={{ position: "absolute", left: head.left, top: head.top + head.size * 2.5, opacity: between(t, 1.2, seconds - 0.5) }}>
        <Label c={c} size={tall ? 26 : 24}>Sample device</Label>
      </div>
    </>
  )
}
