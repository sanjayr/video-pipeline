import React from "react"

import { between, blurIn, Label, mix, Rise, seen, settle, Solid, Space, tween, when, type SceneProps } from "../../src/kit"

/**
 * s01 "Layer by layer" (6.8 seconds).
 *
 * The motif is the blue square: the knot of the string on a closed kraft gift box, first seen low and oblique.
 * As each part is named the square pulls the lid up and the note, the bakes, the butter paper and the base part
 * beneath it, while the camera pushes in (0.9x to 1.15x) and tilts down until it looks almost straight onto the
 * open stack: a second framing. Then the layers close, the lid shuts fully, the box is lowered out of frame and the
 * square holds its place alone, for s02 to drop it into the order button.
 */

type Part = { name: string; wide: number; deep: number; top: number; closed: number }
type V3 = [number, number, number]

export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const look = c.look

  /* the moments of the scene */
  const ask = 0.2
  const named = [when(voice, "A lid", 1.9), when(voice, "a note", 2.45), when(voice, "fresh bakes", 3.0), when(voice, "butter paper", 3.65), when(voice, "sturdy base", 4.4)]
  const settled = named[4] + 0.45
  const close = Math.max(named[4] + 0.85, seconds - 1.5)
  const shut = close + 0.55
  const lower = Math.max(shut + 0.3, seconds - 0.5)
  const gone = lower + 0.42
  const headOut = seconds - 0.45

  /* the box, top to bottom: `top` is how far the layer's upper face sits above its centre, `closed` its centre when shut */
  const PARTS: Part[] = [
    { name: "Lid", wide: 4.6, deep: 2.2, top: 0.18, closed: -0.04 },
    { name: "Note", wide: 2.3, deep: 1.3, top: 0.05, closed: -0.27 },
    { name: "Fresh bakes", wide: 4.0, deep: 1.95, top: 0.14, closed: -0.44 },
    { name: "Butter paper", wide: 4.25, deep: 2.04, top: 0.02, closed: -0.5 },
    { name: "Sturdy base", wide: 4.4, deep: 2.1, top: 0.35, closed: -0.55 },
  ]

  /* one layout for each stage */
  const L = tall
    ? {
        side: -1,
        /* how far each layer travels, lid to base: close strips above, then a long drop to the base, which runs on to the bottom */
        travel: [2.6, 2.28, 1.96, 1.64, 0],
        /* where on the layer its name is level: how far behind the layer's front edge */
        anchor: [0.3, 0.2, 0.2, 0.2, 1.75],
        back: 1.2,
        el: [24, 60],
        az: [-20, -6],
        far: 14.8,
        aimClosed: [-0.35, 1.59, -0.92] as V3,
        aimOpen: [-1.45, 0.86, -1.98] as V3,
        aimShut: [-0.35, 1.08, -1.49] as V3,
        head: { left: 70, top: 250, size: 92 },
        lines: ["Inside every", "gift box"],
        sub: { left: 70, top: 470 },
        names: { x: 70, size: 36, low: 560, high: 1250 },
        square: 54,
      }
    : {
        side: 1,
        travel: [1.64, 1.23, 0.82, 0.41, 0],
        anchor: [0.3, 0.3, 0.3, 0.3, 0.3],
        back: 0.85,
        el: [22, 44],
        az: [-22, -8],
        far: 9.5,
        aimClosed: [-0.5, -0.4, 0] as V3,
        aimOpen: [-0.1, -0.2, -0.09] as V3,
        aimShut: [-0.5, -0.4, 0] as V3,
        head: { left: 110, top: 250, size: 104 },
        lines: ["Inside", "every", "gift box"],
        sub: { left: 110, top: 610 },
        names: { x: 1530, size: 46, low: 130, high: 860 },
        square: 46,
      }

  /* the camera: one push down onto the box, from oblique to nearly top-down as the layers part, then it holds */
  const push = tween(t, [0, settled], [0.9, 1.15], "out")
  const tilt = tween(t, [named[0] - 0.4, settled], [0, 1], "inOut")
  const el = ((L.el[0] + (L.el[1] - L.el[0]) * tilt) * Math.PI) / 180
  const az = ((L.az[0] + (L.az[1] - L.az[0]) * tilt) * Math.PI) / 180
  const far = (L.far * 1.15) / push
  /* the aim follows the stack: up onto it as it opens, back down onto the shut box, still from above */
  const shutting = tween(t, [close, shut], [0, 1], "inOut")
  const target = L.aimClosed.map((v, n) => {
    const open = v + (L.aimOpen[n] - v) * tilt
    return open + (L.aimShut[n] - open) * shutting
  }) as V3
  const eye: V3 = [target[0] + Math.sin(az) * Math.cos(el) * far, target[1] + Math.sin(el) * far, target[2] + Math.cos(az) * Math.cos(el) * far]

  /* each layer lifts off the one beneath as it is named, up and a little back, so from above each one shows; all close together */
  const lift = (i: number) => Math.min(settle(t, named[i] - 0.15, 14), tween(t, [close, shut], [1, 0], "inOut"))
  const step = (i: number) => L.travel[i]
  const openY = (i: number) => -0.65 + step(i) * 0.9
  const openZ = (i: number) => 0.3 - step(i) * L.back
  const y = (i: number) => PARTS[i].closed + (openY(i) - PARTS[i].closed) * lift(i)
  const z = (i: number) => openZ(i) * lift(i)
  const noteX = L.side * 0.95
  /* the card comes forward as it lifts, so its face is not hidden under the lid */
  const noteZ = () => z(1) + 0.1 + 0.45 * lift(1)

  const arrive = tween(t, [0, 0.6], [0, 1], "out")
  const drop = tween(t, [lower, gone], [0, 1], "in")

  const kraft = mix("#C9A06A", c.bg, 0.25)
  const kraftEdge = mix("#A97F4C", c.bg, 0.2)
  const base = mix("#A97F4C", c.bg, 0.12)
  const baseIn = mix("#8A6438", c.bg, 0.15)
  const tray = mix("#C9A06A", c.bg, 0.6)
  const paper = mix("#F2D49A", "#FFFFFF", 0.3)
  const cream = mix("#FCEBB8", "#FFFFFF", 0.2)
  const cardEdge = mix("#B98E58", c.bg, 0.35)
  const bake = mix("#B87A42", c.bg, 0.15)
  const bakeDeep = mix("#9C6233", c.bg, 0.1)

  /* the square sits on the top of the lid, at the knot */
  const knot = seen([0, y(0) + PARTS[0].top + 0.02, z(0)], eye, target, W, H)

  /* the names: each level with its own layer, joined by a short level line to the layer's near edge */
  const label = (i: number) => Math.min(tween(t, [named[i] + 0.1, named[i] + 0.6], [0, 1], "out"), tween(t, [close - 0.1, close + 0.15], [1, 0], "in"))
  const edge = (i: number) => {
    const part = PARTS[i]
    const x = (L.side * part.wide) / 2 + (i === 1 ? noteX : 0)
    return seen([x, y(i) + part.top, (i === 1 ? noteZ() : z(i)) + part.deep / 2 - L.anchor[i]], eye, target, W, H)
  }
  /* level with the layer, but never closer than one line of type to the name above it */
  const nameYs: number[] = []
  PARTS.forEach((_, i) => {
    const above = nameYs.slice(0, i).filter((_, n) => label(n) > 0)
    const raw = Math.min(L.names.high, Math.max(L.names.low, edge(i).y))
    nameYs[i] = above.length ? Math.max(raw, above[above.length - 1] + L.names.size * 1.6) : raw
  })
  const nameY = (i: number) => nameYs[i]

  const bakes: { x: number; z: number; kind: "bun" | "cookie" }[] = [
    { x: -1.3, z: -0.46, kind: "bun" },
    { x: 0, z: -0.46, kind: "cookie" },
    { x: 1.3, z: -0.46, kind: "bun" },
    { x: -1.3, z: 0.46, kind: "cookie" },
    { x: 0, z: 0.46, kind: "bun" },
    { x: 1.3, z: 0.46, kind: "cookie" },
  ]
  const lid = PARTS[0]
  const note = PARTS[1]
  const sheet = PARTS[3]
  const box = PARTS[4]

  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: arrive, transform: `translateY(${((1 - arrive) * 40 + drop * H * 0.95).toFixed(1)}px)` }}>
        <Space W={W} H={H} eye={eye} target={target}>
          {/* lid, with the string crossing it */}
          <Solid shape="box" size={[lid.wide, 0.36, lid.deep]} position={[0, y(0), z(0)]} colour={kraft} />
          <Solid shape="box" size={[lid.wide + 0.01, 0.06, lid.deep + 0.01]} position={[0, y(0) - 0.15, z(0)]} colour={kraftEdge} />
          <Solid shape="rod" size={[0.05, lid.wide + 0.02]} position={[0, y(0) + lid.top, z(0)]} rotation={[0, 0, 90]} colour={c.accent} />
          <Solid shape="rod" size={[0.05, lid.deep + 0.02]} position={[0, y(0) + lid.top, z(0)]} rotation={[90, 0, 0]} colour={c.accent} />

          {/* the note card: cream face on a thick card edge, one ink rule for the written line */}
          <group position={[noteX, y(1), noteZ()]} rotation={[0, (-6 * Math.PI) / 180, 0]}>
            <Solid shape="box" size={[note.wide, 0.09, note.deep]} position={[0, 0, 0]} colour={cardEdge} />
            <Solid shape="box" size={[note.wide - 0.08, 0.012, note.deep - 0.08]} position={[0, 0.047, 0]} colour={cream} />
            <Solid shape="box" size={[note.wide * 0.58, 0.008, 0.05]} position={[-note.wide * 0.1, 0.056, note.deep * 0.24]} colour={c.text} />
          </group>

          {/* the bakes on their tray */}
          <Solid shape="box" size={[PARTS[2].wide, 0.06, PARTS[2].deep]} position={[0, y(2) - 0.17, z(2)]} colour={tray} />
          {bakes.map((b, n) =>
            b.kind === "bun" ? (
              <Solid key={n} shape="ball" size={[0.42]} position={[b.x, y(2) - 0.12, z(2) + b.z]} scale={[1, 0.62, 1]} colour={bake} />
            ) : (
              <Solid key={n} shape="rod" size={[0.44, 0.16]} position={[b.x, y(2) - 0.06, z(2) + b.z]} colour={bakeDeep} />
            ),
          )}

          {/* butter paper: a translucent warm sheet, larger than the tray, folded down over its front edge */}
          <Solid shape="box" size={[sheet.wide, 0.02, sheet.deep]} position={[0, y(3), z(3)]} colour={paper} opacity={0.72} />
          <Solid shape="box" size={[sheet.wide, 0.3, 0.02]} position={[0, y(3) - 0.15, z(3) + sheet.deep / 2 + 0.01]} colour={paper} opacity={0.8} />

          {/* the sturdy base, an open box */}
          <Solid shape="box" size={[box.wide, 0.7, box.deep]} position={[0, y(4), z(4)]} colour={base} />
          <Solid shape="box" size={[box.wide - 0.24, 0.01, box.deep - 0.24]} position={[0, y(4) + 0.351, z(4)]} colour={baseIn} />
        </Space>
      </div>

      {/* leader lines: level, short, from the name to the layer's near edge */}
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        {PARTS.map((part, i) => {
          const p = label(i)
          if (p <= 0) return null
          const from = edge(i)
          const at = nameY(i)
          const end = L.side > 0 ? L.names.x - 18 : L.names.x + textEnd(part.name, L.names.size) + 18
          const start = L.side > 0 ? Math.min(from.x + 12, end - 24) : Math.max(from.x - 12, end + 24)
          return <line key={part.name} x1={start} y1={at} x2={start + (end - start) * p} y2={at} stroke={c.text} strokeOpacity={0.6} strokeWidth={tall ? 4 : 3} strokeLinecap="round" />
        })}
      </svg>

      {/* names */}
      {PARTS.map((part, i) => {
        const p = label(i)
        if (p <= 0) return null
        return (
          <div key={part.name} style={{ position: "absolute", left: L.names.x, top: nameY(i) - L.names.size * 0.62, fontFamily: look.display, fontSize: L.names.size, fontWeight: 500, letterSpacing: look.tracking, lineHeight: 1.2, color: c.text, whiteSpace: "nowrap", ...blurIn(p, 5) }}>
            {part.name}
          </div>
        )
      })}

      {/* the headline */}
      {L.lines.map((line, n) => (
        <div key={line} style={{ position: "absolute", left: L.head.left, top: L.head.top + n * L.head.size * 1.08, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.08, color: c.text, whiteSpace: "nowrap" }}>
          <Rise p={between(t, ask + n * 0.14, headOut, 0.6, 0.3)}>
            {n === 0 ? (
              <>
                <span style={{ color: c.accent }}>Inside</span>
                {line.slice("Inside".length)}
              </>
            ) : (
              line
            )}
          </Rise>
        </div>
      ))}
      <div style={{ position: "absolute", left: L.sub.left, top: L.sub.top, ...blurIn(between(t, 0.9, headOut, 0.5, 0.3), 5) }}>
        <Label c={c} size={tall ? 28 : 26}>Sample bakery</Label>
      </div>

      {/* the motif: the knot of the string; it holds its place while the box is lowered away */}
      <div
        style={{
          position: "absolute",
          left: knot.x - L.square / 2,
          top: knot.y - L.square / 2 + (1 - arrive) * 40,
          width: L.square,
          height: L.square,
          background: c.accent,
          opacity: tween(t, [0.05, 0.45], [0, 1], "out"),
        }}
      />
    </>
  )
}

/** A rough width of a name set in the display face, for where its leader line ends. */
function textEnd(text: string, size: number) {
  return text.length * size * 0.52
}
