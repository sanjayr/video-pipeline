import React from "react"
import { PiArrowRight, PiCalendarBlank, PiCheck } from "react-icons/pi"

import { alpha, along, appear, drawn, fitType, mix, morph, Rise, settle, textWidth, tween, type, when, type SceneProps } from "../../src/kit"

/**
 * s06, "Start Free Today" (minimal look, 6.1 seconds): the close and the invitation.
 *
 * The motif is the card's box, taken up empty (as s05 drew it before the work) where s05 left the card at the centre.
 * On the whoosh the card glides up to its small place and the empty box grows out of it into one enormous block beside
 * the huge line "Stop / managing / tasks.", while the camera pushes slowly in on the line. On "completing" the tick's
 * stroke passes across "managing", the word behind it becomes "completing" in accent, the block fills and its tick
 * draws in step. On the chime the lines gather into one headline and the block widens into the "start free" button
 * (wide) or a flat ground the button rises out of (tall); only then does the small card's own box take the tick.
 * The address, the free offer, the Matsya name and its tagline settle and everything holds: the call to action stays.
 */
const TICK = "M27 52 L44 68 L74 35"

export default function Scene({ t, tall, W, c, voice }: SceneProps) {
  const look = c.look
  const ink = c.cardText ?? c.text
  const muted = c.cardMuted ?? c.muted
  const T = type(tall)
  const LB = T.label
  const weight = look.weight
  const SMALL = 36

  /* the moments of the scene */
  const whoosh = 0.1
  const stopAt = Math.min(0.5, when(voice, "Stop", 0.2))
  const managingAt = Math.min(0.8, Math.max(stopAt + 0.12, when(voice, "managing", 0.45)))
  const tasksAt = Math.min(1.15, Math.max(managingAt + 0.15, when(voice, "tasks", 0.85)))
  const startAt = Math.min(1.9, Math.max(tasksAt + 0.35, when(voice, "Start", 1.5)))
  const sweep = Math.min(2.3, Math.max(startAt + 0.15, when(voice, "completing", 1.85) - 0.05))
  const gather = 3.05
  const chime = 3.5
  const widen = chime - 0.3
  const getAt = Math.max(chime - 0.15, Math.min(3.9, when(voice, "Get started", 3.4)))
  const cardTickAt = widen + 0.6
  const freeAt = 4.05
  const nameAt = 4.35

  /* one layout for each stage */
  const L = tall
    ? {
        left: 70,
        measure: 940,
        tops: [430, 0, 0],
        most: 190,
        endMost: 150,
        endTop: 398,
        oneLine: false,
        origin: { x: 380, y: 760 },
        card: { from: { x: 70, y: 880, s: 1.18 }, to: { x: 70, y: 250, s: 0.78 }, w: 797, h: 130, box: { x: 24, y: 22, s: 72 }, title: { left: 124, top: 22 }, due: { left: 124, top: 78 }, status: 40 },
        block: { left: 70, top: 1010, width: 940, height: 1000, radius: 96, border: 56 },
        get: { left: 70, top: 890 },
        end: { left: 0, top: 1320, width: 1080, height: 700, radius: 0 },
        button: { left: 70, top: 960, width: 940, height: 200, radius: 44, pad: 56 },
        free: { left: 70, top: 1182 },
        name: { left: 70, top: 1230 },
        stroke: 20,
      }
    : {
        left: 110,
        measure: 1100,
        tops: [236, 0, 0],
        most: 220,
        endMost: 150,
        endTop: 236,
        oneLine: true,
        origin: { x: 640, y: 560 },
        card: { from: { x: 550, y: 462, s: 1.2 }, to: { x: 110, y: 92, s: 1 }, w: 683, h: 118, box: { x: 24, y: 18, s: 68 }, title: { left: 118, top: 14 }, due: { left: 118, top: 66 }, status: 36 },
        block: { left: 1240, top: 120, width: 570, height: 780, radius: 90, border: 48 },
        get: { left: 110, top: 432 },
        end: { left: 110, top: 490, width: 1700, height: 230, radius: 44 },
        button: { left: 110, top: 490, width: 1700, height: 230, radius: 44, pad: 0 },
        free: { left: 110, top: 760 },
        name: { left: 110, top: 816 },
        stroke: 18,
      }

  /* the headline: three lines in shot 1, gathered in shot 3 */
  const size = fitType("completing", L.measure, look.display, weight, L.most)
  const lead = size * 1.0
  const lineTops = [L.tops[0], L.tops[0] + lead, L.tops[0] + lead * 2]
  const full = "Start completing tasks."
  const endSize = L.oneLine ? fitType(full, 1700, look.display, weight, L.endMost) : Math.min(L.endMost, fitType("completing", L.measure, look.display, weight, L.endMost))
  const endLead = endSize * 1.0
  /* width as set, with the headline's tight tracking */
  const aw = (s: string) => textWidth(s, look.display, endSize, weight) - 0.045 * endSize * s.length
  const ends = L.oneLine
    ? [
        { left: L.left, top: L.endTop },
        { left: L.left + aw("Start completing") - aw("completing"), top: L.endTop },
        { left: L.left + aw(full) - aw("tasks."), top: L.endTop },
      ]
    : [0, 1, 2].map((n) => ({ left: L.left, top: L.endTop + n * endLead }))
  const g = tween(t, [gather, gather + 0.65], [0, 1], "inOut")
  const lineAt = (n: number) => ({ left: L.left + (ends[n].left - L.left) * g, top: lineTops[n] + (ends[n].top - lineTops[n]) * g, size: size + (endSize - size) * g })

  /* the camera: one slow push in on the line, released as the lines gather */
  const push = 1 + 0.07 * tween(t, [whoosh, gather], [0, 1], "inOut") * (1 - g)

  /* the tick's stroke passes across "managing", and the word behind it becomes "completing" */
  const wordW = Math.max(textWidth("managing", look.display, size, weight), textWidth("completing", look.display, size, weight))
  const x0 = L.left - 14
  const x1 = L.left + wordW + 30
  const yMid = lineTops[1] + size * 0.56
  const strokeD = `M${x0},${yMid} L${x0 + (x1 - x0) * 0.1},${yMid + size * 0.3} L${x1},${yMid - size * 0.42}`
  const pass = tween(t, [sweep, sweep + 0.6], [0, 1], "inOut")
  const retract = tween(t, [sweep + 0.75, sweep + 1.05], [0, 1], "in")
  const head = along(strokeD, pass)
  const reveal = pass >= 1 ? 99999 : pass <= 0 ? -99999 : head.x - L.left
  const swapped = pass >= 1

  /* the card: from where s05 left it to its small place above */
  const glide = tween(t, [whoosh, whoosh + 0.75], [0, 1], "inOut")
  const K = L.card
  const cx = K.from.x + (K.to.x - K.from.x) * glide
  const cy = K.from.y + (K.to.y - K.from.y) * glide
  const cs = K.from.s + (K.to.s - K.from.s) * glide

  /* the motif: the empty box grows into the enormous block, fills and ticks on "completing", then widens */
  const grow = settle(t, whoosh + 0.05, 11)
  const boxShape = { left: cx + (K.box.x - 4) * cs, top: cy + (K.box.y - 4) * cs, width: K.box.s * cs, height: K.box.s * cs, radius: 13 * cs, colour: c.accent }
  const B = L.block
  const knock = tween(t, [sweep + 0.55, sweep + 0.63], [0, 1], "out") * tween(t, [sweep + 0.63, sweep + 0.95], [1, 0], "inOut")
  const blockShape = { left: B.left, top: B.top, width: B.width, height: B.height, radius: B.radius, colour: c.accent }
  const wide = settle(t, widen, 12)
  const motif = wide > 0 ? morph(wide, blockShape, L.end) : morph(grow, boxShape, blockShape)
  const border = wide > 0 ? B.border * (1 - wide) : 9 * cs + (B.border - 9 * cs) * grow
  const fill = tween(t, [sweep - 0.1, sweep + 0.2], [0, 1], "inOut")
  const tickOn = 1 - tween(wide, [0, 0.28], [0, 1], "linear")
  const tickSize = Math.min(B.width, tall ? 910 : B.height)

  /* the small card's own box stays empty while the block is large, and takes the tick once the button is made */
  const cardFill = tween(t, [cardTickAt, cardTickAt + 0.25], [0, 1], "inOut")
  const cardTick = tween(t, [cardTickAt + 0.1, cardTickAt + 0.55], [0, 1], "out")

  /* the tall button rises out of the ground */
  const U = L.button
  const lift = tall ? settle(t, chime - 0.1, 13) : 1
  const labelSize = tall ? fitType("matsyaai.com", U.width - U.pad * 2 - 140, look.display, weight, 124) : 124

  const line = (n: number): React.CSSProperties => {
    const at = lineAt(n)
    return { position: "absolute", left: at.left - at.size * 0.04, top: at.top, width: 1800, fontFamily: look.display, fontSize: at.size, fontWeight: weight, letterSpacing: "-0.045em", lineHeight: 1, color: c.text, whiteSpace: "nowrap" }
  }
  const text = (s: number, colour: string, w = 400): React.CSSProperties => ({ fontFamily: look.text, fontSize: s, fontWeight: w, color: colour, whiteSpace: "nowrap" })

  const label = (
    <>
      <Rise p={tween(t, [chime - 0.05, chime + 0.5], [0, 1], "out")} style={{ flexShrink: 0 }}>
        matsyaai.com
      </Rise>
      <span style={{ display: "inline-flex", opacity: appear(t, chime + 0.25, 0.4), transform: `translate3d(${((1 - appear(t, chime + 0.25, 0.5)) * -30).toFixed(1)}px, 0, 0)` }}>
        <PiArrowRight size={labelSize * 0.72} />
      </span>
    </>
  )
  const labelStyle: React.CSSProperties = { display: "flex", alignItems: "center", fontFamily: look.display, fontSize: labelSize, fontWeight: weight, letterSpacing: "-0.04em", lineHeight: 1, color: c.card, whiteSpace: "nowrap" }

  return (
    <>
      {/* the small task card, done; its box empty until the button is made */}
      <div style={{ position: "absolute", left: cx, top: cy, width: K.w, height: K.h, transform: `scale(${cs.toFixed(4)})`, transformOrigin: "0 0", background: c.card, border: `4px solid ${c.accent}`, borderRadius: 22, boxSizing: "border-box", boxShadow: `0 30px 70px ${alpha(c.text, 0.1)}, 0 6px 14px ${alpha(c.text, 0.05)}` }}>
        <div style={{ position: "absolute", left: K.box.x - 4, top: K.box.y - 4, width: K.box.s, height: K.box.s, borderRadius: 13, border: `9px solid ${c.accent}`, boxSizing: "border-box", background: mix(c.card, c.accent, cardFill) }} />
        {cardTick > 0 ? (
          <svg width={K.box.s} height={K.box.s} viewBox="0 0 100 100" style={{ position: "absolute", left: K.box.x - 4, top: K.box.y - 4 }}>
            <path d={TICK} fill="none" stroke={c.card} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" {...drawn(TICK, cardTick)} />
          </svg>
        ) : null}
        <div style={{ position: "absolute", ...K.title, fontFamily: look.display, fontSize: SMALL, fontWeight: 600, letterSpacing: "-0.02em", color: ink, whiteSpace: "nowrap" }}>Follow up with lead</div>
        <div style={{ position: "absolute", ...K.due, display: "flex", alignItems: "center", gap: 10, ...text(LB, muted) }}>
          <PiCalendarBlank size={LB + 2} /> Due Fri
        </div>
        <div style={{ position: "absolute", right: 34, top: K.status, display: "flex", alignItems: "center", gap: 10, height: 40, ...text(LB, c.accent, 600) }}>
          <PiCheck size={LB} /> Done
        </div>
      </div>

      {/* the camera: the line and the motif, pushed in slowly */}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: tall ? 1920 : 1080, transform: `scale(${push.toFixed(5)})`, transformOrigin: `${L.origin.x}px ${L.origin.y}px` }}>
        {/* the motif: the empty box, the enormous ticked block, then the button or the ground */}
        <div style={{ ...motif, background: wide > 0 ? c.accent : mix(c.card, c.accent, fill), border: border > 0.5 ? `${border.toFixed(2)}px solid ${c.accent}` : undefined, boxSizing: "border-box", transform: `scale(${(1 + 0.04 * knock).toFixed(4)})`, overflow: "hidden" }}>
          {tickOn > 0 && pass > 0 ? (
            <svg width={tickSize} height={tickSize} viewBox="0 0 100 100" style={{ position: "absolute", left: (B.width - tickSize) / 2 - border, top: ((tall ? 910 : B.height) - tickSize) / 2 - border, opacity: tickOn }}>
              <path d={TICK} fill="none" stroke={c.card} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" {...drawn(TICK, pass)} />
            </svg>
          ) : null}
        </div>
        {!tall ? (
          <div style={{ position: "absolute", left: U.left, top: U.top, width: U.width, height: U.height, justifyContent: "center", gap: labelSize * 0.3, ...labelStyle }}>{label}</div>
        ) : null}

        {/* the headline */}
        <div style={line(0)}>
          <span style={{ position: "relative", display: "inline-block" }}>
            <Rise p={Math.min(tween(t, [stopAt, stopAt + 0.45], [0, 1], "out"), tween(t, [startAt, startAt + 0.25], [1, 0], "in"))}>Stop</Rise>
            <span style={{ position: "absolute", left: 0, top: 0 }}>
              <Rise p={tween(t, [startAt + 0.12, startAt + 0.6], [0, 1], "out")}>Start</Rise>
            </span>
          </span>
        </div>
        <div style={{ ...line(1), clipPath: swapped ? undefined : `inset(-30% 0 -30% ${Math.max(0, reveal).toFixed(1)}px)` }}>
          {!swapped ? <Rise p={tween(t, [managingAt, managingAt + 0.45], [0, 1], "out")}>managing</Rise> : null}
        </div>
        {pass > 0 ? (
          <div style={{ ...line(1), color: c.accent, clipPath: swapped ? undefined : `inset(-30% ${Math.max(0, 1800 - reveal).toFixed(1)}px -30% 0)` }}>completing</div>
        ) : null}
        <div style={line(2)}>
          <Rise p={tween(t, [tasksAt, tasksAt + 0.45], [0, 1], "out")}>tasks.</Rise>
        </div>
        {pass > 0 && retract < 1 ? (
          <svg width={W} height={tall ? 1920 : 1080} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
            <path d={strokeD} fill="none" stroke={c.accent} strokeWidth={L.stroke} strokeLinecap="round" strokeLinejoin="round" {...drawn(strokeD, pass)} opacity={1 - retract} />
          </svg>
        ) : null}
      </div>

      {/* the tall button, rising out of the ground */}
      {tall && lift > 0 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: L.end.top, overflow: "hidden" }}>
          <div style={{ position: "absolute", left: U.left, top: U.top + (1 - lift) * (L.end.top - U.top), width: U.width, height: U.height, borderRadius: U.radius, background: c.accent, boxSizing: "border-box", justifyContent: "center", gap: labelSize * 0.3, ...labelStyle }}>
            {label}
          </div>
        </div>
      ) : null}

      {/* the invitation */}
      <div style={{ position: "absolute", left: L.get.left, top: L.get.top, ...text(SMALL, c.text, 500), lineHeight: 1.2 }}>
        <Rise p={tween(t, [getAt, getAt + 0.5], [0, 1], "out")}>
          Get started <span style={{ color: c.accent, fontWeight: 600 }}>free</span> at
        </Rise>
      </div>
      <div style={{ position: "absolute", left: L.free.left, top: L.free.top, ...text(SMALL, c.muted), lineHeight: 1.2, clipPath: `inset(0 ${((1 - tween(t, [freeAt, freeAt + 0.6], [0, 1], "out")) * 100).toFixed(1)}% 0 0)` }}>
        Free tier, no credit card required
      </div>
      <div style={{ position: "absolute", left: L.name.left, top: L.name.top, display: "flex", alignItems: "baseline", gap: 18, lineHeight: 1.2 }}>
        <div style={{ ...text(SMALL, c.text, 700), fontFamily: look.display, letterSpacing: "-0.02em" }}>
          <Rise p={tween(t, [nameAt, nameAt + 0.5], [0, 1], "out")}>Matsya</Rise>
        </div>
        <div style={{ ...text(SMALL, c.muted), opacity: appear(t, nameAt + 0.25, 0.5), transform: `translate3d(${((1 - appear(t, nameAt + 0.25, 0.5)) * -24).toFixed(1)}px, 0, 0)` }}>
          Your Business on Auto mode.
        </div>
      </div>
    </>
  )
}
