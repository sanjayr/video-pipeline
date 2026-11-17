import React from "react"

import { alpha, appear, between, Camera, Cursor, onBeat, Rise, settle, tween, when, type SceneProps } from "../../src/kit"

const ROWS = [
  { name: "GST", word: "GST", at: 0.35 },
  { name: "Payroll", word: "payroll", at: 0.95 },
  { name: "Audits", word: "audits", at: 1.55 },
  { name: "Cash", word: "cash", at: 2.1 },
]

/**
 * s01, "What if they ran themselves" (minimal look, 10.9 seconds).
 *
 * The motif is the saffron block. It rests small above the month's four jobs (GST, payroll, audits, cash), which arrive
 * as rows still to do. On "what if" the rows close up into a belt and the block flies down and grows into the knob of a
 * large Auto mode switch; a cursor throws it on, and saffron floods along each row's bar to done. "Meet Matsya" rises,
 * then "Your business on auto mode"; the camera leans onto the switch, the rows and the track fold into the knob, and
 * the block is left alone in the middle of bare ground for s02 to widen.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look
  const lerp = (a: number, b: number, p: number) => a + (b - a) * p

  /* the moments of the scene */
  const rowAt = ROWS.map((r) => when(voice, r.word, r.at))
  const fly = when(voice, "What if", on(2.6))
  const click = when(voice, "ran themselves", on(3.55)) + 0.15
  const fillAt = (n: number) => click + 0.25 + n * 0.2
  const meet = when(voice, "Meet Matsya", on(4.9))
  const tag = when(voice, "Your business on auto", on(8.1))
  const collapse = Math.min(tag + 1.0, seconds - 1.55)
  const headOut = collapse + 0.35
  const home = collapse + 0.55

  /* one layout for each stage */
  const L = tall
    ? {
        rest: { left: 70, top: 300, size: 52 },
        stacked: (n: number) => ({ x: 70, y: 420 + n * 260, w: 940, name: 76, nameTop: 0, barLeft: 0, barTop: 120, barGap: 0, bar: 30, tick: 72, tickTop: 4 }),
        belt: (n: number) => ({ x: 70, y: 570 + n * 172, w: 940, name: 56, nameTop: 0, barLeft: 0, barTop: 84, barGap: 0, bar: 24, tick: 56, tickTop: 2 }),
        sw: { left: 130, top: 1440, w: 820, h: 420, pad: 32 },
        head: { left: 70, top: 270, size: 130 },
        tag: { size: 112, lines: ["Your business", "on auto mode"] },
        final: 180,
        cursor: 64,
      }
    : {
        rest: { left: 110, top: 168, size: 48 },
        stacked: (n: number) => ({ x: 110, y: 250 + n * 150, w: 1700, name: 60, nameTop: 40, barLeft: 470, barTop: 58, barGap: 130, bar: 26, tick: 60, tickTop: 41 }),
        belt: (n: number) => ({ x: 110 + n * 435, y: 330, w: 395, name: 46, nameTop: 0, barLeft: 0, barTop: 84, barGap: 0, bar: 22, tick: 52, tickTop: 0 }),
        sw: { left: 660, top: 530, w: 600, h: 310, pad: 28 },
        head: { left: 110, top: 104, size: 150 },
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
  const fillOn = tween(t, [click + 0.05, click + 0.4], [0, 1], "inOut")
  const draw = tween(t, [fly + 0.35, fly + 0.9], [0, 1], "out")
  const retract = tween(t, [collapse + 0.2, collapse + 0.6], [0, 1], "inOut")

  /* the block: resting mark, then the knob, then alone in the middle */
  const mp = settle(t, fly, 14)
  const knobX = lerp(offX, onX, onP)
  const toCentre = settle(t, home, 16)
  const knobBox = { left: lerp(L.rest.left, knobX, mp), top: lerp(L.rest.top, knobY, mp), size: lerp(L.rest.size, kn, mp), radius: lerp(12, kn * 0.24, mp) }
  const block = {
    left: lerp(knobBox.left, W / 2 - L.final / 2, toCentre),
    top: lerp(knobBox.top, H / 2 - L.final / 2, toCentre),
    size: lerp(knobBox.size, L.final, toCentre),
    radius: lerp(knobBox.radius, L.final * 0.24, toCentre),
  }
  const born = appear(t, 0, 0.5)
  const press = tween(t, [click, click + 0.08], [0, 1], "out") * tween(t, [click + 0.08, click + 0.3], [1, 0], "inOut")

  /* the track: drawn out of the knob, filled when on, folded back into it at the end */
  const trackFull = { left: S.left, top: S.top, width: S.w, height: S.h, radius: S.h / 2 }
  const trackDrawn = { ...trackFull, width: kn + S.pad * 2 + (S.w - kn - S.pad * 2) * draw }
  const knobRect = { left: onX, top: knobY, width: kn, height: kn, radius: kn * 0.24 }
  const track = {
    left: lerp(trackDrawn.left, knobRect.left, retract),
    top: lerp(trackDrawn.top, knobRect.top, retract),
    width: lerp(trackDrawn.width, knobRect.width, retract),
    height: lerp(trackDrawn.height, knobRect.height, retract),
    radius: lerp(trackDrawn.radius, knobRect.radius, retract),
  }
  const knobCentre = { x: knobX + kn / 2, y: knobY + kn / 2 }

  /* the rows: stacked jobs, then a belt once the switch arrives */
  const toBelt = settle(t, fly, 16)

  return (
    <>
      {/* the name, then the line, in the same place */}
      <div style={{ position: "absolute", left: L.head.left, top: L.head.top, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.05, whiteSpace: "nowrap", color: c.text }}>
        <Rise p={between(t, meet + 0.1, tag - 0.1)}>Meet Matsya</Rise>
      </div>
      {L.tag.lines.map((line, n) => (
        <div key={line} style={{ position: "absolute", left: L.head.left, top: L.head.top + n * L.tag.size * 1.06, fontFamily: look.display, fontSize: L.tag.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.05, whiteSpace: "nowrap", color: c.text }}>
          <Rise p={between(t, tag + n * 0.16, headOut)}>
            {line.split(" ").map((w, i) => (
              <span key={i} style={{ color: w === "auto" ? c.accent : c.text }}>
                {i > 0 ? " " : ""}
                {w}
              </span>
            ))}
          </Rise>
        </div>
      ))}

      <Camera t={t} seconds={seconds} W={W} H={H} from={fly} to={meet + 0.3} amount={0.02} origin={origin}>
        <Camera t={t} seconds={seconds} W={W} H={H} from={tag + 0.25} to={collapse + 0.3} amount={0.025} origin={origin}>
          {/* the four jobs of the month */}
          {ROWS.map((r, n) => {
            const a = L.stacked(n)
            const b = L.belt(n)
            const g = Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k as keyof typeof a], b[k as keyof typeof b], toBelt)])) as typeof a
            const inP = appear(t, rowAt[n], 0.55)
            const fill = tween(t, [fillAt(n), fillAt(n) + 0.55], [0, 1], "out")
            const done = appear(t, fillAt(n) + 0.45, 0.35)
            const tick = tween(t, [fillAt(n) + 0.5, fillAt(n) + 0.85], [0, 1], "out")
            const q = tween(t, [collapse + n * 0.06, collapse + 0.45 + n * 0.06], [0, 1], "in")
            if (inP <= 0 || q >= 1) return null
            const rowH = g.barTop + g.bar
            const dx = (knobCentre.x - (g.x + g.w / 2)) * q
            const dy = (knobCentre.y - (g.y + rowH / 2)) * q
            const rule = n > 0 ? 1 - toBelt : 0
            return (
              <div key={r.name} style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: rowH, opacity: inP * (1 - q * q), transform: `translate3d(${(dx + (1 - inP) * 40).toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${(1 - 0.85 * q).toFixed(4)})`, transformOrigin: "50% 50%" }}>
                {rule > 0 ? <div style={{ position: "absolute", left: 0, right: 0, top: tall ? -56 : -14, height: 2, background: c.hair, opacity: rule }} /> : null}
                <div style={{ position: "absolute", left: 0, top: g.nameTop, fontFamily: look.display, fontSize: g.name, fontWeight: 500, letterSpacing: look.tracking, color: c.text, whiteSpace: "nowrap", lineHeight: 1.1 }}>{r.name}</div>
                {/* the bar: saffron floods along it when the switch goes on */}
                <div style={{ position: "absolute", left: g.barLeft, top: g.barTop, width: Math.max(0, g.w - g.barLeft - g.barGap), height: g.bar, borderRadius: g.bar / 2, background: alpha(c.text, 0.13), overflow: "hidden" }}>
                  <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(fill * 100).toFixed(2)}%`, borderRadius: g.bar / 2, background: c.accent }} />
                </div>
                <svg width={g.tick} height={g.tick} viewBox="0 0 48 48" style={{ position: "absolute", left: g.w - g.tick, top: g.tickTop }}>
                  <circle cx={24} cy={24} r={22} fill={done > 0 ? alpha(c.text, done) : "none"} stroke={alpha(c.text, 0.3 + 0.7 * done)} strokeWidth={2.5} />
                  <path d="M14 25 L21 32 L34 17" fill="none" stroke={c.bg} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - tick} opacity={tick > 0 ? 1 : 0} />
                </svg>
              </div>
            )
          })}

          {/* the Auto mode switch: its track drawn out of the knob */}
          {draw > 0 && retract < 1 ? (
            <div style={{ position: "absolute", left: track.left, top: track.top, width: track.width, height: track.height, borderRadius: track.radius, boxSizing: "border-box", border: `3px solid ${alpha(c.text, 0.45 + 0.55 * fillOn)}`, background: fillOn > 0 ? alpha(c.text, 0.94 * fillOn) : "transparent", opacity: Math.min(1, draw * 1.6) }} />
          ) : null}

          {/* the motif */}
          <div style={{ position: "absolute", left: block.left, top: block.top, width: block.size, height: block.size, borderRadius: block.radius, background: c.accent, transform: `scale(${(born * (1 - 0.05 * press)).toFixed(4)})` }} />

          {t < click + 1.3 ? (
            <Cursor
              t={t}
              size={L.cursor}
              stops={[
                { at: click - 0.55, x: offX + kn * 0.62 + 180, y: knobY + kn * 0.62 + 140 },
                { at: click, x: offX + kn * 0.62, y: knobY + kn * 0.62, click: true },
                { at: click + 0.45, x: onX + kn * 0.62, y: knobY + kn * 0.62 },
                { at: click + 1.2, x: onX + kn + 600, y: knobY + kn + 420 },
              ]}
            />
          ) : null}
        </Camera>
      </Camera>
    </>
  )
}
