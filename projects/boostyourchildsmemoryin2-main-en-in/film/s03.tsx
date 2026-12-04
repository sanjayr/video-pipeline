import React from "react"

import { between, Camera, onBeat, Rise, settle, tween, when, type SceneProps } from "../../src/kit"
import { lerp, R0 } from "./shared"

/**
 * s03, "Study and play" (advert).
 *
 * The motif is the coral block, the dot at the centre where s02 closed it. Under "Learn how to use / Memory
 * techniques" in navy it drops and widens into a coral slab carrying "in studies", large. On "make learning" the slab
 * floods the frame: "Make learning" and "fun." huge in the ground colour. On "Balance" the flood contracts into one
 * tall block holding "Study"; on "and play" a square cut of bare page runs into it from the right, splitting it into
 * two stacked halves joined only at the left edge, the lower one rising "Play", and "Balance" rises in the cut on the
 * bare page. On "without giving up", "Extracurriculars stay" rises under it; then each half takes its small line. In the last
 * second the words sink, the cut closes and the block shrinks back into the dot at the centre, alone, for s04.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look
  const ink = c.bg

  /* the moments of the scene */
  const learnHow = 0.15
  const memory = when(voice, "memory techniques", 0.8)
  const techniques = when(voice, "techniques", 1.0)
  const drop = on(1.13)
  const studies = when(voice, "studies", 1.9)
  const make = when(voice, "make learning", 2.6)
  const learning = when(voice, "learning", 2.8)
  const fun = when(voice, "fun", 3.1)
  const balance = when(voice, "balance study", 4.1)
  const contract = balance - 0.2
  const study = when(voice, "study and", 4.5)
  const split = when(voice, "and play", 4.8)
  const play = when(voice, "play", 5.1)
  const without = when(voice, "without giving", 5.6)
  const opened = split + 0.35
  const subA = on(7.13)
  const subB = on(7.73)
  const close = seconds - 0.85
  const shut = seconds - 0.3
  const exit = close + 0.2

  /* one layout for each stage */
  const L = tall
    ? {
        learn: { left: 70, top: 300, size: 64 },
        mem: { left: 62, top: 410, size: 184, lines: ["Memory", "techniques"], at: [memory, techniques] },
        slab1: { top: 830, side: 36 },
        inStudies: { left: 64, top: 950, size: 210 },
        make: { left: 70, top: 330, size: 130 },
        fun: { left: 46, top: 500, size: 500 },
        split: { top: 230, side: 36, right: 36 },
        study: { left: 58, top: 276, size: 330 },
        subA: { left: 72, top: 620, size: 46 },
        cut: { top: 690, h: 200, join: 56 },
        balance: { left: 126, top: 710, size: 96 },
        extra: { left: 130, top: 812, size: 50 },
        play: { left: 58, top: 862, size: 330 },
        subB: { left: 72, top: 1204, size: 46 },
        origin: "35% 45%",
      }
    : {
        learn: { left: 110, top: 104, size: 64 },
        mem: { left: 100, top: 196, size: 196, lines: ["Memory techniques"], at: [memory] },
        slab1: { top: 420, side: 60 },
        inStudies: { left: 96, top: 568, size: 360 },
        make: { left: 110, top: 120, size: 130 },
        fun: { left: 90, top: 290, size: 540 },
        split: { top: 34, side: 60, right: 680 },
        study: { left: 96, top: 70, size: 300 },
        subA: { left: 110, top: 382, size: 40 },
        cut: { top: 440, h: 160, join: 60 },
        balance: { left: 158, top: 444, size: 96 },
        extra: { left: 162, top: 538, size: 44 },
        play: { left: 96, top: 574, size: 300 },
        subB: { left: 110, top: 884, size: 40 },
        origin: "30% 50%",
      }

  /* the block, as an inset of the frame: dot -> slab -> flood -> split block -> dot */
  type Box = { top: number; right: number; bottom: number; left: number; r: number }
  const DOT: Box = { top: H / 2 - R0, right: W / 2 - R0, bottom: H / 2 - R0, left: W / 2 - R0, r: R0 }
  const SLAB: Box = { top: L.slab1.top, right: L.slab1.side, bottom: -100, left: L.slab1.side, r: 56 }
  const FULL: Box = { top: 0, right: 0, bottom: 0, left: 0, r: 0 }
  const SPLIT: Box = { top: L.split.top, right: L.split.right, bottom: -100, left: L.split.side, r: 56 }
  const mixBox = (a: Box, b: Box, p: number): Box => ({ top: lerp(a.top, b.top, p), right: lerp(a.right, b.right, p), bottom: lerp(a.bottom, b.bottom, p), left: lerp(a.left, b.left, p), r: lerp(a.r, b.r, p) })
  const born = tween(t, [0, 0.3], [0, 1], "out")
  const box =
    t < make - 0.1
      ? mixBox(DOT, SLAB, settle(t, drop, 10))
      : t < contract
        ? mixBox(SLAB, FULL, settle(t, make - 0.1, 9))
        : t < close
          ? mixBox(FULL, SPLIT, settle(t, contract, 10))
          : mixBox(SPLIT, DOT, tween(t, [close, shut], [0, 1], "inOut"))
  const grow = (1 - born) * R0
  const clip = `inset(${(box.top + grow).toFixed(1)}px ${(box.right + grow).toFixed(1)}px ${(box.bottom + grow).toFixed(1)}px ${(box.left + grow).toFixed(1)}px round ${box.r.toFixed(1)}px)`

  /* the cut: a square-ended strip of bare page run in from the right, stopping short of the left edge */
  const S = L.cut
  const cut = tween(t, [split, split + 0.65], [0, 1], "out") * (1 - tween(t, [close - 0.1, close + 0.25], [0, 1], "in"))
  const cutH = S.h
  const cutTop = S.top
  const cutLeft = lerp(W - L.split.right + 4, L.split.side + S.join, cut)
  const px = (v: number) => `${v.toFixed(1)}px`
  const notch = cut > 0.001 ? `polygon(0px 0px, ${px(W)} 0px, ${px(W)} ${px(cutTop)}, ${px(cutLeft)} ${px(cutTop)}, ${px(cutLeft)} ${px(cutTop + cutH)}, ${px(W)} ${px(cutTop + cutH)}, ${px(W)} ${px(H)}, 0px ${px(H)})` : undefined

  const set = (size: number, colour: string, tight = "-0.045em"): React.CSSProperties => ({ fontFamily: look.display, fontSize: size, fontWeight: look.weight, letterSpacing: tight, lineHeight: 1.06, whiteSpace: "nowrap", color: colour })
  const small = (size: number, colour: string): React.CSSProperties => ({ fontFamily: look.text, fontSize: size, fontWeight: 500, lineHeight: 1.1, whiteSpace: "nowrap", color: colour })
  const second = (children: React.ReactNode) => (
    <Camera t={t} seconds={seconds} W={W} H={H} from={contract} to={close} amount={0.035} origin={L.origin}>
      {children}
    </Camera>
  )

  return (
    <>
      {/* shot 1, on the page: what the webinar teaches */}
      {t < make + 0.8 ? (
        <Camera t={t} seconds={seconds} W={W} H={H} from={0} to={make + 0.6} amount={0.04} origin={L.origin}>
          <div style={{ position: "absolute", left: L.learn.left, top: L.learn.top, ...set(L.learn.size, c.text, look.tracking) }}>
            <Rise p={between(t, learnHow, make + 0.5)}>Learn how to use</Rise>
          </div>
          {L.mem.lines.map((line, n) => (
            <div key={line} style={{ position: "absolute", left: L.mem.left, top: L.mem.top + n * L.mem.size * 1.04, ...set(L.mem.size, c.text, "-0.05em") }}>
              <Rise p={between(t, L.mem.at[n] - 0.15, make + 0.5)}>{line}</Rise>
            </div>
          ))}
        </Camera>
      ) : null}

      {/* the block, and the type it carries */}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, clipPath: clip }}>
        {t < contract ? <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, background: c.accent }} /> : null}
        {t >= contract ? second(<div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, background: c.accent, clipPath: notch }} />) : null}

        {t < balance + 0.6 ? (
          <Camera t={t} seconds={seconds} W={W} H={H} from={drop} to={balance + 0.4} amount={0.04} origin={L.origin}>
            <div style={{ position: "absolute", left: L.inStudies.left, top: L.inStudies.top, ...set(L.inStudies.size, ink, "-0.05em") }}>
              <Rise p={between(t, studies - 0.15, make + 0.05, 0.55, 0.25)}>in studies</Rise>
            </div>
            <div style={{ position: "absolute", left: L.make.left, top: L.make.top, ...set(L.make.size, ink, look.tracking) }}>
              <Rise p={between(t, learning - 0.2, contract + 0.15, 0.6, 0.3)}>Make learning</Rise>
            </div>
            <div style={{ position: "absolute", left: L.fun.left, top: L.fun.top, ...set(L.fun.size, ink, "-0.055em") }}>
              <Rise p={between(t, fun - 0.1, contract + 0.25, 0.55, 0.3)}>fun.</Rise>
            </div>
          </Camera>
        ) : null}

        {t >= contract
          ? second(
              <>
                <div style={{ position: "absolute", left: L.study.left, top: L.study.top, ...set(L.study.size, ink, "-0.055em") }}>
                  <Rise p={between(t, study - 0.15, exit, 0.6, 0.3)}>Study</Rise>
                </div>
                <div style={{ position: "absolute", left: L.subA.left, top: L.subA.top, ...small(L.subA.size, ink) }}>
                  <Rise p={between(t, subA, exit, 0.55, 0.3)}>with memory techniques</Rise>
                </div>

                {/* in the cut, on the bare page */}
                <div style={{ position: "absolute", left: L.balance.left, top: L.balance.top, ...set(L.balance.size, c.text, look.tracking) }}>
                  <Rise p={between(t, opened, exit - 0.05, 0.6, 0.3)}>Balance</Rise>
                </div>
                <div style={{ position: "absolute", left: L.extra.left, top: L.extra.top, ...small(L.extra.size, c.text) }}>
                  <Rise p={between(t, without + 0.1, exit - 0.05, 0.55, 0.3)}>
                    Extracurriculars <span style={{ color: c.accent }}>stay</span>
                  </Rise>
                </div>

                <div style={{ position: "absolute", left: L.play.left, top: L.play.top, ...set(L.play.size, ink, "-0.055em") }}>
                  <Rise p={between(t, play - 0.1, exit, 0.6, 0.3)}>Play</Rise>
                </div>
                <div style={{ position: "absolute", left: L.subB.left, top: L.subB.top, ...small(L.subB.size, ink) }}>
                  <Rise p={between(t, subB, exit, 0.55, 0.3)}>and activities</Rise>
                </div>
              </>,
            )
          : null}
      </div>
    </>
  )
}
