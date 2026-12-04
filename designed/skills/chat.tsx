import React from "react"

import { between, Bubble, Camera, Label, Rise, tween, Writing, type SceneProps } from "../src/kit"

/**
 * TECHNIQUE SCENE "chat" (8 seconds): a question and its answer.
 *
 * The motif is the reply. A customer's message arrives from the left, three dots breathe on the right for a
 * second, the answer lands in the accent, and a short thanks closes it; the headline counts how long it took.
 *
 * What to take from it: the messages are the picture, set large, with no phone, no names and no app chrome;
 * `Writing` holds the beat before the reply; ours is the only message in the accent.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const leave = tween(t, [seconds - 0.6, seconds - 0.2], [1, 0], "in")
  const head = tall ? { left: 80, top: 220, size: 92 } : { left: 120, top: 90, size: 88 }
  const column = tall ? { left: 60, top: 660, width: 960, size: 62, gap: 44 } : { left: 260, top: 330, width: 1400, size: 76, gap: 44 }
  const asked = tween(t, [0.8, 1.3], [0, 1], "out")
  const waiting = t > 2.0 && t < 3.1
  const answered = tween(t, [3.1, 3.6], [0, 1], "out")
  const thanked = tween(t, [5.0, 5.5], [0, 1], "out")
  return (
    <Camera t={t} seconds={seconds} W={W} H={H} move="push" amount={0.04}>
      <div style={{ position: "absolute", left: head.left, top: head.top, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: head.size, lineHeight: 1.08, color: c.text }}>
        <Rise p={between(t, 0.3, seconds - 0.5)}>
          Answered in <span style={{ color: c.accent }}>seconds</span>.
        </Rise>
      </div>
      <div style={{ position: "absolute", left: column.left, top: column.top, width: column.width, display: "flex", flexDirection: "column", gap: column.gap, opacity: leave }}>
        <Bubble c={c} p={asked} side="left" size={column.size}>Is my order ready?</Bubble>
        {waiting ? (
          <Bubble c={c} p={tween(t, [2.0, 2.3], [0, 1], "out")} side="right" size={column.size}>
            <Writing c={c} t={t} size={column.size} colour={c.bg} />
          </Bubble>
        ) : (
          <Bubble c={c} p={answered} side="right" size={column.size}>Yes. It leaves at 4 pm today.</Bubble>
        )}
        <Bubble c={c} p={thanked} side="left" size={column.size}>Thank you!</Bubble>
      </div>
      <div style={{ position: "absolute", left: head.left, top: head.top + head.size * 1.4, opacity: between(t, 1.0, seconds - 0.5) }}>
        <Label c={c} size={tall ? 26 : 24}>Sample conversation</Label>
      </div>
    </Camera>
  )
}
