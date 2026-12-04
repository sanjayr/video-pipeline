import React from "react"

import { between, Camera, countTo, onBeat, Rise, Rule, settle, tween, when, type SceneProps } from "../../src/kit"
import { lerp, R0 } from "./shared"

/**
 * s02, "Meet the webinar" (advert).
 *
 * The motif is the coral block, the memory dot at the centre where s01 closed it. On "Join" it swells into a flood
 * that fills the frame and carries the webinar's name in the ground colour, then "2.5 hours" huge in its lower part.
 * On "a live online webinar" the flood contracts downward into a broad coral band (its top wipes the name away),
 * uncovering "Live online webinar" in navy above it while the band keeps "2.5 hours". On "Learn" the band rises and
 * narrows into the tall coral slab; "Memorize anything" rises beside it and "10x" counts up inside it on the
 * word, "speed" under it, then the three facts (beside the slab on the wide stage, stacked inside it on the tall). In the last second everything sinks and the slab closes into the dot
 * at the centre, alone, where s03 picks it up.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look
  const ink = c.bg

  /* the moments of the scene */
  const swell = 0.1
  const boost = when(voice, "boost your", 0.3)
  const child = when(voice, "child's memory", 0.8)
  const memory = when(voice, "memory", 1.3)
  const twoFive = when(voice, "2.5 hours", 2.3)
  const hours = when(voice, "hours", 2.6)
  const live = when(voice, "a live online", 3.5)
  const contract = live - 0.15
  const webinar = when(voice, "webinar", 4.4)
  const learn = when(voice, "learn how", 5.7)
  const memorize = when(voice, "memorize anything", 6.3)
  const anything = when(voice, "anything", 6.6)
  const ten = when(voice, "10x", 7.4)
  const speed = when(voice, "speed", 7.9)
  const simple = when(voice, "simple english", 8.8)
  const facts = on(8.37)
  const close = seconds - 0.85
  const shut = seconds - 0.3

  /* one layout for each stage */
  const L = tall
    ? {
        name: { left: 70, top: 250, size: 140, lines: ["Boost Your", "Child's", "Memory"] },
        band: 700,
        side: 36,
        two: { left: 62, top: 684, size: 420 },
        hrs: { left: 70, top: 1070, size: 200 },
        live: { left: 70, top: 420, size: 110, lines: ["Live online", "webinar"] },
        slab: { top: 420, left: 70, right: 70 },
        speedTo: { left: 70, top: 250, size: 100, lines: ["Memorize anything"] },
        ten: { left: 104, top: 390, size: 500 },
        sp: { left: 124, top: 882, size: 100 },
        facts: { left: 128, top: 1070, size: 56, row: false },
        rule: { left: 128, top: 1036, width: 820 },
        origin: "50% 50%",
      }
    : {
        name: { left: 104, top: 120, size: 164, lines: ["Boost Your Child's", "Memory"] },
        band: 480,
        side: 60,
        two: { left: 96, top: 471, size: 460 },
        hrs: { left: 870, top: 676, size: 230 },
        live: { left: 110, top: 250, size: 120, lines: ["Live online webinar"] },
        slab: { top: 96, left: 110, right: W - 1110 },
        speedTo: { left: 1190, top: 150, size: 120, lines: ["Memorize", "anything"] },
        ten: { left: 150, top: 266, size: 520 },
        sp: { left: 166, top: 785, size: 120 },
        facts: { left: 1190, top: 520, size: 56, row: true },
        rule: { left: 1190, top: 470, width: 620 },
        origin: "50% 50%",
      }

  /* the block, as an inset of the frame: dot -> flood -> band -> slab -> dot */
  type Box = { top: number; right: number; bottom: number; left: number; r: number }
  const DOT: Box = { top: H / 2 - R0, right: W / 2 - R0, bottom: H / 2 - R0, left: W / 2 - R0, r: R0 }
  const FULL: Box = { top: 0, right: 0, bottom: 0, left: 0, r: 0 }
  const BAND: Box = { top: L.band, right: L.side, bottom: -100, left: L.side, r: 56 }
  const SLAB: Box = { top: L.slab.top, right: L.slab.right, bottom: -100, left: L.slab.left, r: 56 }
  const mix = (a: Box, b: Box, p: number): Box => ({ top: lerp(a.top, b.top, p), right: lerp(a.right, b.right, p), bottom: lerp(a.bottom, b.bottom, p), left: lerp(a.left, b.left, p), r: lerp(a.r, b.r, p) })
  const box =
    t < contract ? mix(DOT, FULL, settle(t, swell, 9)) : t < learn ? mix(FULL, BAND, settle(t, contract, 10)) : t < close ? mix(BAND, SLAB, settle(t, learn, 10)) : mix(SLAB, DOT, tween(t, [close, shut], [0, 1], "inOut"))
  const clip = `inset(${box.top.toFixed(1)}px ${box.right.toFixed(1)}px ${box.bottom.toFixed(1)}px ${box.left.toFixed(1)}px round ${box.r.toFixed(1)}px)`

  const set = (size: number, colour: string, tight = "-0.045em"): React.CSSProperties => ({ fontFamily: look.display, fontSize: size, fontWeight: look.weight, letterSpacing: tight, lineHeight: 1.06, whiteSpace: "nowrap", color: colour })
  const nameAt = [boost, child, memory]
  const exit = close + 0.2
  const tenP = tween(t, [ten - 0.1, ten + 0.45], [0, 1], "out")
  const factWords = ["Live online", "2.5 hours", "Simple English"]

  return (
    <>
      {/* on the page: navy type the block uncovers */}
      <Camera t={t} seconds={seconds} W={W} H={H} from={contract} to={close} amount={0.035} origin={L.origin}>
        {L.live.lines.map((line, n) => (
          <div key={line} style={{ position: "absolute", left: L.live.left, top: L.live.top + n * L.live.size * 1.08, ...set(L.live.size, c.text) }}>
            <Rise p={between(t, (n ? webinar - 0.3 : live) + 0.05, learn + 0.35, 0.6, 0.3)}>{line}</Rise>
          </div>
        ))}
        {L.speedTo.lines.map((line, n) => (
          <div key={line} style={{ position: "absolute", left: L.speedTo.left, top: L.speedTo.top + n * L.speedTo.size * 1.1, ...set(L.speedTo.size, c.text, look.tracking) }}>
            <Rise p={between(t, [memorize, anything][n] + 0.05, exit, 0.6, 0.3)}>{line}</Rise>
          </div>
        ))}
        {L.facts.row ? (
          <>
            <Rule c={c} left={L.rule.left} top={L.rule.top} width={L.rule.width} p={tween(t, [facts, facts + 0.6], [0, 1], "out") * (1 - tween(t, [close, exit], [0, 1], "in"))} />
            {factWords.map((w, n) => (
              <div key={w} style={{ position: "absolute", left: L.facts.left, top: L.facts.top + n * L.facts.size * 1.4, ...set(L.facts.size, c.text, look.tracking) }}>
                <Rise p={between(t, n < 2 ? facts + 0.15 * n : simple, exit, 0.55, 0.3)}>{w}</Rise>
              </div>
            ))}
          </>
        ) : null}
      </Camera>

      {/* the block, and the ground-coloured type it carries */}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, background: c.accent, clipPath: clip }}>
        <Camera t={t} seconds={seconds} W={W} H={H} from={swell} to={close} amount={0.035} origin={L.origin}>
          {L.name.lines.map((line, n) => (
            <div key={line} style={{ position: "absolute", left: L.name.left, top: L.name.top + n * L.name.size * 1.04, ...set(L.name.size, ink) }}>
              <Rise p={between(t, nameAt[Math.min(n + (tall ? 0 : n), 2)] - 0.05, contract + 0.45, 0.6, 0.3)}>{line}</Rise>
            </div>
          ))}
          <div style={{ position: "absolute", left: L.two.left, top: L.two.top, ...set(L.two.size, ink, "-0.05em") }}>
            <Rise p={between(t, twoFive - 0.1, learn + 0.35, 0.6, 0.3)}>2.5</Rise>
          </div>
          <div style={{ position: "absolute", left: L.hrs.left, top: L.hrs.top, ...set(L.hrs.size, ink) }}>
            <Rise p={between(t, hours - 0.05, learn + 0.4, 0.6, 0.3)}>hours</Rise>
          </div>

          <div style={{ position: "absolute", left: L.ten.left, top: L.ten.top, ...set(L.ten.size, ink, "-0.06em"), fontFamily: look.numeral, fontVariantNumeric: "tabular-nums" }}>
            <Rise p={between(t, ten - 0.1, exit, 0.5, 0.3)}>
              {countTo(10, tenP)}
              <span style={{ letterSpacing: "-0.02em" }}>x</span>
            </Rise>
          </div>
          <div style={{ position: "absolute", left: L.sp.left, top: L.sp.top, ...set(L.sp.size, ink, look.tracking) }}>
            <Rise p={between(t, speed - 0.05, exit, 0.55, 0.3)}>speed</Rise>
          </div>
          {!L.facts.row ? (
            <>
              <Rule c={c} left={L.rule.left} top={L.rule.top} width={L.rule.width} colour={ink} p={tween(t, [facts, facts + 0.6], [0, 1], "out") * (1 - tween(t, [close, exit], [0, 1], "in"))} />
              <div style={{ position: "absolute", left: L.facts.left, top: L.facts.top, display: "flex", flexDirection: "column", gap: 4 }}>
                {factWords.map((w, n) => (
                  <div key={w} style={{ fontFamily: look.text, fontSize: L.facts.size, fontWeight: 500, color: ink, whiteSpace: "nowrap", lineHeight: 1.0 }}>
                    <Rise p={between(t, n < 2 ? facts + 0.15 * n : simple, exit, 0.55, 0.3)}>{w}</Rise>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </Camera>
      </div>
    </>
  )
}
