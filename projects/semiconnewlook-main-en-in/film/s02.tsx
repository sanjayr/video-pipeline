import React from "react"

import { alpha, appear, between, blurIn, Camera, Label, mix, onBeat, Rise, settle, tween, type, when, type Colours, type SceneProps } from "../../src/kit"

/**
 * s02, "The weak link" (editorial look, 8.7 seconds): a top-down supply line feeding a fab.
 *
 * The motif is the solid accent block. It opens large in the middle of the paper and contracts to the size of one
 * wafer carrier; the line builds outwards from it, carriers arriving one by one, with one empty place left open.
 * The line steps forward on the beats, the block riding beside its empty place, until the gap reaches the fab and
 * output stops. On "stalls" the block slides into the gap, the line holds, and then everything folds away towards
 * it: the scene ends on the accent carrier alone.
 */

type Kind = "wafer" | "machine"

/** One carrier seen from above: a solid tray with a wafer (or a machine module) in it, and its two handles. */
const Carrier: React.FC<{ x: number; y: number; w: number; h: number; fill: string; inner: string; kind: Kind; s?: number; tall: boolean }> = ({ x, y, w, h, fill, inner, kind, s = 1, tall }) => {
  if (s <= 0.001) return null
  const r = Math.min(w, h) * 0.36
  const lip = Math.min(w, h) * 0.12
  return (
    <g transform={`translate(${x} ${y}) scale(${s.toFixed(4)})`}>
      {/* handles at the two ends, across the direction of travel */}
      {tall ? (
        <>
          <rect x={-w / 2 - lip * 0.5} y={-h * 0.28} width={lip} height={h * 0.56} rx={3} fill={fill} />
          <rect x={w / 2 - lip * 0.5} y={-h * 0.28} width={lip} height={h * 0.56} rx={3} fill={fill} />
        </>
      ) : (
        <>
          <rect x={-w * 0.28} y={-h / 2 - lip * 0.5} width={w * 0.56} height={lip} rx={3} fill={fill} />
          <rect x={-w * 0.28} y={h / 2 - lip * 0.5} width={w * 0.56} height={lip} rx={3} fill={fill} />
        </>
      )}
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={10} fill={fill} />
      {kind === "wafer" ? (
        <>
          <circle cx={0} cy={0} r={r} fill={inner} />
          {/* the die grid on the wafer */}
          {[-0.5, 0, 0.5].map((k) => (
            <g key={k}>
              <line x1={k * r} y1={-Math.sqrt(1 - k * k) * r * 0.86} x2={k * r} y2={Math.sqrt(1 - k * k) * r * 0.86} stroke={alpha(fill, 0.32)} strokeWidth={2} />
              <line y1={k * r} x1={-Math.sqrt(1 - k * k) * r * 0.86} y2={k * r} x2={Math.sqrt(1 - k * k) * r * 0.86} stroke={alpha(fill, 0.32)} strokeWidth={2} />
            </g>
          ))}
          {/* the notch */}
          <rect x={-5} y={r - 9} width={10} height={9} fill={fill} />
        </>
      ) : (
        <>
          <rect x={-r * 0.78} y={-r * 0.78} width={r * 1.56} height={r * 1.56} rx={6} fill={inner} />
          <rect x={-r * 0.36} y={-r * 0.36} width={r * 0.72} height={r * 0.72} rx={3} fill={alpha(fill, 0.55)} />
          {[-0.5, 0, 0.5].map((k) => (
            <g key={k} fill={inner}>
              <rect x={k * r * 1.1 - 3} y={-r * 1.08} width={6} height={r * 0.22} />
              <rect x={k * r * 1.1 - 3} y={r * 0.86} width={6} height={r * 0.22} />
              <rect y={k * r * 1.1 - 3} x={-r * 1.08} height={6} width={r * 0.22} />
              <rect y={k * r * 1.1 - 3} x={r * 0.86} height={6} width={r * 0.22} />
            </g>
          ))}
        </>
      )}
    </g>
  )
}

/** A headline line by line, each line rising through its own mask. */
const Head: React.FC<{ c: Colours; left: number; top: number; size: number; p: number; lines: React.ReactNode[] }> = ({ c, left, top, size, p, lines }) => (
  <div style={{ position: "absolute", left, top, fontFamily: c.look.display, fontSize: size, fontWeight: c.look.weight, letterSpacing: c.look.tracking, lineHeight: 1.08, color: c.text, whiteSpace: "nowrap" }}>
    {lines.map((line, n) => (
      <div key={n}>
        <Rise p={Math.max(0, Math.min(1, p * (1 + n * 0.25) - n * 0.25))}>{line}</Rise>
      </div>
    ))}
  </div>
)

