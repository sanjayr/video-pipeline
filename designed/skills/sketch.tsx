import React from "react"

import { between, Rise, Sketch, sketch, tween, type SceneProps } from "../src/kit"

const STEPS = ["Ask", "Draft", "Approve"]

/**
 * TECHNIQUE SCENE "sketch" (8 seconds): a diagram drawn by hand.
 *
 * The motif is the pen line. Three boxes are drawn one after another, each named as its last side closes, with an
 * arrow drawn from each to the next; then a loop is drawn round the last box in the accent, the one the scene is
 * about. Every stroke draws itself along its length, in the order a hand would make it.
 *
 * What to take from it: `sketch.rect / arrow / oval` give strokes that are the same on every frame for the same
 * seed (never re-roll them over time: that flickers); `Sketch` draws them in turn; hand-drawn strokes are thick,
 * few and large, and the whole film is in this style or none of it is.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const box = tall ? { width: 780, height: 290 } : { width: 500, height: 380 }
  const place = (n: number) => (tall ? { left: (W - box.width) / 2, top: 560 + n * 440 } : { left: 110 + n * 600, top: 440 })
  const pen = tall ? 9 : 8
  const leave = tween(t, [seconds - 0.6, seconds - 0.15], [1, 0], "in")
  const head = tall ? { left: 70, top: 230, size: 92 } : { left: 110, top: 110, size: 92 }
  const last = place(2)
  return (
    <>
      <div style={{ position: "absolute", left: head.left, top: head.top, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: head.size, lineHeight: 1.1, color: c.text, whiteSpace: "nowrap" }}>
        <div><Rise p={between(t, 0.3, seconds - 0.5)}>Three steps.{tall ? "" : " One signature."}</Rise></div>
        {tall ? <Rise p={between(t, 0.5, seconds - 0.45)}>One signature.</Rise> : null}
      </div>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, opacity: leave }}>
        {STEPS.map((step, n) => {
          const at = 0.8 + n * 1.5
          const here = place(n)
          const next = place(n + 1)
          const from = tall ? { x: here.left + box.width / 2, y: here.top + box.height + 20 } : { x: here.left + box.width + 20, y: here.top + box.height / 2 }
          const to = tall ? { x: next.left + box.width / 2, y: next.top - 24 } : { x: next.left - 24, y: next.top + box.height / 2 }
          return (
            <g key={step}>
              <Sketch d={sketch.rect({ ...here, ...box }, n + 3)} p={tween(t, [at, at + 0.9], [0, 1], "inOut")} colour={c.text} width={pen} />
              {n < 2 ? <Sketch d={sketch.arrow(from, to, n + 11, 34)} p={tween(t, [at + 0.9, at + 1.4], [0, 1], "inOut")} colour={c.text} width={pen} /> : null}
            </g>
          )
        })}
        <Sketch d={sketch.oval(last.left + box.width / 2, last.top + box.height / 2, box.width * 1.22, box.height * 1.5, 29, 1.6)} p={tween(t, [5.4, 6.4], [0, 1], "inOut")} colour={c.accent} width={pen + 3} />
      </svg>
      {STEPS.map((step, n) => {
        const here = place(n)
        return (
          <div key={step} style={{ position: "absolute", left: here.left, top: here.top, width: box.width, height: box.height, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: c.look.display, fontWeight: c.look.weight, fontSize: tall ? 100 : 96, color: n === 2 && t > 5.6 ? c.accent : c.text, opacity: tween(t, [1.4 + n * 1.5, 1.9 + n * 1.5], [0, 1]) * leave }}>
            {step}
          </div>
        )
      })}
    </>
  )
}
