import React from "react"

import { alpha, appear, Camera, Card, countTo, Cursor, Label, morph, onBeat, Rise, Rule, settle, tween, type SceneProps } from "../../src/kit"

/**
 * REFERENCE SCENE 1, "One click" (minimal look, 10 seconds).
 *
 * The motif is a dot. It is the mark beside the opening line, it flies and becomes the button, the button is pressed
 * by a cursor, its colour floods the frame to carry the result, and the flood closes back into the dot: the scene
 * ends on the motif alone, where the next scene would pick it up.
 *
 * What to take from it: the moments are named at the top and sit on the music's beats; no shot is swapped for
 * another (a morph, then a flood, then the flood closing); type rises through a mask line and then holds; the
 * product screen holds real words and is driven by a pointer; each stage has its own layout table.
 */
export default function Scene({ t, seconds, tall, W, H, c, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look
  const ink = c.bg

  /* the moments of the scene */
  const headOut = 2.5
  const fly = 2.95
  const click = on(5.4)
  const open = click + 0.08
  const close = 9.15

  /* one layout for each stage */
  const L = tall
    ? {
        lines: [["Getting paid", 0.6], ["should take", 0.9], ["one click.", 1.2]] as [string, number][],
        size: 132,
        left: 70,
        top: 560,
        dot: { left: 70, top: 470 },
        card: { left: 70, top: 380, k: 1.175 },
        cursorFrom: { x: 300, y: 260 },
        cardOrigin: "50% 58%",
        label: { left: 70, top: 560 },
        figure: { left: 62, top: 610, size: 240 },
        rule: { left: 70, top: 890, width: 940 },
        words: { left: 70, top: 930 },
        ring: { left: 280, top: 1200, size: 520 },
        fieldOrigin: "50% 45%",
      }
    : {
        lines: [["Getting paid should take", 0.6], ["one click.", 1.2]] as [string, number][],
        size: 112,
        left: 110,
        top: 350,
        dot: { left: 110, top: 276 },
        card: { left: 560, top: 150, k: 1 },
        cursorFrom: { x: 428, y: 150 },
        cardOrigin: "50% 72%",
        label: { left: 110, top: 236 },
        figure: { left: 102, top: 290, size: 300 },
        rule: { left: 110, top: 640, width: 1700 },
        words: { left: 110, top: 684 },
        ring: { left: 1470, top: 300, size: 280 },
        fieldOrigin: "30% 50%",
      }
  const k = L.card.k

  /* shot 1: the line, with the dot as its mark */
  const head = (at: number) => Math.min(tween(t, [at, at + 0.6], [0, 1], "out"), tween(t, [headOut, headOut + 0.3], [1, 0], "in"))

  /* the dot on its way to being the button */
  const mp = settle(t, fly, 12)
  const dot = { left: L.dot.left, top: L.dot.top, width: 40, height: 40, radius: 20, colour: c.accent }
  const button = { left: L.card.left + 40 * k, top: L.card.top + 580 * k, width: 720 * k, height: 88 * k, radius: 16 * k, colour: c.accent }
  const bx = button.left + button.width / 2
  const by = button.top + button.height / 2
  const press = tween(t, [click, click + 0.09], [0, 1], "out") * tween(t, [click + 0.09, click + 0.3], [1, 0], "inOut")
  const born = appear(t, 0.05, 0.5)

  /* shot 2: the invoice grows out of the button */
  const cardP = tween(t, [fly + 0.3, fly + 1.0], [0, 1], "out")
  const row = (n: number) => appear(t, fly + 0.8 + n * 0.14, 0.5)
  const rowStyle = (n: number): React.CSSProperties => ({ opacity: row(n), transform: `translate3d(0, ${((1 - row(n)) * 18).toFixed(2)}px, 0)` })

  /* shot 3: the accent floods out of the button, and at the end closes into the dot */
  const field = tween(t, [open, open + 0.6], [0, 1], "inOut")
  const shut = tween(t, [close, close + 0.55], [0, 1], "inOut")
  const closing = t >= close
  const whole = Math.hypot(W / 2, H / 2) + 10
  const radius = closing ? whole + (22 - whole) * shut : Math.hypot(Math.max(bx, W - bx), Math.max(by, H - by)) * field
  const centre = closing ? { x: W / 2, y: H / 2 } : { x: bx, y: by }
  const word = (n: number) => tween(t, [on(6.6 + n * 0.6), on(6.6 + n * 0.6) + 0.5], [0, 1], "out")
  const tick = tween(t, [on(8.4), on(8.4) + 0.5], [0, 1], "out")
  const ring = tween(t, [on(7.8), on(7.8) + 0.9], [0, 1], "inOut")

  return (
    <>
      {t < fly + 0.1
        ? L.lines.map(([text, at], n) => (
            <div key={text} style={{ position: "absolute", left: L.left, top: L.top + n * L.size * 1.08, fontFamily: look.display, fontSize: L.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.08, whiteSpace: "nowrap", color: n === L.lines.length - 1 ? c.accent : c.text }}>
              <Rise p={head(on(at))}>{text}</Rise>
            </div>
          ))
        : null}

      {t < open + 0.7 ? (
        <Camera t={t} seconds={seconds} W={W} H={H} from={fly + 0.4} to={open + 0.6} amount={0.045} origin={L.cardOrigin}>
          {cardP > 0 ? (
            <div style={{ position: "absolute", left: L.card.left, top: L.card.top, width: 800, height: 700, transform: `scale(${k})`, transformOrigin: "0 0" }}>
              <Card c={c} left={0} top={0} width={800} height={700} style={{ clipPath: `inset(${((1 - cardP) * 700 - cardP * 120).toFixed(1)}px -120px -120px -120px)` }}>
                <div style={{ position: "absolute", left: 48, right: 48, top: 44, display: "flex", justifyContent: "space-between", ...rowStyle(0) }}>
                  <Label c={c} size={20} colour={c.cardMuted}>Invoice 0042</Label>
                  <Label c={c} size={20} colour={c.cardMuted}>16 Nov 2026</Label>
                </div>
                <div style={{ position: "absolute", left: 48, top: 96, fontFamily: look.display, fontSize: 50, fontWeight: look.weight, letterSpacing: look.tracking, color: c.cardText, ...rowStyle(1) }}>Harbour &amp; Co.</div>
                <div style={{ position: "absolute", left: 48, right: 48, top: 196, height: 2, background: c.line, transform: `scaleX(${row(1)})`, transformOrigin: "0 0" }} />
                {[
                  ["Brand film, 60 seconds", "₹40,000"],
                  ["Captions, 3 languages", "₹8,000"],
                ].map(([what, cost], n) => (
                  <div key={what} style={{ position: "absolute", left: 48, right: 48, top: 228 + n * 62, display: "flex", justifyContent: "space-between", fontSize: 30, color: c.cardText, fontVariantNumeric: "tabular-nums", ...rowStyle(2 + n) }}>
                    <span>{what}</span>
                    <span>{cost}</span>
                  </div>
                ))}
                <div style={{ position: "absolute", left: 48, right: 48, top: 372, height: 2, background: c.line, transform: `scaleX(${row(3)})`, transformOrigin: "0 0" }} />
                <div style={{ position: "absolute", left: 48, top: 408, ...rowStyle(4) }}>
                  <Label c={c} size={20} colour={c.cardMuted}>Total due</Label>
                  <div style={{ marginTop: 10, fontFamily: look.numeral, fontSize: 104, fontWeight: look.weight, letterSpacing: "-0.045em", lineHeight: 1, color: c.cardText, fontVariantNumeric: "tabular-nums" }}>₹{countTo(48000, tween(t, [fly + 1.3, fly + 2.1], [0, 1], "out"))}</div>
                </div>
              </Card>
            </div>
          ) : null}

          <div style={{ ...morph(mp, dot, button), transform: `scale(${(born * (1 - 0.035 * press)).toFixed(4)})`, display: "grid", placeItems: "center" }}>
            <span style={{ opacity: tween(mp, [0.7, 1], [0, 1], "out"), fontFamily: look.text, fontSize: 34 * k, fontWeight: 600, letterSpacing: "-0.01em", color: ink, whiteSpace: "nowrap" }}>Send invoice</span>
          </div>

          <Cursor
            t={t}
            size={44 * k}
            stops={[
              { at: click - 0.85, x: bx + 52 * k + L.cursorFrom.x, y: by + 6 * k + L.cursorFrom.y },
              { at: click, x: bx + 52 * k, y: by + 6 * k, click: true },
            ]}
          />
        </Camera>
      ) : null}

      {radius > 0 && t >= open ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, background: c.accent, clipPath: `circle(${radius.toFixed(1)}px at ${centre.x.toFixed(1)}px ${centre.y.toFixed(1)}px)` }}>
          <Camera t={t} seconds={seconds} W={W} H={H} from={open} to={close} amount={0.035} origin={L.fieldOrigin}>
            <div style={{ position: "absolute", ...L.label, opacity: appear(t, open + 0.3, 0.4) }}>
              <Label c={c} size={24} colour={alpha(ink, 0.72)}>Invoice 0042 · Harbour &amp; Co.</Label>
            </div>
            <div style={{ position: "absolute", left: L.figure.left, top: L.figure.top, fontFamily: look.numeral, fontSize: L.figure.size, fontWeight: look.weight, letterSpacing: "-0.05em", lineHeight: 1, color: ink, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
              <Rise p={tween(t, [on(6.0), on(6.0) + 0.6], [0, 1], "out")}>₹48,000</Rise>
            </div>
            <Rule c={c} left={L.rule.left} top={L.rule.top} width={L.rule.width} p={tween(t, [open + 0.5, open + 1.3], [0, 1], "out")} colour={alpha(ink, 0.4)} />
            <div style={{ position: "absolute", ...L.words, display: "flex", gap: 56, fontFamily: look.display, fontSize: 104, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.1, color: ink, whiteSpace: "nowrap" }}>
              {["Sent.", "Seen.", "Paid."].map((text, n) => (
                <Rise key={text} p={word(n)} style={{ opacity: n < 2 ? 0.5 : 1 }}>
                  {text}
                </Rise>
              ))}
            </div>
            <svg width={L.ring.size} height={L.ring.size} viewBox="0 0 280 280" style={{ position: "absolute", left: L.ring.left, top: L.ring.top }}>
              <circle cx={140} cy={140} r={126} fill="none" stroke={ink} strokeWidth={5} strokeDasharray={792} strokeDashoffset={792 * (1 - ring)} transform="rotate(-90 140 140)" />
              <path d="M82 144 L124 186 L200 100" fill="none" stroke={ink} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={175} strokeDashoffset={175 * (1 - tick)} opacity={tick > 0 ? 1 : 0} />
            </svg>
          </Camera>
        </div>
      ) : null}
    </>
  )
}
