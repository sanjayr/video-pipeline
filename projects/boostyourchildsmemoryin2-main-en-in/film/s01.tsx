import React from "react"

import { appear, between, Camera, mix, morph, onBeat, Rise, settle, tween, when, type SceneProps } from "../../src/kit"
import { lerp, R0 } from "./shared"

/**
 * s01, "The forgetting worry" (advert).
 *
 * The motif is the memory dot, coral, alone at the centre on the first frame. "Study hard," rises, then "still /
 * forget?" set huge; the dot drops under "forget" and stretches into a thick coral bar that marks it. As the worry is
 * named, the letters of "forget" go pale one by one and the bar swells down into a coral slab carrying "Many parents
 * know this worry." On "What if" the slab floods the whole frame: "Remembering can be", then "quicker," passing. On
 * "easier" the flood shrinks into a large coral block carrying "easier", the answer that stays; on "more fun" it
 * floods back. The flood closes into the dot at the centre, alone, where s02 catches it.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look
  const ink = c.bg

  /* the moments of the scene */
  const study = when(voice, "study hard", 0.5)
  const still = when(voice, "still forget", 1.4)
  const forget = when(voice, "forget", 1.7)
  const mark = forget + 0.15
  const worry = when(voice, "many parents", 2.5)
  const swell = on(3.0)
  const whatIf = when(voice, "what if", 4.4)
  const quicker = when(voice, "quicker", 5.7)
  const easier = when(voice, "easier", 6.6)
  const fun = when(voice, "more fun", 7.4)
  const funOut = on(8.9)
  const close = seconds - 0.85
  const shut = seconds - 0.3

  /* one layout for each stage */
  const L = tall
    ? {
        study: { left: 70, top: 400, size: 96 },
        still: { left: 60, top: 540, size: 300 },
        forget: { left: 60, top: 850, size: 300 },
        bar: { left: 74, top: 1180, width: 740, height: 60 },
        slab: { left: 0, top: 1180, width: 1080, height: 740 },
        worry: { left: 70, top: 1204, size: 54 },
        rem: { left: 66, top: 470, size: 150, lines: ["Remembering", "can be"] },
        word: { left: 54, top: 840, size: 345 },
        quick: 270,
        more: { left: 70, top: 1180, size: 80 },
        block: { top: 815, side: 36, radius: 56 },
        origin: "40% 55%",
      }
    : {
        study: { left: 110, top: 120, size: 92 },
        still: { left: 96, top: 220, size: 300 },
        forget: { left: 96, top: 220, size: 300 },
        bar: { left: 662, top: 590, width: 772, height: 56 },
        slab: { left: 0, top: 680, width: 1920, height: 400 },
        worry: { left: 110, top: 730, size: 72 },
        rem: { left: 104, top: 215, size: 150, lines: ["Remembering can be"] },
        word: { left: 92, top: 420, size: 440 },
        quick: 440,
        more: { left: 1390, top: 760, size: 100 },
        block: { top: 405, side: 60, radius: 56 },
        origin: "30% 45%",
      }

  /* shot 1: the worry, and the dot that marks it */
  const born = appear(t, 0, 0.3)
  const dot = { left: W / 2 - R0, top: H / 2 - R0, width: 2 * R0, height: 2 * R0, radius: R0, colour: c.accent }
  const bar = { ...L.bar, radius: L.bar.height / 2, colour: c.accent }
  const slab = { ...L.slab, radius: 0, colour: c.accent }
  const toBar = settle(t, mark, 12)
  const toSlab = settle(t, swell, 10)
  const block = t < swell ? morph(toBar, dot, bar) : morph(toSlab, bar, slab)
  const out1 = (at: number) => between(t, at, whatIf + 0.5, 0.6, 0.3)
  /* each letter of "forget" goes pale in turn as the worry is named */
  const pale = (n: number) => tween(t, [worry + n * 0.16, worry + n * 0.16 + 0.45], [0, 1], "inOut")
  const forgetWord = (
    <>
      {"forget".split("").map((ch, n) => (
        <span key={n} style={{ color: mix(c.text, c.bg, 0.8 * pale(n)) }}>
          {ch}
        </span>
      ))}
      <span>?</span>
    </>
  )

  /* shot 2: the slab floods the frame; on "easier" it shrinks to a block, on "more fun" it floods back; at the end it closes into the dot */
  const sx = L.slab.left + L.slab.width / 2
  const sy = L.slab.top + 40
  const whole = Math.hypot(Math.max(sx, W - sx), Math.max(sy, H - sy)) + 10
  const flooding = tween(t, [whatIf, whatIf + 0.65], [0, 1], "inOut")
  const closing = tween(t, [close, shut], [0, 1], "inOut")
  const fr = t >= close ? lerp(whole, R0, closing) : whole * flooding
  const fc = t >= close ? { x: lerp(sx, W / 2, closing), y: lerp(sy, H / 2, closing) } : { x: sx, y: sy }
  const shrink = settle(t, easier - 0.1, 12) * (1 - tween(t, [on(fun), on(fun) + 0.6], [0, 1], "inOut"))
  const B = L.block
  const clip =
    t >= close || t < whatIf + 0.65
      ? `circle(${fr.toFixed(1)}px at ${fc.x.toFixed(1)}px ${fc.y.toFixed(1)}px)`
      : `inset(${(B.top * shrink).toFixed(1)}px ${(B.side * shrink).toFixed(1)}px -100px ${(B.side * shrink).toFixed(1)}px round ${(B.radius * shrink).toFixed(1)}px)`
  const blockShown = shrink > 0.001

  const remLines = (colour: string) =>
    L.rem.lines.map((line, n) => (
      <div key={line} style={{ position: "absolute", left: L.rem.left, top: L.rem.top + n * L.rem.size * 1.08, fontFamily: look.display, fontSize: L.rem.size, fontWeight: look.weight, letterSpacing: "-0.04em", lineHeight: 1.08, whiteSpace: "nowrap", color: colour }}>
        <Rise p={appear(t, whatIf + 0.45 + n * 0.15, 0.6)}>{line}</Rise>
      </div>
    ))
  const big = (size: number): React.CSSProperties => ({ position: "absolute", left: L.word.left, top: L.word.top + (L.word.size - size) * 0.8, fontFamily: look.display, fontSize: size, fontWeight: look.weight, letterSpacing: "-0.05em", lineHeight: 1.06, whiteSpace: "nowrap", color: ink })

  return (
    <>
      {t < whatIf + 0.8 ? (
        <Camera t={t} seconds={seconds} W={W} H={H} from={0} to={whatIf + 0.6} amount={0.04} origin={L.origin}>
          <div style={{ position: "absolute", left: L.study.left, top: L.study.top, fontFamily: look.display, fontSize: L.study.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.08, whiteSpace: "nowrap", color: c.text }}>
            <Rise p={out1(study - 0.15)}>Study hard,</Rise>
          </div>
          {tall ? (
            <>
              <div style={{ position: "absolute", left: L.still.left, top: L.still.top, fontFamily: look.display, fontSize: L.still.size, fontWeight: look.weight, letterSpacing: "-0.045em", lineHeight: 1.06, whiteSpace: "nowrap", color: c.text }}>
                <Rise p={out1(still - 0.15)}>still</Rise>
              </div>
              <div style={{ position: "absolute", left: L.forget.left, top: L.forget.top, fontFamily: look.display, fontSize: L.forget.size, fontWeight: look.weight, letterSpacing: "-0.045em", lineHeight: 1.06, whiteSpace: "nowrap", color: c.text }}>
                <Rise p={out1(forget - 0.15)}>{forgetWord}</Rise>
              </div>
            </>
          ) : (
            <div style={{ position: "absolute", left: L.still.left, top: L.still.top, fontFamily: look.display, fontSize: L.still.size, fontWeight: look.weight, letterSpacing: "-0.045em", lineHeight: 1.06, whiteSpace: "nowrap", color: c.text, display: "flex", gap: "0.24em" }}>
              <Rise p={out1(still - 0.15)}>still</Rise>
              <Rise p={out1(forget - 0.15)}>{forgetWord}</Rise>
            </div>
          )}

          <div style={{ ...block, transform: `scale(${born.toFixed(4)})`, transformOrigin: "50% 50%" }} />

          <div style={{ position: "absolute", left: L.worry.left, top: L.worry.top, fontFamily: look.display, fontSize: L.worry.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.1, whiteSpace: "nowrap", color: ink }}>
            <Rise p={between(t, swell + 0.25, whatIf + 0.6)}>Many parents know this worry.</Rise>
          </div>
        </Camera>
      ) : null}

      {/* under the block: the same lines in navy on the page, seen while the flood is a block */}
      {blockShown && t < close ? (
        <Camera t={t} seconds={seconds} W={W} H={H} from={whatIf} to={close} amount={0.035} origin={L.origin}>
          {remLines(c.text)}
        </Camera>
      ) : null}

      {fr > 0 && t >= whatIf ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, background: c.accent, clipPath: clip }}>
          <Camera t={t} seconds={seconds} W={W} H={H} from={whatIf} to={close} amount={0.035} origin={L.origin}>
            {remLines(ink)}
            <div style={big(L.quick)}>
              <Rise p={between(t, quicker - 0.1, easier - 0.15, 0.5, 0.25)}>quicker,</Rise>
            </div>
            <div style={big(L.word.size)}>
              <Rise p={appear(t, easier - 0.1, 0.55)}>easier</Rise>
            </div>
            <div style={{ position: "absolute", left: L.more.left, top: L.more.top, fontFamily: look.display, fontSize: L.more.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.1, whiteSpace: "nowrap", color: ink }}>
              <Rise p={between(t, fun - 0.25, funOut, 0.5, 0.3)}>more fun.</Rise>
            </div>
          </Camera>
        </div>
      ) : null}
    </>
  )
}
