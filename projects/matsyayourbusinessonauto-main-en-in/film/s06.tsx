import React from "react"

import { alpha, between, Camera, Label, mix, onBeat, Rise, settle, tween, when, type SceneProps } from "../../src/kit"

/* the five products from the brief, in the order the film met them */
const PRODUCTS = ["Fin Shield", "Audit", "HRMS", "GST filing", "Cream"]

type Sh = { x: number; y: number; w: number; h: number; r: number }

/**
 * s06, "Get started today" (minimal look, 8 seconds).
 *
 * The motif is the saffron block s05 left in the middle. On "start with one" it grows into the first of five product
 * columns and its little switch turns on; on "use all five" the other four rise beside it and switch on too. On
 * "Matsya" the four columns fold together into the track of s01's large Auto mode switch and the saffron column
 * becomes its knob, which throws the switch on as the tagline lands. On "get started" the switch steps back, its knob
 * left white, and the block flies out and settles, small, as the dot of मत्स.com, where the film holds to the end.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look
  const lerp = (a: number, b: number, p: number) => a + (b - a) * p
  const toward = (a: Sh, b: Sh, p: number): Sh => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), w: lerp(a.w, b.w, p), h: lerp(a.h, b.h, p), r: lerp(a.r, b.r, p) })
  const teal = c.text
  const ink = c.bg
  const pale = mix(c.bg, c.text, 0.13)

  /* the moments of the scene */
  const one = when(voice, "Start with one", on(0.3))
  const five = Math.max(one + 1.0, when(voice, "use all five", on(1.6)))
  const matsya = Math.max(five + 1.2, when(voice, "Matsya", on(3.0)))
  const collapse = matsya - 0.3
  const auto = Math.max(matsya + 0.6, when(voice, "your business on auto", on(3.7)))
  const click = auto + 0.35
  const get = Math.min(Math.max(click + 1.0, when(voice, "Get started", on(5.4))), seconds - 2.0)

  /* one layout for each stage */
  const L = tall
    ? {
        head: { top: 250, size: 96, lines: ["Start with one.", "Use all five."] },
        cols: { x: 70, y: 540, w: 940, bottom: H, gap: 16 },
        mark: { left: 70, top: 280, size: 148 },
        tag: { left: 70, top: 470, size: 96, lines: ["Your business", "on auto mode"] },
        track2: { x: 130, y: 840, w: 820, h: 420, r: 210 },
        track3: { x: 230, y: 960, w: 620, h: 318, r: 159 },
        cta: { top: 520, size: 72 },
        address: { top: 640, size: 190, dot: 44 },
        autoLabel: null as null | { top: number },
        nameSize: 28,
        mini: 0.9,
        origin: "50% 45%",
      }
    : {
        head: { top: 104, size: 104, lines: ["Start with one. Use all five."] },
        cols: { x: 110, y: 290, w: 1700, bottom: 880, gap: 24 },
        mark: { left: 104, top: 300, size: 196 },
        tag: { left: 110, top: 540, size: 88, lines: ["Your business", "on auto mode"] },
        track2: { x: 1090, y: 330, w: 720, h: 380, r: 190 },
        track3: { x: W / 2 - 170, y: 640, w: 340, h: 176, r: 88 },
        cta: { top: 196, size: 72 },
        address: { top: 300, size: 250, dot: 56 },
        autoLabel: { top: 844 },
        nameSize: 24,
        mini: 1,
        origin: "50% 45%",
      }
  const C = L.cols
  const colW = (C.w - C.gap * 4) / 5
  const col = (k: number): Sh => ({ x: C.x + k * (colW + C.gap), y: C.y, w: colW, h: C.bottom - C.y, r: 28 })
  const centre = (s: number): Sh => ({ x: W / 2 - s / 2, y: H / 2 - s / 2, w: s, h: s, r: s * 0.24 })

  /* the switch: s01's track, in the middle of the scene; stepping back for the address */
  const back = settle(t, get, 11)
  const T = toward(L.track2, L.track3, back)
  const pad = T.h * 0.09
  const kn = T.h - pad * 2
  const offX = T.x + pad
  const onX = T.x + T.w - pad - kn
  const onP = settle(t, click, 16)
  const knobX = lerp(offX, onX, onP)
  const knob = (x: number): Sh => ({ x, y: T.y + pad, w: kn, h: kn, r: kn / 2 })

  /* the address, built round the block that is its dot */
  const A = L.address
  const dotX = W / 2 - A.dot / 2
  const dotY = A.top + A.size * 0.8 - A.dot
  const dot: Sh = { x: dotX, y: dotY, w: A.dot, h: A.dot, r: A.dot * 0.24 }

  /* the motif: block, first column, knob, dot */
  let m = centre(100)
  m = toward(m, col(0), settle(t, one + 0.05, 11))
  m = toward(m, { ...knob(offX), r: kn * 0.24 }, settle(t, collapse, 12))
  m = toward(m, { ...knob(onX), r: kn * 0.24 }, onP)
  m = toward(m, dot, settle(t, get + 0.15, 11))

  /* the four other columns: rise on "all five", fold into the track on "Matsya" */
  const rose = (k: number) => settle(t, five + (k - 1) * 0.12, 12)
  const fold = (k: number) => settle(t, collapse + (k - 1) * 0.05, 12)
  const switchOn = (k: number) => tween(t, k === 0 ? [one + 0.6, one + 0.95] : [five + 0.35 + (k - 1) * 0.12, five + 0.7 + (k - 1) * 0.12], [0, 1], "inOut")
  const inside = (k: number) => (k === 0 ? between(t, one + 0.25, collapse, 0.4, 0.2) : between(t, five + 0.2 + (k - 1) * 0.12, collapse, 0.4, 0.2))
  const foldDone = settle(t, collapse + 0.2, 12)

  const text: React.CSSProperties = { fontFamily: look.display, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.05, whiteSpace: "nowrap", color: teal }
  const accentAuto = (line: string) =>
    line.split(" ").map((w, i) => (
      <span key={i} style={{ color: w === "auto" ? c.accent : teal }}>
        {i > 0 ? " " : ""}
        {w}
      </span>
    ))
  const fill = Math.max(T.h, knobX + kn + pad - T.x)
  const miniW = 84 * L.mini
  const miniH = 46 * L.mini

  return (
    <Camera t={t} seconds={seconds} W={W} H={H} from={0.3} to={get + 1.2} amount={0.025} origin={L.origin}>
      {/* shot 1: the line, then the five columns */}
      {L.head.lines.map((line, n) => (
        <div key={line} style={{ position: "absolute", left: tall ? 70 : 110, top: L.head.top + n * L.head.size * 1.08, ...text, fontSize: L.head.size }}>
          {tall ? (
            <Rise p={between(t, (n ? five : one) + 0.05, collapse + 0.1, 0.55, 0.3)}>{line}</Rise>
          ) : (
            <span style={{ display: "inline-flex", gap: "0.28em" }}>
              <Rise p={between(t, one + 0.05, collapse + 0.1, 0.55, 0.3)}>Start with one.</Rise>
              <Rise p={between(t, five + 0.05, collapse + 0.1, 0.55, 0.3)}>Use all five.</Rise>
            </span>
          )}
        </div>
      ))}

      {[1, 2, 3, 4].map((k) => {
        const g = col(k)
        const r = rose(k)
        if (r <= 0.001) return null
        const grown: Sh = { ...g, y: g.y + g.h * (1 - r), h: g.h * r }
        const s = toward(grown, T, fold(k))
        return <div key={k} style={{ position: "absolute", left: s.x, top: s.y, width: s.w, height: s.h, borderRadius: s.r, background: mix(teal, pale, fold(k)) }} />
      })}

      {/* the switch turning on: teal follows the knob along the track; the knob stays white once the block has gone */}
      {foldDone > 0.5 && onP > 0 ? <div style={{ position: "absolute", left: T.x, top: T.y, width: fill, height: T.h, borderRadius: T.r, background: teal, opacity: Math.min(1, onP * 3) }} /> : null}
      {t > get ? <div style={{ position: "absolute", left: knobX, top: T.y + pad, width: kn, height: kn, borderRadius: kn * 0.24, background: ink }} /> : null}
      {L.autoLabel ? (
        <div style={{ position: "absolute", left: 0, width: W, top: L.autoLabel.top, textAlign: "center", opacity: tween(t, [get + 0.5, get + 1.0], [0, 1], "out") }}>
          <Label c={c} size={24} colour={teal}>Auto mode on</Label>
        </div>
      ) : null}

      {/* the motif */}
      <div style={{ position: "absolute", left: m.x, top: m.y, width: m.w, height: m.h, borderRadius: m.r, background: c.accent }} />

      {/* the names and little switches inside the columns */}
      {PRODUCTS.map((name, k) => {
        const g = col(k)
        const p = inside(k)
        const s = switchOn(k)
        if (p <= 0.001) return null
        const fg = k === 0 ? ink : ink
        return (
          <div key={name} style={{ position: "absolute", left: g.x + 24, top: g.y + 26, opacity: p }}>
            <Label c={c} size={L.nameSize} colour={fg}>{name}</Label>
            <div style={{ position: "relative", marginTop: 22, width: miniW, height: miniH, borderRadius: miniH / 2, background: alpha(ink, 0.25 + 0.35 * s) }}>
              <div style={{ position: "absolute", top: 6 * L.mini, left: lerp(6, miniW - miniH + 6, s), width: miniH - 12 * L.mini, height: miniH - 12 * L.mini, borderRadius: "50%", background: ink }} />
            </div>
          </div>
        )
      })}

      {/* shot 2: the name and the line */}
      <div style={{ position: "absolute", left: L.mark.left, top: L.mark.top, ...text, fontSize: L.mark.size }}>
        <Rise p={between(t, matsya, get + 0.05, 0.6, 0.3)}>Matsya</Rise>
      </div>
      {L.tag.lines.map((line, n) => (
        <div key={line} style={{ position: "absolute", left: L.tag.left, top: L.tag.top + n * L.tag.size * 1.08, ...text, fontSize: L.tag.size }}>
          <Rise p={between(t, auto + n * 0.14, get + 0.05, 0.6, 0.3)}>{accentAuto(line)}</Rise>
        </div>
      ))}

      {/* shot 3: the address, round its dot */}
      <div style={{ position: "absolute", left: 0, width: W, top: L.cta.top, textAlign: "center", ...text, fontSize: L.cta.size }}>
        <Rise p={tween(t, [get + 0.1, get + 0.7], [0, 1], "out")}>Get started at</Rise>
      </div>
      <div style={{ position: "absolute", right: W - dotX + A.size * 0.03, top: A.top, ...text, fontSize: A.size, lineHeight: 1 }}>
        <Rise p={tween(t, [get + 0.35, get + 0.95], [0, 1], "out")}>मत्स</Rise>
      </div>
      <div style={{ position: "absolute", left: dotX + A.dot + A.size * 0.03, top: A.top, ...text, fontSize: A.size, lineHeight: 1 }}>
        <Rise p={tween(t, [get + 0.45, get + 1.05], [0, 1], "out")}>com</Rise>
      </div>
    </Camera>
  )
}
