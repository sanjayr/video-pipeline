import React from "react"

import { along, between, blurIn, Cursor, Label, link, mix, morph, Rise, settle, stations, tween, when, type SceneProps } from "../../src/kit"

/**
 * s02 "Order to doorstep" (7.1 seconds).
 *
 * The motif is the blue square, where s01 left it. It drops into a close-up of an order card and widens into the
 * card's "Order" button; a cursor presses it. The camera pulls back to show the whole journey and the button folds
 * back into the square, which sets off along one thick blue line: the oven's buns rise as it passes Bake, the lid
 * drops onto the kraft box at Pack, the door opens at Deliver and the square comes to rest on the doorstep in front
 * of it (tall: the camera climbs the column with the square, and the line runs on down a kraft path to the bottom
 * edge). The step being spoken is its own station name, darkened. Then the line runs out behind the square, the
 * stations sink into the ground and the square rests alone on the doorstep for s03.
 */

type P = { x: number; y: number }
type Rect = { left: number; top: number; width: number; height: number; radius?: number; colour?: string }

const STEPS = ["Order", "Bake", "Pack", "Deliver"]

export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const look = c.look

  /* the moments of the scene */
  const press = Math.max(1.5, when(voice, "order online", 1.8))
  const fold = press + 0.15
  const set = press + 0.7
  const bake = Math.max(set + 0.55, when(voice, "bake it", 3.25))
  const pack = Math.max(bake + 0.5, when(voice, "pack it", 3.95))
  const deliver = Math.max(pack + 0.7, when(voice, "deliver it", 5.35))
  const home = Math.min(deliver + 0.85, seconds - 0.9)
  const leave = seconds - 0.8
  const arrive = [set, bake, pack, deliver]

  /* one layout for each stage: the stations, the size of each drawing, the doorstep at the end */
  /* the tall stage is one long column the camera climbs, following the square: Deliver ends at y 1050 on screen */
  const L = tall
    ? {
        frame: { left: 100, top: 700, width: 0, height: 1320 },
        way: "down" as const,
        box: (p: P) => ({ left: 150, top: p.y - 210, size: 420 }),
        end: [{ x: 100, y: 2200 }, { x: 360, y: 2200 }] as P[],
        rest: { x: 360, y: 2200 },
        path: { left: 178, width: 364, top: 2230, bottom: 3000 },
        name: (p: P) => ({ left: 620, top: p.y - 36, align: "left" as const, width: 390 }),
        nameSize: 56,
        square: 72,
        line: 16,
        ring: 28,
        zoom: 1.7,
        focus: { x: 540, y: 860 },
        label: { left: 70, top: 250 },
        head: { left: 70, top: 300, size: 92 },
        headTo: 0,
        start: { x: 540, y: 760 },
        track: [0, 0, 0, 0],
        follow: { anchor: 900, most: 970 },
      }
    : {
        frame: { left: 300, top: 780, width: 1360, height: 0 },
        way: "across" as const,
        box: (p: P) => ({ left: p.x - 200, top: 330, size: 400 }),
        end: [] as P[],
        rest: { x: 1660, y: 700 },
        path: null as null | { left: number; width: number; top: number; bottom: number },
        name: (p: P) => ({ left: p.x - 200, top: 808, align: "center" as const, width: 400 }),
        nameSize: 56,
        square: 84,
        line: 14,
        ring: 24,
        zoom: 1.75,
        focus: { x: 1360, y: 560 },
        label: { left: 110, top: 104 },
        head: { left: 110, top: 150, size: 104 },
        headTo: 1,
        start: { x: 1010, y: 470 },
        track: [26, -26, 0, 0],
        follow: null as null | { anchor: number; most: number },
      }

  const places = stations(STEPS.length, L.frame, L.way)
  const route = [...places, ...L.end]
  const path = link(route)
  const boxes = places.map((p) => L.box(p))
  /* tall: the line runs on from the doorstep down the front path to the bottom edge */
  const runOn = L.path ? `M ${L.rest.x} ${L.rest.y} L ${L.rest.x} ${L.path.bottom}` : ""

  /* the lengths of the line, so the blue line ends exactly where the square is */
  const legs = route.slice(1).map((p, n) => Math.hypot(p.x - route[n].x, p.y - route[n].y))
  const total = legs.reduce((a, b) => a + b, 0)
  const sofar = (n: number) => legs.slice(0, n).reduce((a, b) => a + b, 0)
  const windows: [number, number][] = [
    [set, bake],
    [bake + 0.08, pack],
    [pack + 0.08, deliver],
    ...(tall ? ([[deliver + 0.05, deliver + 0.5], [deliver + 0.5, home]] as [number, number][]) : []),
  ]
  const travelled = windows.reduce((d, [a, b], n) => d + legs[n] * tween(t, [a, b], [0, 1], "inOut"), 0)
  const share = travelled / total
  const onLine = along(path, share)

  /* the camera: close on the order card, a pull back to the whole journey, then a slow track the way the square goes */
  const back = tween(t, [press + 0.1, press + 1.0], [0, 1], "inOut")
  const z = L.zoom + (1 - L.zoom) * back
  const card = boxes[0]
  const cardMid = { x: card.left + card.size / 2, y: card.top + card.size / 2 }
  const ride = tween(t, [set, leave], [0, 1], "inOut")
  const climb = L.follow ? -Math.min(L.follow.most, Math.max(0, (t >= set ? onLine.y : places[0].y) - L.follow.anchor)) : L.track[2] + (L.track[3] - L.track[2]) * ride
  const tx = (L.focus.x - L.zoom * cardMid.x) * (1 - back) + (L.track[0] + (L.track[1] - L.track[0]) * ride) * back
  const ty = (L.focus.y - L.zoom * cardMid.y) * (1 - back) + climb * back
  const tx0 = L.focus.x - L.zoom * cardMid.x
  const ty0 = L.focus.y - L.zoom * cardMid.y

  /* the colours of the things, quiet mixes as in s01 */
  const kraft = mix("#C9A06A", c.bg, 0.25)
  const kraftEdge = mix("#A97F4C", c.bg, 0.2)
  const bakeTone = mix("#B87A42", c.bg, 0.15)
  const tray = mix("#8A6438", c.bg, 0.2)
  const oven = mix(c.text, c.bg, 0.12)
  const ovenTop = mix(c.text, c.bg, 0.32)
  const doorTone = mix(c.text, c.bg, 0.45)
  const frameTone = mix(c.text, c.bg, 0.15)
  const stepTone = mix(c.text, c.bg, 0.62)
  const inside = mix(c.text, "#000000", 0.25)
  const track = mix(c.bg, c.text, 0.14)

  /* each station rises out of the ground during the pull back, and sinks again at the end */
  const up = (n: number) => Math.min(n === 0 ? 1 : settle(t, tall ? 0.2 + n * 0.12 : press + 0.35 + n * 0.16, 16), tween(t, [leave + n * 0.06, leave + 0.32 + n * 0.06], [1, 0], "in"))
  const got = (n: number) => tween(t, [arrive[n] - 0.05, arrive[n] + 0.45], [0, 1], "out")
  const reached = (n: number) => t >= arrive[n] - 0.05
  const now = STEPS.reduce((last, _, n) => (reached(n) ? n : last), 0)
  const lineGone = tween(t, [leave, leave + 0.45], [0, 1], "in")

  /* the button: the square drops into the card and widens, is pressed, then folds back into the square on the line */
  const k = card.size / 300
  const button: Rect = { left: card.left + 24 * k, top: card.top + 212 * k, width: 252 * k, height: 64 * k, radius: 14 * k, colour: c.accent }
  const fromScreen = { x: (L.start.x - tx0) / L.zoom, y: (L.start.y - ty0) / L.zoom }
  const s0 = L.square / L.zoom
  const dropped: Rect = { left: fromScreen.x - s0 / 2, top: fromScreen.y - s0 / 2, width: s0, height: s0, radius: 0, colour: c.accent }
  const sq = L.square
  const onStation: Rect = { left: places[0].x - sq / 2, top: places[0].y - sq / 2, width: sq, height: sq, radius: 0, colour: c.accent }
  const pressed = tween(t, [press, press + 0.08], [0, 1], "out") * tween(t, [press + 0.08, press + 0.28], [1, 0], "inOut")
  const grow = settle(t, 0.15, 14)
  const shrink = tween(t, [fold, set], [0, 1], "inOut")
  const hop = tween(t, [deliver + 0.1, home], [0, 1], "inOut")
  let squareStyle: React.CSSProperties
  if (t < fold) squareStyle = morph(grow, dropped, button)
  else if (t < set) squareStyle = morph(shrink, button, onStation)
  else {
    const at = tall ? onLine : { x: onLine.x, y: onLine.y + (L.rest.y - onLine.y) * hop }
    squareStyle = { position: "absolute", left: at.x - sq / 2, top: at.y - sq / 2, width: sq, height: sq, background: c.accent }
  }
  const buttonWords = Math.min(tween(grow, [0.7, 1], [0, 1], "out"), tween(t, [fold, fold + 0.15], [1, 0], "in"))

  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${z.toFixed(4)})`, transformOrigin: "0 0" }}>
        <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <defs>
            {boxes.map((b, n) => (
              <clipPath key={n} id={`rise-${n}`}>
                <rect x={b.left - 40} y={b.top - 200} width={b.size + 80} height={b.size + 200 - 2} />
              </clipPath>
            ))}
          </defs>

          {/* tall: the front path, a solid kraft strip from the doorstep to the bottom edge, rising with the door */}
          {L.path ? <rect x={L.path.left} y={L.path.top} width={L.path.width} height={(L.path.bottom - L.path.top) * Math.min(up(3), 1 - lineGone)} fill={kraft} /> : null}

          {/* the drawings, each rising from its own ground line */}
          {boxes.map((b, n) => {
            const p = up(n)
            if (p <= 0 || n === 0) return null
            const s = b.size / 300
            return (
              <g key={n} clipPath={`url(#rise-${n})`}>
                <g transform={`translate(${b.left} ${b.top + (1 - p) * b.size}) scale(${s})`}>
                  {n === 1 ? <Oven r={got(1)} oven={oven} top={ovenTop} bake={bakeTone} tray={tray} glass={mix(c.text, "#B87A42", 0.2 + 0.45 * got(1))} /> : null}
                  {n === 2 ? <Box r={got(2)} kraft={kraft} edge={kraftEdge} bake={bakeTone} string={c.accent} /> : null}
                  {n === 3 ? <Door r={got(3)} door={doorTone} frame={frameTone} step={stepTone} inside={inside} knob={kraft} /> : null}
                </g>
              </g>
            )
          })}

          {/* the route ahead, then the blue line drawn up to the square (tall: running on down the path once it lands) */}
          <path d={path} fill="none" stroke={track} strokeWidth={L.line * 0.6} strokeLinecap="round" strokeLinejoin="round" opacity={tween(t, [press + 0.3, press + 0.8], [0, 1]) * (1 - lineGone)} />
          {share > 0 ? (
            <path d={path} fill="none" stroke={c.accent} strokeWidth={L.line} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={`${(share * (1 - lineGone)).toFixed(4)} 2`} strokeDashoffset={-(share * lineGone)} />
          ) : null}
          {runOn ? (
            <path d={runOn} fill="none" stroke={c.accent} strokeWidth={L.line} strokeLinecap="butt" pathLength={1} strokeDasharray={`${(tween(t, [home - 0.1, home + 0.4], [0, 1], "out") * (1 - lineGone)).toFixed(4)} 2`} />
          ) : null}

          {/* the stations: rings on the line that fill as the square arrives */}
          {places.map((p, n) => {
            const show = Math.min(tween(t, [press + 0.3 + n * 0.12, press + 0.7 + n * 0.12], [0, 1], "out"), 1 - lineGone)
            const full = reached(n) ? got(n) : 0
            return (
              <g key={n} opacity={show}>
                <circle cx={p.x} cy={p.y} r={L.ring + 6 * full} fill={c.bg} stroke={full ? c.accent : c.muted} strokeWidth={6} />
                <circle cx={p.x} cy={p.y} r={14 * full} fill={c.accent} />
              </g>
            )
          })}
        </svg>

        {/* the order card: a small product screen, white, with the real word on its button */}
        <div style={{ position: "absolute", left: card.left, top: card.top, width: card.size, height: card.size, opacity: tween(t, [leave, leave + 0.3], [1, 0], "in"), transform: `translateY(${(tween(t, [leave, leave + 0.3], [0, 1], "in") * 40).toFixed(1)}px)` }}>
          <svg width={card.size} height={card.size} viewBox="0 0 300 300" style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
            <rect x={0} y={0} width={300} height={300} rx={20} fill={c.card} stroke={c.line} strokeWidth={2.5} />
            <rect x={24} y={24} width={252} height={118} rx={12} fill={mix("#C9A06A", "#FFFFFF", 0.72)} />
            <rect x={98} y={66} width={104} height={62} fill={kraft} />
            <rect x={92} y={52} width={116} height={20} fill={kraftEdge} />
            <rect x={146} y={52} width={8} height={76} fill={c.accent} />
            <rect x={98} y={94} width={104} height={7} fill={c.accent} />
          </svg>
          <div style={{ position: "absolute", left: 24 * k, top: 156 * k, fontFamily: look.display, fontSize: 30 * k, fontWeight: 600, letterSpacing: look.tracking, color: c.cardText, whiteSpace: "nowrap" }}>Gift box</div>
          <div style={{ position: "absolute", left: 24 * k, top: 212 * k, width: 252 * k, height: 64 * k, borderRadius: 14 * k, boxSizing: "border-box", border: `${3 * k}px solid ${c.accent}`, opacity: tween(t, [fold + 0.1, fold + 0.45], [0, 1], "out") }} />
        </div>

        {/* station names, each beside its own station */}
        {places.map((p, n) => {
          const at = L.name(p)
          const show = Math.min(tween(t, [press + 0.45 + n * 0.12, press + 0.95 + n * 0.12], [0, 1], "out"), tween(t, [leave, leave + 0.3], [1, 0], "in"))
          if (show <= 0) return null
          return (
            <div key={n} style={{ position: "absolute", left: at.left, top: at.top, width: at.width, textAlign: at.align, fontFamily: look.display, fontSize: L.nameSize, fontWeight: 500, letterSpacing: look.tracking, lineHeight: 1.15, color: n === now && t >= set ? c.text : c.muted, whiteSpace: "nowrap", ...blurIn(show, 5) }}>
              {STEPS[n]}
            </div>
          )
        })}

        {/* the motif */}
        <div style={{ ...squareStyle, opacity: tween(t, [0, 0.12], [0.6, 1]), transform: `scale(${(1 - 0.05 * pressed).toFixed(4)})`, display: "grid", placeItems: "center" }}>
          {buttonWords > 0 ? <span style={{ opacity: buttonWords, fontFamily: look.text, fontSize: 30 * k, fontWeight: 600, color: c.bg, whiteSpace: "nowrap" }}>Order</span> : null}
        </div>

        <div style={{ opacity: tween(t, [press + 0.25, press + 0.55], [1, 0], "in") }}>
        <Cursor
          t={t}
          size={44 / L.zoom}
          stops={[
            { at: press - 0.75, x: button.left + button.width * 0.62 + 140 / L.zoom, y: button.top + button.height * 0.6 + 120 / L.zoom },
            { at: press, x: button.left + button.width * 0.62, y: button.top + button.height * 0.6, click: true },
            { at: press + 0.6, x: button.left + button.width * 0.62 + 120, y: button.top + button.height * 0.6 + 140 },
          ]}
        />
        </div>
      </div>

      {/* type: the claim, the only headline; the step being spoken is its station name, darkened. On the tall stage
          both leave as the camera begins to climb the column. */}
      <div style={{ position: "absolute", left: L.label.left, top: L.label.top, ...blurIn(between(t, 0.3, L.headTo ? leave + 0.2 : set + 0.25, 0.5, 0.3), 5) }}>
        <Label c={c} size={tall ? 28 : 26}>From order to doorstep</Label>
      </div>
      <div style={{ position: "absolute", left: L.head.left, top: L.head.top, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.1, color: c.text, whiteSpace: "nowrap" }}>
        <Rise p={between(t, 0.15, L.headTo ? leave + 0.2 : set + 0.2, 0.6, 0.22)}>
          How it <span style={{ color: c.accent }}>reaches you</span>
        </Rise>
      </div>
    </>
  )
}

