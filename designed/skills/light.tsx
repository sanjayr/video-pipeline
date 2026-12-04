import React from "react"

import { between, fitType, Grain, Label, Letters, Light, Rise, Rule, Sweep, tween, wander, type SceneProps } from "../src/kit"

/**
 * TECHNIQUE SCENE "light" (8 seconds): a lit, printed surface under type.
 *
 * The motif is the light itself. Soft pools of the accent drift under everything; two words arrive letter by
 * letter, fitted to the width; a band of light crosses once as the second word lands; a rule and a line of small
 * type follow; fine grain lies over the whole frame, alive like film.
 *
 * What to take from it: `Light` goes first and `Grain` last; one `Sweep` in the scene, timed to the landing of the
 * word that matters; the type keeps its full contrast, and floats a few pixels on `wander` so the frame breathes.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const edge = tall ? 80 : 130
  const width = W - edge * 2
  const face = c.look.display
  const first = Math.min(tall ? 250 : 300, fitType("Made slowly.", width, face, c.look.weight))
  const float = wander("type", t, 7, 0.22)
  const leave = tween(t, [seconds - 0.7, seconds - 0.2], [1, 0], "in")
  const top = tall ? 560 : 250
  return (
    <>
      <Light c={c} t={t} W={W} H={H} seed="film" strength={0.75} />
      <div style={{ position: "absolute", left: edge + float.x, top: top + float.y, opacity: leave, fontFamily: face, fontWeight: c.look.weight, letterSpacing: c.look.tracking, lineHeight: 1.02, color: c.text }}>
        <div><Letters t={t} at={0.4} gap={0.05} style={{ fontSize: first }}>Made slowly.</Letters></div>
        <div><Letters t={t} at={2.3} gap={0.05} style={{ fontSize: first, color: c.accent }}>By hand.</Letters></div>
      </div>
      <Rule c={c} left={edge} top={top + first * 2.25} width={width * 0.4} p={tween(t, [3.6, 4.5], [0, 1], "out") * leave} colour={c.text} />
      <div style={{ position: "absolute", left: edge, top: top + first * 2.25 + 44, fontFamily: c.look.text, fontWeight: 500, fontSize: tall ? 50 : 54, lineHeight: 1.25, color: c.text, width }}>
        <Rise p={between(t, 4.0, seconds - 0.5)}>Forty hours go into every piece.</Rise>
      </div>
      <div style={{ position: "absolute", left: edge, top: tall ? 240 : 110, opacity: between(t, 0.8, seconds - 0.5) }}>
        <Label c={c} size={tall ? 26 : 24}>Sample workshop</Label>
      </div>
      <Sweep c={c} p={tween(t, [2.3, 3.5], [0, 1], "inOut")} W={W} H={H} />
      <Grain t={t} W={W} H={H} amount={0.1} />
    </>
  )
}
