import React from "react"

import { alpha, appear, between, Camera, Cursor, mix, morph, onBeat, Rise, settle, tween, when, type SceneProps } from "../../src/kit"

const ROWS = [
  { name: "GST", word: "GST", at: 0.35 },
  { name: "Payroll", word: "payroll", at: 0.95 },
  { name: "Audits", word: "audits", at: 1.55 },
  { name: "Cash", word: "cash", at: 2.1 },
]

type Sq = { x: number; y: number; s: number }

/**
 * s01, "What if they ran themselves" (minimal look, 10.9 seconds).
 *
 * The motif is the saffron block. It hops down the month's four jobs as each is named, and each job's bar draws out of
 * it. On "what if" the four bars slide together into the track of a large Auto mode switch and the block becomes its
 * knob; a cursor throws it on, and the switch's teal floods the frame from the knob. On that ground "Meet Matsya"
 * rises and the block rides the four jobs as one belt, filling each bar saffron and ticking it done. The flood closes
 * back into the block, "Your business on auto mode" rises, and the block is left alone in the middle for s02 to widen.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look
  const lerp = (a: number, b: number, p: number) => a + (b - a) * p
  const toward = (a: Sq, b: Sq, p: number): Sq => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), s: lerp(a.s, b.s, p) })
  const ink = c.bg

  /* the moments of the scene */
  const rowAt = ROWS.map((r) => when(voice, r.word, r.at))
  const fly = when(voice, "What if", on(2.6))
  const click = when(voice, "ran themselves", on(3.55)) + 0.15
  const open = click + 0.3
  const meet = when(voice, "Meet Matsya", on(4.9))
  const tag = when(voice, "Your business on auto", on(8.1))
  const rideStart = Math.max(open + 1.0, meet + 0.3)
  const per = 0.42
  const hop = 0.1
  const rideEnd = rideStart + 4 * (per + hop) - hop
  const close = Math.min(Math.max(rideEnd + 0.3, tag - 0.55), seconds - 2.2)
  const home = close + 0.4
  const headOut = Math.min(tag + 1.7, seconds - 0.75)

  /* one layout for each stage */
  const L = tall
    ? {
        rest: { x: 70, y: 300, s: 52 },
        row: (n: number) => ({ top: 420 + n * 250, name: 76, barLeft: 130, barTop: 116, barW: 880, bar: 40, tick: 72, tickLeft: 938, tickTop: 2, marker: { x: 70, y: 420 + n * 250 + 116 - 6, s: 52 } }),
        sw: { left: 130, top: 750, w: 820, h: 420, pad: 32 },
        head: { left: 70, top: 270, size: 130 },
        belt: (n: number) => ({ left: 70, top: 600 + n * 200, w: 940, name: 56, nameLeft: 0, barTop: 84, bar: 52, tick: 60, tickLeft: 950, back: n % 2 === 1 }),
        rider: 76,
        tag: { size: 112, lines: ["Your business", "on auto mode"] },
        final: 180,
        cursor: 64,
      }
    : {
        rest: { x: 110, y: 168, s: 48 },
        row: (n: number) => ({ top: 250 + n * 160, name: 60, barLeft: 480, barTop: 40, barW: 1220, bar: 40, tick: 64, tickLeft: 1746, tickTop: 28, marker: { x: 400, y: 250 + n * 160 + 36, s: 48 } }),
        sw: { left: 660, top: 400, w: 600, h: 310, pad: 28 },
        head: { left: 110, top: 104, size: 150 },
        belt: (n: number) => ({ left: 110 + n * 435, top: 540, w: 395, name: 60, nameLeft: 76, barTop: 112, bar: 56, tick: 56, tickLeft: 110 + n * 435, back: false }),
        rider: 80,
        tag: { size: 104, lines: ["Your business on auto mode"] },
        final: 160,
        cursor: 52,
      }

  /* the switch */
  const S = L.sw
  const kn = S.h - S.pad * 2
  const offX = S.left + S.pad
  const onX = S.left + S.w - S.pad - kn
  const knobY = S.top + S.pad
  const swCentre = { x: S.left + S.w / 2, y: S.top + S.h / 2 }
  const origin = `${((swCentre.x / W) * 100).toFixed(1)}% ${((swCentre.y / H) * 100).toFixed(1)}%`
  const onP = settle(t, click, 16)
  const pale = mix(c.bg, c.text, 0.13)

  /* the ride along the belt: where the block's centre is, and how full each bar is */
  const leg = (n: number) => {
    const b = L.belt(n)
    const y = b.top + b.barTop + b.bar / 2
    return b.back ? { x0: b.left + b.w, x1: b.left, y } : { x0: b.left, x1: b.left + b.w, y }
  }
  const legStart = (n: number) => rideStart + n * (per + hop)
  const fillOf = (n: number) => tween(t, [legStart(n), legStart(n) + per], [0, 1], "inOut")
  let head = { x: leg(0).x0, y: leg(0).y }
  for (let n = 0; n < 4; n++) {
    const g = leg(n)
    if (t >= legStart(n)) head = { x: lerp(g.x0, g.x1, fillOf(n)), y: g.y }
    if (n < 3 && t >= legStart(n) + per) {
      const nx = leg(n + 1)
      const p = tween(t, [legStart(n) + per, legStart(n + 1)], [0, 1], "inOut")
      head = { x: lerp(g.x1, nx.x0, p), y: lerp(g.y, nx.y, p) }
    }
  }

  /* the block: rest, a marker on each job, the knob, the rider, then alone in the middle */
  let b: Sq = L.rest
  ROWS.forEach((_, n) => (b = toward(b, L.row(n).marker, settle(t, rowAt[n] - 0.08, 18))))
  b = toward(b, { x: offX, y: knobY, s: kn }, settle(t, fly + 0.1, 13))
  b = toward(b, { x: onX, y: knobY, s: kn }, onP)
  const riderAt = (p: { x: number; y: number }): Sq => ({ x: p.x - L.rider / 2, y: p.y - L.rider / 2, s: L.rider })
  b = toward(b, riderAt(head), settle(t, open + 0.15, 12))
  b = toward(b, { x: W / 2 - L.final / 2, y: H / 2 - L.final / 2, s: L.final }, settle(t, home, 11))
  const born = appear(t, 0, 0.5)
  const press = tween(t, [click, click + 0.08], [0, 1], "out") * tween(t, [click + 0.08, click + 0.3], [1, 0], "inOut")
  const blockStyle: React.CSSProperties = { position: "absolute", left: b.x, top: b.y, width: b.s, height: b.s, borderRadius: b.s * 0.24, background: c.accent, transform: `scale(${(born * (1 - 0.05 * press)).toFixed(4)})` }

  /* the flood: opens from the knob, closes back into the block */
  const reach = (x: number, y: number) => Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 8
  const knobC = { x: onX + kn / 2, y: knobY + kn / 2 }
  const endC = { x: leg(3).x1, y: leg(3).y }
  const opening = tween(t, [open, open + 0.65], [0, 1], "inOut")
  const shut = tween(t, [close, close + 0.5], [0, 1], "inOut")
  const fc = t < close ? knobC : endC
  const fr = t < close ? reach(knobC.x, knobC.y) * opening : reach(endC.x, endC.y) * (1 - shut)

  /* switch fill: teal follows the knob */
  const fillRight = b.x + b.s + S.pad
  const showA = t < open + 0.7

  return (
    <>
      {showA ? (
        <Camera t={t} seconds={seconds} W={W} H={H} from={fly} to={open + 0.6} amount={0.02} origin={origin}>
          {ROWS.map((r, n) => {
            const g = L.row(n)
            const nameP = between(t, rowAt[n], fly + 0.25 + n * 0.06, 0.55, 0.3)
            const drawn = tween(t, [rowAt[n] + 0.05, rowAt[n] + 0.7], [0, 1], "out")
            const ring = tween(t, [rowAt[n] + 0.25, rowAt[n] + 0.85], [0, 1], "out")
            const ringOut = tween(t, [fly, fly + 0.3], [1, 0], "in")
            const mp = settle(t, fly + 0.12 + n * 0.05, 12)
            const from = { left: g.barLeft, top: g.top + g.barTop, width: g.barW * drawn, height: g.bar, radius: g.bar / 2, colour: pale }
            const to = { left: S.left, top: S.top, width: S.w, height: S.h, radius: S.h / 2 }
            return (
              <React.Fragment key={r.name}>
                {drawn > 0 ? <div style={morph(mp, from, to)} /> : null}
                <div style={{ position: "absolute", left: tall ? 70 : 110, top: tall ? g.top : g.top + 26, fontFamily: look.display, fontSize: g.name, fontWeight: 500, letterSpacing: look.tracking, color: c.text, whiteSpace: "nowrap", lineHeight: 1.1 }}>
                  <Rise p={nameP}>{r.name}</Rise>
                </div>
                {ring * ringOut > 0 ? (
                  <svg width={g.tick} height={g.tick} viewBox="0 0 48 48" style={{ position: "absolute", left: g.tickLeft, top: g.top + g.tickTop, opacity: ringOut }}>
                    <circle cx={24} cy={24} r={21} fill="none" stroke={alpha(c.text, 0.4)} strokeWidth={3} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - ring} transform="rotate(-90 24 24)" />
                  </svg>
                ) : null}
              </React.Fragment>
            )
          })}

          {/* the switch turning on: teal follows the knob along the track */}
          {onP > 0 ? <div style={{ position: "absolute", left: S.left, top: S.top, width: Math.max(S.h, fillRight - S.left), height: S.h, borderRadius: S.h / 2, background: c.text, opacity: Math.min(1, onP * 3) }} /> : null}

          {t < open ? <div style={blockStyle} /> : null}

          <Cursor
            t={t}
            size={L.cursor}
            stops={[
              { at: click - 0.6, x: offX + kn * 0.62 + 220, y: knobY + kn * 0.62 + 200 },
              { at: click, x: offX + kn * 0.62, y: knobY + kn * 0.62, click: true },
              { at: click + 0.45, x: onX + kn * 0.62, y: knobY + kn * 0.62 },
            ]}
          />
        </Camera>
      ) : null}

      {/* the switch's teal floods the frame; the month's jobs run on it */}
      {t >= open && fr > 0 ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, background: c.text, clipPath: `circle(${fr.toFixed(1)}px at ${fc.x.toFixed(1)}px ${fc.y.toFixed(1)}px)` }}>
          <Camera t={t} seconds={seconds} W={W} H={H} from={meet} to={close} amount={0.025} origin={tall ? "20% 20%" : "15% 15%"}>
            <div style={{ position: "absolute", left: L.head.left, top: L.head.top, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.05, whiteSpace: "nowrap", color: ink }}>
              <Rise p={between(t, meet + 0.1, close + 0.1)}>Meet Matsya</Rise>
            </div>
          </Camera>
          {ROWS.map((r, n) => {
            const g = L.belt(n)
            const nameP = tween(t, [open + 0.35 + n * 0.1, open + 0.9 + n * 0.1], [0, 1], "out")
            const track = tween(t, [open + 0.3 + n * 0.1, open + 0.95 + n * 0.1], [0, 1], "out")
            const fill = fillOf(n)
            const done = tween(t, [legStart(n) + per - 0.05, legStart(n) + per + 0.3], [0, 1], "out")
            return (
              <React.Fragment key={r.name}>
                <div style={{ position: "absolute", left: g.left + g.nameLeft, top: g.top, fontFamily: look.display, fontSize: g.name, fontWeight: 500, letterSpacing: look.tracking, color: ink, whiteSpace: "nowrap", lineHeight: 1.1 }}>
                  <Rise p={nameP}>{r.name}</Rise>
                </div>
                <div style={{ position: "absolute", left: g.left, top: g.top + g.barTop, width: g.w, height: g.bar, borderRadius: g.bar / 2, background: alpha(ink, 0.2), transform: `scaleX(${track.toFixed(4)})`, transformOrigin: g.back ? "100% 50%" : "0 50%", overflow: "hidden" }}>
                  <div style={{ position: "absolute", top: 0, bottom: 0, [g.back ? "right" : "left"]: 0, width: `${(fill * 100).toFixed(2)}%`, borderRadius: g.bar / 2, background: c.accent }} />
                </div>
                <svg width={g.tick} height={g.tick} viewBox="0 0 48 48" style={{ position: "absolute", left: g.tickLeft, top: g.top + (g.name * 1.1 - g.tick) / 2, opacity: nameP }}>
                  <circle cx={24} cy={24} r={21} fill={done > 0 ? alpha(ink, done) : "none"} stroke={alpha(ink, 0.45 + 0.55 * done)} strokeWidth={3} />
                  <path d="M14 25 L21 32 L34 17" fill="none" stroke={c.text} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - done} opacity={done > 0 ? 1 : 0} />
                </svg>
              </React.Fragment>
            )
          })}
        </div>
      ) : null}

      {/* the line, once the flood has closed into the block */}
      {L.tag.lines.map((line, n) => (
        <div key={line} style={{ position: "absolute", left: L.head.left, top: L.head.top + n * L.tag.size * 1.06, fontFamily: look.display, fontSize: L.tag.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.05, whiteSpace: "nowrap", color: c.text }}>
          <Rise p={between(t, Math.max(tag, close + 0.35) + n * 0.16, headOut)}>
            {line.split(" ").map((w, i) => (
              <span key={i} style={{ color: w === "auto" ? c.accent : c.text }}>
                {i > 0 ? " " : ""}
                {w}
              </span>
            ))}
          </Rise>
        </div>
      ))}

      {/* the motif, on top of the flood from the moment it opens */}
      {t >= open ? <div style={blockStyle} /> : null}
    </>
  )
}