export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const sz = type(tall)
  const A = (word: string) => <span style={{ color: c.accent }}>{word}</span>

  /* the moments of the scene */
  const shrink = 0.12
  const build = 0.45
  const gapShown = when(voice, "suppliers", 2.2)
  const second = when(voice, "machines", 3.38)
  const machines = second
  const materials = when(voice, "materials", 4.08)
  const allSteps = [on(3.49), on(4.43), on(5.37), on(6.3)]
  const steps = tall ? allSteps.slice(1) : allSteps
  const stall = when(voice, "or production", 7.1)
  const fill = when(voice, "stalls", 7.58) + 0.12
  const leave = seconds - 0.62

  /* one layout for each stage: the line runs across the wide stage and up the tall one */
  const L = tall
    ? {
        mouth: 930,
        cross: 470,
        band: 360,
        along: 180,
        across: 280,
        pitch: 230,
        lane: 390,
        gapAt: 3,
        fab: { left: 70, top: 580, width: 940, height: 350 },
        dies: { cols: 6, rows: 2, size: 64, gap: 20, top: 130 },
        fabLabel: { left: 120, top: 616 },
        head: { left: 70, top: 300, size: sz.display },
        eyebrow: { left: 70, top: 250 },
        lines: {
          a: ["The " as React.ReactNode, A("weak"), " link"],
          b: [["Materials must"], ["arrive on ", A("time")]],
          c: [["Gaps can ", A("stall")], ["production"]],
        },
        tags: [
          { at: machines, text: "Machines", left: 70, top: 1010 },
          { at: materials, text: "Materials", left: 70, top: 1150 },
        ],
        source: null as null | { left: number; top: number },
        stalled: { left: 120, top: 870 },
        origin: "50% 52%",
      }
    : {
        mouth: 1530,
        cross: 610,
        band: 210,
        along: 172,
        across: 144,
        pitch: 222,
        lane: 222,
        gapAt: 4,
        fab: { left: 1530, top: 360, width: 280, height: 500 },
        dies: { cols: 3, rows: 4, size: 52, gap: 16, top: 130 },
        fabLabel: { left: 1566, top: 394 },
        head: { left: 110, top: 150, size: sz.display },
        eyebrow: { left: 110, top: 104 },
        lines: {
          a: ["The " as React.ReactNode, A("weak"), " link"],
          b: [["Materials must arrive on ", A("time")]],
          c: [["Gaps can ", A("stall"), " production"]],
        },
        tags: [] as { at: number; text: string; left: number; top: number }[],
        source: { left: 110, top: 726 },
        stalled: { left: 1530, top: 878 },
        origin: "76% 56%",
      }

  /* positions along the line: s is the distance upstream from the fab's mouth, lat the distance off the line */
  const at = (s: number, lat = 0) => (tall ? { x: L.cross + lat, y: L.mouth + s } : { x: L.mouth - s, y: L.cross + lat })
  const cw = tall ? L.across : L.along
  const ch = tall ? L.along : L.across

  /* the line steps forward one place on each beat of the middle shot */
  const moved = steps.reduce((sum, b) => sum + tween(t, [b, b + 0.5], [0, 1], "inOut"), 0)
  const GAP = L.gapAt
  const slot = (k: number) => L.pitch / 2 + k * L.pitch - moved * L.pitch
  const count = 14

  /* the build, outward from the gap; and the fold back into it at the end */
  const gap0 = at(slot(GAP))
  const reachMax = 1500
  const dist = (s: number) => Math.min(1, Math.abs(s - slot(GAP)) / reachMax)
  const arrive = (k: number) => settle(t, build + 0.25 + Math.abs(k - GAP) * 0.1, 16)
  const fold = (d: number) => tween(t, [leave + d * 0.18, leave + 0.26 + d * 0.18], [1, 0], "in")
  const beltP = tween(t, [build, build + 0.9], [0, 1], "out")

  /* the motif: large in the middle, then one carrier riding beside the gap, then into it */
  const mp = settle(t, shrink, 9)
  const into = settle(t, fill, 15)
  const gapNow = at(slot(GAP), L.lane * (1 - into))
  const big = tall ? { w: 560, h: 430 } : { w: 620, h: 470 }
  const mx = W / 2 + (gapNow.x - W / 2) * mp
  const my = H / 2 + (gapNow.y - H / 2) * mp
  const mw = big.w + (cw - big.w) * mp
  const mh = big.h + (ch - big.h) * mp

  /* the fab's output: one die lit for each carrier that goes in, none for the gap */
  const dieTotal = L.dies.cols * L.dies.rows
  const litBase = dieTotal - steps.length - 2
  const lit = (n: number) => (n < litBase ? appear(t, build + 0.3 + n * 0.06, 0.4) : n - litBase < steps.length ? tween(t, [steps[n - litBase] + 0.35, steps[n - litBase] + 0.6], [0, 1], "out") : 0)
  const fabIn = appear(t, build + 0.15, 0.6)
  const fabOut = fold(dist(0) * 0.6)
  const stalled = appear(t, stall, 0.4)

  /* headlines replace one another in the same place */
  const headA = between(t, 0.25, second - 0.05)
  const headB = between(t, second + 0.1, stall - 0.05)
  const headC = between(t, stall + 0.1, leave + 0.3)

  const dieX = (n: number) => L.fab.left + (L.fab.width - (L.dies.cols * L.dies.size + (L.dies.cols - 1) * L.dies.gap)) / 2 + (n % L.dies.cols) * (L.dies.size + L.dies.gap)
  const dieY = (n: number) => L.fab.top + L.dies.top + Math.floor(n / L.dies.cols) * (L.dies.size + L.dies.gap)

  const kinds: Kind[] = Array.from({ length: count }, (_, k) => (k % 3 === 2 ? "machine" : "wafer"))
  const rollers = Array.from({ length: 70 }, (_, n) => n * 36)
  const beltLength = tall ? H - L.mouth + 80 : L.mouth + 80
  const gapFrame = appear(t, gapShown, 0.5) * (1 - tween(t, [fill + 0.05, fill + 0.25], [0, 1], "out"))

  return (
    <>
      <Camera t={t} seconds={seconds} W={W} H={H} from={build} to={leave} amount={0.07} origin={L.origin}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {/* the belt: a solid band with its two rails and rollers, drawn outward from the gap */}
          <g
            transform={
              tall
                ? `translate(0 ${gap0.y}) scale(1 ${(beltP * fold(0.3)).toFixed(4)}) translate(0 ${-gap0.y})`
                : `translate(${gap0.x} 0) scale(${(beltP * fold(0.3)).toFixed(4)} 1) translate(${-gap0.x} 0)`
            }
          >
            {tall ? (
              <>
                <rect x={L.cross - L.band / 2} y={L.mouth - 20} width={L.band} height={beltLength} fill={mix(c.bg, c.text, 0.1)} />
                {rollers.filter((r) => r < beltLength).map((r) => (
                  <rect key={r} x={L.cross - L.band / 2 + 14} y={L.mouth + r} width={L.band - 28} height={4} fill={alpha(c.text, 0.13)} />
                ))}
                <rect x={L.cross - L.band / 2 - 4} y={L.mouth - 20} width={8} height={beltLength} fill={c.text} />
                <rect x={L.cross + L.band / 2 - 4} y={L.mouth - 20} width={8} height={beltLength} fill={c.text} />
              </>
            ) : (
              <>
                <rect x={-80} y={L.cross - L.band / 2} width={beltLength} height={L.band} fill={mix(c.bg, c.text, 0.1)} />
                {rollers.filter((r) => r < beltLength).map((r) => (
                  <rect key={r} x={L.mouth - r - 4} y={L.cross - L.band / 2 + 14} width={4} height={L.band - 28} fill={alpha(c.text, 0.13)} />
                ))}
                <rect x={-80} y={L.cross - L.band / 2 - 4} width={beltLength} height={8} fill={c.text} />
                <rect x={-80} y={L.cross + L.band / 2 - 4} width={beltLength} height={8} fill={c.text} />
              </>
            )}
          </g>

          {/* the empty place, marked in the accent */}
          {gapFrame > 0.01 ? (
            <rect
              x={at(slot(GAP)).x - cw / 2}
              y={at(slot(GAP)).y - ch / 2}
              width={cw}
              height={ch}
              rx={10}
              fill={alpha(c.accent, 0.16 * gapFrame)}
              stroke={c.accent}
              strokeWidth={6}
              strokeDasharray="16 12"
              opacity={gapFrame}
            />
          ) : null}

          {/* the carriers */}
          {kinds.map((kind, k) => {
            if (k === GAP) return null
            const s = slot(k)
            if (s < -L.pitch) return null
            const p = at(s)
            const a = arrive(k)
            const shift = (1 - a) * (tall ? 0 : -60)
            const lift = (1 - a) * (tall ? 60 : 0)
            return (
              <g key={k} opacity={Math.min(1, a * 1.5)}>
                <Carrier x={p.x + lift} y={p.y + shift} w={cw} h={ch} fill={c.text} inner={mix(c.bg, c.text, 0.16)} kind={kind} s={(0.85 + 0.15 * a) * fold(dist(s))} tall={tall} />
              </g>
            )
          })}

          {/* the fab, drawn over the end of the belt so carriers pass into it */}
          <g opacity={fabIn} transform={`translate(${L.fab.left + L.fab.width / 2} ${L.fab.top + L.fab.height / 2}) scale(${(0.94 + 0.06 * fabIn) * fabOut}) translate(${-(L.fab.left + L.fab.width / 2)} ${-(L.fab.top + L.fab.height / 2)})`}>
            <rect x={L.fab.left} y={L.fab.top} width={L.fab.width} height={L.fab.height} rx={14} fill={c.text} />
            {Array.from({ length: dieTotal }, (_, n) => {
              const on = lit(n)
              const next = n === litBase + steps.length
              return (
                <g key={n}>
                  <rect x={dieX(n)} y={dieY(n)} width={L.dies.size} height={L.dies.size} rx={4} fill={alpha(c.bg, 0.16)} />
                  <rect x={dieX(n)} y={dieY(n)} width={L.dies.size} height={L.dies.size} rx={4} fill={c.bg} opacity={on} />
                  {next ? <rect x={dieX(n) + 3} y={dieY(n) + 3} width={L.dies.size - 6} height={L.dies.size - 6} rx={3} fill="none" stroke={c.accent} strokeWidth={6} opacity={stalled} /> : null}
                </g>
              )
            })}
          </g>

          {/* the motif */}
          <rect x={mx - mw / 2} y={my - mh / 2} width={mw} height={mh} rx={4 + 6 * mp} fill={c.accent} />
          <g opacity={tween(mp, [0.75, 1], [0, 1], "out")}>
            <Carrier x={mx} y={my} w={cw} h={ch} fill={c.accent} inner={mix(c.accent, c.bg, 0.55)} kind="wafer" tall={tall} />
          </g>
        </svg>

        {/* the fab's name and output, inside it */}
        <div style={{ position: "absolute", left: L.fabLabel.left, top: L.fabLabel.top, opacity: fabIn * fabOut, ...blurIn(appear(t, build + 0.4, 0.5), 6) }}>
          <Label c={c} size={sz.label} colour={c.bg}>Fab · output</Label>
        </div>

        {/* where the supply comes from */}
        {L.source ? (
          <div style={{ position: "absolute", left: L.source.left, top: L.source.top, ...blurIn(between(t, build + 0.7, leave, 0.5, 0.25), 6) }}>
            <Label c={c} size={sz.label} colour={c.muted}>Suppliers →</Label>
          </div>
        ) : null}

        {/* on the wide stage the two kinds of supply are named on carriers as they pass */}
        {!tall
          ? [
              { k: 5, at: machines, text: "Machines" },
              { k: 6, at: materials, text: "Materials" },
            ].map(({ k, at: from, text }) => {
              const p = at(slot(k))
              const v = between(t, from, stall - 0.1, 0.45, 0.25)
              return (
                <div key={text} style={{ position: "absolute", left: p.x - cw / 2, top: L.cross - L.band / 2 - 64, opacity: v > 0 ? 1 : 0 }}>
                  <div style={{ ...blurIn(v, 6) }}>
                    <Label c={c} size={sz.label} colour={c.text}>{text}</Label>
                  </div>
                  <div style={{ width: 3, height: 26 * v, marginTop: 6, marginLeft: 2, background: c.text }} />
                </div>
              )
            })
          : L.tags.map(({ at: from, text, left, top }) => {
              const v = between(t, from, stall - 0.1, 0.45, 0.25)
              return (
                <div key={text} style={{ position: "absolute", left, top, display: "flex", alignItems: "center", gap: 16 }}>
                  <div style={{ ...blurIn(v, 6) }}>
                    <Label c={c} size={sz.label} colour={c.text}>{text}</Label>
                  </div>
                </div>
              )
            })}

        {/* stalled */}
        <div style={{ position: "absolute", left: L.stalled.left, top: L.stalled.top, ...blurIn(stalled * fold(0.1), 6) }}>
          <Label c={c} size={sz.label} colour={tall ? mix(c.accent, c.bg, 0.55) : c.accent}>Output stalled</Label>
        </div>
      </Camera>

      {/* the section line, then the three headlines in one place */}
      <div style={{ position: "absolute", left: L.eyebrow.left, top: L.eyebrow.top, ...blurIn(between(t, 0.2, stall, 0.5, 0.25), 6) }}>
        <Label c={c} size={sz.label} colour={c.muted}>Chip factories need steady supply</Label>
      </div>
      <Head c={c} left={L.head.left} top={L.head.top} size={L.head.size} p={headA} lines={[<>{L.lines.a}</>]} />
      <Head c={c} left={L.head.left} top={L.head.top} size={L.head.size} p={headB} lines={L.lines.b.map((l, n) => <React.Fragment key={n}>{l}</React.Fragment>)} />
      <Head c={c} left={L.head.left} top={L.head.top} size={L.head.size} p={headC} lines={L.lines.c.map((l, n) => <React.Fragment key={n}>{l}</React.Fragment>)} />
    </>
  )
}
