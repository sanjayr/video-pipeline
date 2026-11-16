import React from "react"

import { alpha, between, blurIn, Camera, Label, onBeat, Rise, tween, when, type SceneProps } from "../../src/kit"

/**
 * s02, "The supply problem" (editorial look, 8.7 seconds): a production line drawn as a broken rule.
 *
 * The motif is the accent rule with one gap in it. Shot 1: the pen draws the rule, then small ticks rise on it one at
 * a time on the beat, working out from the factory's gate, the gap left empty ("the weak link"). Shot 2, on
 * "Machines": the camera pushes hard into the gate while the line indexes one pitch on every beat, on time, every
 * time. Shot 3, on "or production": the camera eases back as the gap enters the gate and the line stops. The ticks
 * sink back into the rule and the scene ends on the broken rule alone, for s03 to close.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look

  /* the moments of the scene */
  const draw = 0.02
  const drawn = 0.6
  const firstTick = on(0.68)
  const beat = Math.max(0.3, on(1.62) - firstTick) || 0.94
  const suppliers = when(voice, "suppliers", 2.2)
  const machines = when(voice, "machines", 3.38)
  const second = machines - 0.05
  const third = when(voice, "or production", 7.08)
  const stalls = when(voice, "stalls", 7.58)
  const leave = seconds - 0.55
  /* the line indexes one pitch on each of these beats; the seventh brings the gap into the gate */
  const steps = [1.62, 2.55, 3.49, 4.43, 5.37, 6.3, 7.24].map(on)

  /* one layout for each stage: the line runs across the wide stage and down the tall one */
  const L = tall
    ? {
        across: false,
        belt: 600,
        start: 520,
        end: H + 40,
        pitch: 72,
        gate: 1250,
        head: { left: 70, top: 250, size: 88, width: 940 },
        clip: 480,
        tickEvery: beat / 10,
      }
    : {
        across: true,
        belt: 850,
        start: -20,
        end: W + 20,
        pitch: 150,
        gate: 1380,
        head: { left: 110, top: 180, size: 104, width: 1700 },
        clip: 0,
        tickEvery: beat / 8,
      }
  const len = 44
  const thick = 6
  const gateH = len + 40
  const origin = L.across ? `${L.gate}px ${L.belt}px` : `${L.belt}px ${L.gate}px`
  const n = steps.length
  /* the gap starts n pitches before the gate, at least two pitches inside the drawn line */
  const u0 = L.gate - n * L.pitch
  const moved = steps.reduce((sum, b) => sum + tween(t, [b, b + 0.48], [0, 1], "inOut"), 0)
  const at = (k: number) => u0 + (k + moved) * L.pitch
  const gapU = at(0)
  const half = L.pitch * 0.42

  /* where a point along the line is on the stage */
  const pos = (u: number) => (L.across ? { x: u, y: L.belt } : { x: L.belt, y: u })

  /* the pen draws the rule first */
  const pen = tween(t, [draw, drawn], [0, 1], "inOut")
  const penU = L.start + (L.end - L.start) * pen
  const sink = (u: number) => tween(t, [leave + (1 - (u - L.start) / (L.end - L.start)) * 0.2, leave + 0.25 + (1 - (u - L.start) / (L.end - L.start)) * 0.2], [1, 0], "in")
  const stalled = tween(t, [stalls, stalls + 0.4], [0, 1], "out")

  /* the ticks: those on the line at the start rise one at a time from the gate outwards, upstream before downstream */
  const ks = Array.from({ length: 50 }, (_, i) => i - 14).filter((k) => k !== 0)
  const kGate = n
  const first = ks
    .filter((k) => u0 + k * L.pitch >= L.start && u0 + k * L.pitch <= L.end)
    .sort((a, b) => Math.abs(a - kGate) - Math.abs(b - kGate) || a - b)
  const order = new Map(first.map((k, i) => [k, i]))
  const rises = (k: number) => {
    const i = order.get(k)
    if (i === undefined) return 1
    const s = firstTick + i * L.tickEvery
    return tween(t, [s, s + 0.4], [0, 1], "out")
  }

  const segment = (a: number, b: number, key: string) => {
    const lo = Math.max(a, L.start)
    const hi = Math.min(b, penU)
    if (hi <= lo) return null
    const p = pos(lo)
    const q = pos(hi)
    return <line key={key} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={c.accent} strokeWidth={6} strokeLinecap="butt" />
  }

  /* the factory's gate: three sides around one slot, open on the belt */
  const gp = pos(L.gate)
  const gateIn = tween(t, [0.5, 1.2], [0, 1], "out") * sink(L.gate)
  const gatePath = L.across
    ? `M ${gp.x - half} ${gp.y} L ${gp.x - half} ${gp.y - gateH} L ${gp.x + half} ${gp.y - gateH} L ${gp.x + half} ${gp.y}`
    : `M ${gp.x} ${gp.y - half} L ${gp.x - gateH} ${gp.y - half} L ${gp.x - gateH} ${gp.y + half} L ${gp.x} ${gp.y + half}`

  /* the three camera moves share one origin, so a point on the stage moves by their product; the labels follow the
     line there but keep their size, so they stay readable and inside the frame when the camera is close */
  const S =
    (1 + 0.03 * tween(t, [0.4, second], [0, 1], "inOut")) *
    (1 + 0.3 * tween(t, [second, second + 1.5], [0, 1], "inOut")) *
    (1 - 0.15 * tween(t, [third, leave], [0, 1], "inOut"))
  const ox = L.across ? L.gate : L.belt
  const oy = L.across ? L.belt : L.gate
  const view = (p: { x: number; y: number }) => ({ x: ox + (p.x - ox) * S, y: oy + (p.y - oy) * S })
  const gq = view(pos(gapU))
  const gs = view(gp)
  const weakStyle: React.CSSProperties = L.across
    ? { position: "absolute", left: gq.x - 220, top: gq.y + 24, width: 440, textAlign: "center" }
    : { position: "absolute", left: gq.x + 32, top: gq.y - 17, whiteSpace: "nowrap" }
  const stationStyle: React.CSSProperties = L.across
    ? { position: "absolute", left: gs.x - 300, top: gs.y - gateH * S - 50, width: 600, textAlign: "center" }
    : { position: "absolute", left: 70, top: gs.y - 17, width: gs.x - gateH * S - 30 - 70, textAlign: "right" }

  const heads: { from: number; to: number; text: React.ReactNode }[] = [
    { from: 0.3, to: second, text: "Chip factories need steady supply" },
    { from: second + 0.2, to: third, text: "Materials must arrive on time" },
    { from: third + 0.2, to: leave + 0.3, text: <><span style={{ color: c.accent }}>Gaps</span> can stall production</> },
  ]

  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, clipPath: L.clip ? `inset(${L.clip}px 0 0 0)` : undefined }}>
        {/* shot 3: ease back as the gap enters the gate */}
        <Camera t={t} seconds={seconds} W={W} H={H} from={third} to={leave} amount={-0.15} origin={origin}>
          {/* shot 2: push hard towards the gate on "Machines" */}
          <Camera t={t} seconds={seconds} W={W} H={H} from={second} to={second + 1.5} amount={0.3} origin={origin}>
            {/* shot 1: the wide row, a slow lean */}
            <Camera t={t} seconds={seconds} W={W} H={H} from={0.4} to={second} amount={0.03} origin={origin}>
              <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
                <path d={gatePath} fill="none" stroke={alpha(c.text, 0.45 + 0.4 * stalled)} strokeWidth={2} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - gateIn} />

                {/* the ticks */}
                {ks.map((k) => {
                  const u = at(k)
                  const enter = tween(u, [L.start + 4, L.start + L.pitch * 0.6], [0, 1], "out")
                  const g = rises(k) * sink(u)
                  if (g <= 0 || enter <= 0 || u > L.end + 20) return null
                  const p = pos(u)
                  return L.across ? (
                    <rect key={k} x={p.x - thick / 2} y={p.y - 3 - len * g} width={thick} height={len * g} fill={c.text} opacity={enter} />
                  ) : (
                    <rect key={k} x={p.x - 3 - len * g} y={p.y - thick / 2} width={len * g} height={thick} fill={c.text} opacity={enter} />
                  )
                })}

                {/* the motif: the rule, broken where a tick is missing */}
                {segment(L.start, gapU - half, "a")}
                {segment(gapU + half, L.end, "b")}
                {pen > 0 && pen < 1 ? <circle cx={pos(penU).x} cy={pos(penU).y} r={7} fill={c.accent} /> : null}
              </svg>
            </Camera>
          </Camera>
        </Camera>
      </div>

      <div style={{ ...stationStyle, ...blurIn(between(t, 0.9, leave, 0.5, 0.25), 5) }}>
        <Label c={c} size={tall ? 28 : 24} colour={c.text}>Chip factory</Label>
      </div>
      <div style={{ ...weakStyle, ...blurIn(between(t, suppliers, leave, 0.5, 0.25), 5) }}>
        <Label c={c} size={tall ? 28 : 24} colour={c.accent}>The weak link</Label>
      </div>

      {heads.map((h, i) => (
        <div key={i} style={{ position: "absolute", left: L.head.left, top: L.head.top, width: L.head.width, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.1, color: c.text }}>
          <Rise p={between(t, h.from, h.to)}>{h.text}</Rise>
        </div>
      ))}
    </>
  )
}
