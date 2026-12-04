import React from "react"

import { between, Camera, Code, Label, Rise, tween, type SceneProps } from "../src/kit"

const LINES = ["// sample code", 'import { connect } from "sample-sdk"', "", 'const shop = connect("YOUR_KEY")', "shop.orders.onNew(notify)"]

/**
 * TECHNIQUE SCENE "code" (8 seconds): a few lines of code as the proof.
 *
 * The motif is the caret. Five lines type themselves on a plain surface at reading speed; the last line, the one
 * that matters, takes a bar in the accent while the others fall back; and the thing the code causes arrives
 * beside it: a tick and "Connected".
 *
 * What to take from it: `Code` does the typing and the marking from one `p`; the surface has no window buttons
 * or editor chrome; the result is shown the moment the last line lands.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const typing = tween(t, [0.9, 4.4], [0, 1], "inOut")
  const marked = tween(t, [4.6, 5.2], [0, 1], "out")
  const done = tween(t, [4.9, 5.6], [0, 1], "out")
  const leave = tween(t, [seconds - 0.6, seconds - 0.2], [1, 0], "in")
  const head = tall ? { left: 80, top: 220, size: 92 } : { left: 120, top: 90, size: 88 }
  const card = tall ? { left: 60, top: 620, width: 960, height: 560, size: 34 } : { left: 120, top: 330, width: 1280, height: 560, size: 46 }
  const result = tall ? { left: 80, top: 1280 } : { left: 1470, top: 500 }
  return (
    <Camera t={t} seconds={seconds} W={W} H={H} move="push" amount={0.04}>
      <div style={{ position: "absolute", left: head.left, top: head.top, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: head.size, lineHeight: 1.08, color: c.text }}>
        <Rise p={between(t, 0.3, seconds - 0.5)}>
          Three lines to <span style={{ color: c.accent }}>connect</span>.
        </Rise>
      </div>
      <div style={{ position: "absolute", left: card.left, top: card.top, width: card.width, height: card.height, borderRadius: c.look.radius, background: c.card, border: `2px solid ${c.line}`, boxSizing: "border-box", padding: card.size * 1.1, opacity: tween(t, [0.5, 1.0], [0, 1]) * leave, transform: `translateY(${(1 - tween(t, [0.5, 1.1], [0, 1], "out")) * 30}px)` }}>
        <Code c={c} lines={LINES} p={typing} size={card.size} mark={[4]} marked={marked} colour={c.cardText} />
      </div>
      <div style={{ position: "absolute", left: result.left, top: result.top, opacity: done * leave, transform: `scale(${0.8 + 0.2 * done})`, transformOrigin: "0% 50%" }}>
        <svg width={tall ? 150 : 190} height={tall ? 150 : 190} viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="46" fill={c.accent} />
          <path d="M28 52 L44 67 L73 36" fill="none" stroke={c.bg} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="70" strokeDashoffset={70 * (1 - tween(t, [5.2, 5.9], [0, 1], "out"))} />
        </svg>
        <div style={{ marginTop: 22, fontFamily: c.look.display, fontWeight: c.look.weight, fontSize: tall ? 64 : 72, color: c.text }}>Connected</div>
      </div>
      <div style={{ position: "absolute", left: head.left, top: head.top + head.size * 1.4, opacity: between(t, 1.0, seconds - 0.5) }}>
        <Label c={c} size={tall ? 26 : 24}>Sample integration</Label>
      </div>
    </Camera>
  )
}