/** An oven in a 300 box: dark body, two knobs, a window whose buns rise as the square passes. */
function Oven({ r, oven, top, bake, tray, glass }: { r: number; oven: string; top: string; bake: string; tray: string; glass: string }) {
  return (
    <>
      <rect x={20} y={30} width={260} height={262} rx={18} fill={oven} />
      <rect x={20} y={30} width={260} height={52} rx={18} fill={top} />
      <rect x={20} y={64} width={260} height={18} fill={top} />
      <circle cx={62} cy={56} r={12} fill={oven} />
      <circle cx={102} cy={56} r={12} fill={oven} />
      <rect x={168} y={50} width={88} height={12} rx={6} fill={oven} />
      <rect x={44} y={104} width={212} height={160} rx={14} fill={glass} />
      <rect x={62} y={226} width={176} height={12} rx={4} fill={tray} />
      {[98, 150, 202].map((x, n) => {
        const h = 16 + 22 * Math.max(0, Math.min(1, r * 1.3 - n * 0.15))
        return <ellipse key={x} cx={x} cy={226 - h * 0.55} rx={24} ry={h * 0.6} fill={bake} />
      })}
    </>
  )
}

/** A kraft gift box in a 300 box: open with bakes showing, then the lid drops on and the string draws round it. */
function Box({ r, kraft, edge, bake, string }: { r: number; kraft: string; edge: string; bake: string; string: string }) {
  const lid = (1 - r) * 64
  return (
    <>
      {[100, 150, 200].map((x) => (
        <ellipse key={x} cx={x} cy={128} rx={26} ry={20} fill={bake} />
      ))}
      <rect x={34} y={128} width={232} height={164} fill={kraft} />
      <rect x={34} y={128} width={232} height={14} fill={edge} opacity={0.6} />
      <rect x={26} y={92 - lid} width={248} height={52} fill={edge} opacity={tween(r, [0, 0.2], [0.85, 1])} />
      <rect x={146} y={92} width={10} height={200 * r} fill={string} />
      <rect x={34} y={206} width={232 * r} height={10} fill={string} />
    </>
  )
}

/** A front door in a 300 box, on its step: the door swings open when the square arrives. */
function Door({ r, door, frame, step, inside, knob }: { r: number; door: string; frame: string; step: string; inside: string; knob: string }) {
  const open = 1 - 0.72 * r
  return (
    <>
      <rect x={62} y={8} width={176} height={266} fill={frame} />
      <rect x={78} y={24} width={144} height={250} fill={inside} />
      <rect x={78} y={24} width={144 * open} height={250} fill={door} />
      <rect x={92 * 1} y={44} width={Math.max(0, 116 * open - 28)} height={72} fill={frame} opacity={0.35} />
      <circle cx={78 + 144 * open - 20 * open} cy={160} r={8} fill={knob} opacity={open > 0.45 ? 1 : 0} />
      <rect x={20} y={270} width={260} height={30} fill={step} />
    </>
  )
}
