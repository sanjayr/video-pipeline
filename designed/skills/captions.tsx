import React from "react"

import { alpha, appear, Camera, type SceneProps, tween, type Spoken } from "../src/kit"

const LINE = "Every word lights up on the moment it is spoken".split(" ")

const plain = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")

/**
 * The moment each word of the line is spoken, matched in order against the recording. A word the recording does
 * not hold (or no recording yet) falls back to an even pace, so the scene still draws without a voice.
 */
function spoken(voice: Spoken[] | undefined): number[] {
  const even = LINE.map((_, i) => 0.9 + i * 0.42)
  if (!voice?.length) return even
  const times: number[] = []
  let from = 0
  for (const word of LINE) {
    const at = voice.findIndex((heard, i) => i >= from && plain(heard.w) === plain(word))
    if (at < 0) return even
    times.push(voice[at].s)
    from = at + 1
  }
  return times
}

/**
 * TECHNIQUE SCENE "captions" (10 seconds): words that light up as they are spoken.
 *
 * The motif is the one lit word. Every word of the line waits in a quiet tone; as the narrator says each one it
 * takes the full colour and the accent, and pops once into place. The last word stays lit for a moment, then the
 * whole line leaves together.
 *
 * What to take from it: the timing is the recording's own (`spoken`), never an even split when a voice exists; only
 * the active word moves, so the eye always has one place to go.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const times = spoken(voice)
  const box = tall ? { left: 80, top: 720, width: 920 } : { left: 220, top: 360, width: 1480 }
  const size = tall ? 96 : 112
  const leave = tween(t, [seconds - 0.8, seconds - 0.3], [1, 0], "in")
  const active = times.reduce((last, at, i) => (t >= at ? i : last), -1)
  return (
    <Camera t={t} seconds={seconds} W={W} H={H} move="push" amount={0.04}>
      <div style={{ position: "absolute", left: box.left, top: tall ? box.top - 150 : box.top - 130, fontFamily: c.look.mono, fontSize: tall ? 26 : 24, fontWeight: 500, letterSpacing: "0.18em", textTransform: "uppercase", color: c.muted, opacity: appear(t, 0.2, 0.5) * leave }}>
        Read along
      </div>
      <div style={{ position: "absolute", left: box.left, top: box.top, width: box.width, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: size, lineHeight: 1.22, opacity: leave }}>
        {LINE.map((word, i) => {
          const lit = i <= active
          const pop = i === active ? 1 + 0.08 * (1 - appear(t, times[i], 0.22)) : 1
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                marginRight: size * 0.26,
                transform: `scale(${pop})`,
                transformOrigin: "0 60%",
                color: i === active ? c.accent : lit ? c.text : alpha(c.text, 0.28),
              }}
            >
              {word}
            </span>
          )
        })}
      </div>
    </Camera>
  )
}
