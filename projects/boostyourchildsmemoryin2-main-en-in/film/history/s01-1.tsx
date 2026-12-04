import React from "react"

import { appear, between, Camera, mix, onBeat, tween, when, type SceneProps } from "../../src/kit"
import { Dot, lerp, Lines, OpenBook, R0, rowEnd, SKIN, SKY } from "./shared"

/**
 * s01, "The forgetting worry".
 *
 * The motif is the memory: one coral dot sitting on the spine of a closed book. The book unfolds from it into a
 * large open book with a child bent over it; its rows of words each hold a small memory dot. On "forget" the dots
 * lift off one by one and thin out toward the edges of the frame, and the rows they leave behind are wiped; last of
 * all the big dot itself drifts away. On "What if remembering" every dot glides home, the rows are written again,
 * the child looks up and smiles, and the small dots are gathered into the big one. The book folds back into the
 * spine and the dot is left alone at the centre, held.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)

  /* the moments of the scene */
  const unfold = 0.2
  const write = 0.75
  const lift = on(1.5)
  const worry = when(voice, "many parents", 3.0)
  const hope = when(voice, "what if remembering", 5.2)
  const back = hope + 0.45
  const smile = back + 1.3
  const gather = on(8.1)
  const leave = seconds - 0.8
  const gone = seconds - 0.3

  /* one layout for each stage */
  const L = tall
    ? {
        head: { left: 70, top: 250, size: 104 },
        book: { x: 70, y: 1010, w: 940, h: 640 },
        kid: { cx: 540, top: 640, s: 1.05 },
        table: { left: 0, top: 1560, width: W, height: H - 1560 },
        drift: [[120, 560], [980, 620], [300, 590], [820, 560], [60, 800], [1020, 860], [640, 540]],
        edge: { x: 900, y: 520 },
        origin: "50% 62%",
      }
    : {
        head: { left: 110, top: 300, size: 112 },
        book: { x: 720, y: 440, w: 1090, h: 470 },
        kid: { cx: 1265, top: 180, s: 0.9 },
        table: { left: 600, top: 860, width: W - 600, height: H - 860 },
        drift: [[880, 300], [1780, 420], [1060, 250], [1580, 290], [760, 430], [1870, 600], [1250, 160]],
        edge: { x: 1700, y: 300 },
        origin: "62% 60%",
      }
  const B = L.book

  /* the small memories, each on its own row */
  const MEM: [number, number][] = [[0, 0], [1, 1], [0, 2], [1, 2], [0, 3], [1, 4], [0, 4]]
  const away = (i: number) => tween(t, [lift + i * 0.24, lift + i * 0.24 + 1.7], [0, 1], "inOut") * (1 - tween(t, [back + i * 0.07, back + 0.8 + i * 0.07], [0, 1], "inOut"))
  const drawn = (side: number, n: number) => {
    const i = MEM.findIndex(([s, r]) => s === side && r === n)
    const first = tween(t, [write + (side * 5 + n) * 0.06, write + 0.5 + (side * 5 + n) * 0.06], [0, 1], "out")
    return first * (1 - (i >= 0 ? 0.88 * away(i) : 0)) * (1 - tween(t, [leave, leave + 0.35], [0, 1], "in"))
  }

  /* the big dot: on the spine, drifts away last, comes home, gathers the rest, ends at the centre */
  const spine = { x: B.x + B.w / 2, y: B.y + B.h * 0.08 - R0 - 6 }
  const hf = tween(t, [worry, worry + 2.0], [0, 1], "inOut") * (1 - tween(t, [back + 0.15, back + 1.0], [0, 1], "inOut"))
  const held = tween(t, [gather, gather + 0.9], [0, 1], "out")
  const end = tween(t, [leave, gone], [0, 1], "inOut")
  const hx = lerp(spine.x, L.edge.x, hf)
  const hy = lerp(spine.y, L.edge.y, hf)
  const hr = R0 + 4 - 12 * hf + 10 * held
  /* the camera's push, worked out here so the dot can leave the camera and land exactly at the centre */
  const k = 1 + 0.05 * tween(t, [0.3, leave], [0, 1], "inOut")
  const ox = W * (tall ? 0.5 : 0.62)
  const oy = H * (tall ? 0.62 : 0.6)
  const sx = lerp(ox + (hx - ox) * k, W / 2, end)
  const sy = lerp(oy + (hy - oy) * k, H / 2, end)
  const sr = lerp(hr * k, R0, end)

  const open = tween(t, [unfold, unfold + 0.75], [0, 1], "out") * (1 - tween(t, [leave, gone], [0, 1], "in"))
  const kidUp = tween(t, [0.6, 1.3], [0, 1], "out") * (1 - tween(t, [leave, gone - 0.1], [0, 1], "in"))
  const look = tween(t, [smile, smile + 0.6], [0, 1], "inOut")
  const table = tween(t, [0.1, 0.8], [0, 1], "out") * (1 - tween(t, [leave + 0.1, gone], [0, 1], "in"))

  const underline = tween(t, [smile + 0.3, smile + 0.9], [0, 1], "out")
  const head1 = (n: number) => between(t, 0.35 + n * 0.18, hope + 0.05)
  const head2 = (n: number) => between(t, hope + 0.3 + n * 0.18, leave + 0.25)

  return (
    <>
      <Lines c={c} left={L.head.left} top={L.head.top} size={L.head.size} p={head1} lines={["Study hard,", <>still <span style={{ color: c.accent }}>forget?</span></>]} />
      <Lines
        c={c}
        left={L.head.left}
        top={L.head.top}
        size={L.head.size}
        p={head2}
        lines={[
          "Remembering",
          <>
            can be{" "}
            <span style={{ background: `linear-gradient(${c.accent}, ${c.accent}) no-repeat 0 92% / ${(underline * 100).toFixed(1)}% 9px` }}>easier</span>
          </>,
        ]}
      />

      <Camera t={t} seconds={seconds} W={W} H={H} from={0.3} to={leave} amount={0.05} origin={L.origin}>
        <div style={{ position: "absolute", ...L.table, background: mix(c.bg, c.text, 0.11), borderTopLeftRadius: tall ? 0 : 40, transform: `scaleY(${table})`, transformOrigin: "50% 100%" }} />

        <div style={{ position: "absolute", left: L.kid.cx - 180 * L.kid.s, top: L.kid.top, width: 360 * L.kid.s, height: 420 * L.kid.s, transform: `translate3d(0, ${((1 - kidUp) * 260).toFixed(1)}px, 0)`, opacity: kidUp > 0 ? 1 : 0 }}>
          <svg width={360 * L.kid.s} height={420 * L.kid.s} viewBox="0 0 360 420">
            <path d="M 20 420 L 20 330 Q 20 262 96 258 L 264 258 Q 340 262 340 330 L 340 420 Z" fill={SKY} />
            <path d="M 150 258 Q 180 296 210 258 Z" fill={mix(SKY, c.text, 0.25)} />
            <rect x={156} y={210} width={48} height={56} fill={SKIN} />
            <g transform={`rotate(${(-7 * (1 - look) + 3 * look).toFixed(2)} 180 230) translate(0 ${(14 * (1 - look)).toFixed(1)})`}>
              <circle cx={84} cy={150} r={20} fill={SKIN} />
              <circle cx={276} cy={150} r={20} fill={SKIN} />
              <ellipse cx={180} cy={140} rx={96} ry={104} fill={SKIN} />
              <path d="M 82 132 Q 74 32 180 30 Q 290 30 280 136 Q 262 84 210 78 Q 150 96 100 90 Q 86 106 82 132 Z" fill={c.text} />
              {[140, 220].map((x) =>
                look < 0.5 ? (
                  <path key={x} d={`M ${x - 15} ${160} Q ${x} ${166} ${x + 15} ${160}`} stroke={c.text} strokeWidth={7} strokeLinecap="round" fill="none" />
                ) : (
                  <path key={x} d={`M ${x - 15} ${158} Q ${x} ${144} ${x + 15} ${158}`} stroke={c.text} strokeWidth={7} strokeLinecap="round" fill="none" />
                ),
              )}
              <path d={`M 150 ${196} Q 180 ${196 + 22 * look} 210 ${196}`} stroke={c.text} strokeWidth={7} strokeLinecap="round" fill="none" />
            </g>
          </svg>
        </div>

        <OpenBook c={c} x={B.x} y={B.y} w={B.w} h={B.h} open={open} row={drawn} />

        {MEM.map(([side, n], i) => {
          const from = rowEnd(B.x, B.y, B.w, B.h, side, n)
          const [tx, ty] = L.drift[i]
          const f = away(i)
          const born = appear(t, write + 0.5 + i * 0.07, 0.4)
          const g = tween(t, [gather + i * 0.06, gather + 0.55 + i * 0.06], [0, 1], "inOut")
          const x = lerp(lerp(from.x, tx, f), hx, g)
          const y = lerp(from.y + (ty - from.y) * Math.sin((f * Math.PI) / 2), hy, g)
          const r = (18 - 5 * f) * born * (1 - g) * (1 - tween(t, [leave, leave + 0.3], [0, 1], "in"))
          return <Dot key={i} x={x} y={y} r={r} colour={c.accent} opacity={1 - 0.45 * f} />
        })}

      </Camera>
      <Dot x={sx} y={sy} r={sr * appear(t, 0, 0.35)} colour={c.accent} opacity={1 - 0.45 * hf} />
    </>
  )
}
