import React from "react"
import { PiCheck } from "react-icons/pi"

import { alpha, appear, blurIn, Camera, Card, Label, mix, Rule, Shot, slide, spring, Title, tween, type, when, type Colours, type SceneProps } from "../../src/kit"

/* ---------- the corridor and its door, in one-point perspective ---------- */

type Rect = { x0: number; y0: number; x1: number; y1: number }

const scaleRect = (r: Rect, vx: number, vy: number, s: number): Rect => ({
  x0: vx + (r.x0 - vx) * s,
  y0: vy + (r.y0 - vy) * s,
  x1: vx + (r.x1 - vx) * s,
  y1: vy + (r.y1 - vy) * s,
})

const Corridor: React.FC<{ c: Colours; t: number; W: number; H: number; vx: number; vy: number; cw: number; ch: number; open: number; id: string; lightTop?: number }> = ({ c, t, W, H, vx, vy, cw, ch, open, id, lightTop = -Infinity }) => {
  // The far wall of the corridor, and the door in it standing on the floor.
  const far: Rect = { x0: vx - cw / 2, y0: vy - ch * 0.5, x1: vx + cw / 2, y1: vy + ch * 0.5 }
  const dw = cw * 0.52
  const door: Rect = { x0: vx - dw / 2, y0: far.y1 - ch * 0.8, x1: vx + dw / 2, y1: far.y1 }
  const ribs = Array.from({ length: 11 }, (_, k) => Math.pow(1.42, k + 1))
  const reach = 40
  const corner = (x: number, y: number) => ({ x: vx + (x - vx) * reach, y: vy + (y - vy) * reach })
  const corners = [corner(far.x0, far.y0), corner(far.x1, far.y0), corner(far.x1, far.y1), corner(far.x0, far.y1)]
  const farPts = [
    [far.x0, far.y0],
    [far.x1, far.y0],
    [far.x1, far.y1],
    [far.x0, far.y1],
  ]
  const leaf = (dw / 2) * open * 0.97
  const warm = mix(c.accent, "#ffffff", 0.55)
  const spill = (s: number) => scaleRect({ x0: door.x0, y0: door.y1, x1: door.x1, y1: door.y1 }, vx, vy, s)
  const near = spill(reach)
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <defs>
        <radialGradient id={`${id}-glow`} cx="50%" cy="62%" r="70%">
          <stop offset="0%" stopColor={warm} />
          <stop offset="45%" stopColor={c.accent} />
          <stop offset="100%" stopColor={c.accentDeep} />
        </radialGradient>
        <linearGradient id={`${id}-floor`} gradientUnits="userSpaceOnUse" x1={0} y1={door.y1} x2={0} y2={Math.min(H, door.y1 + (H - door.y1) * 0.95)}>
          <stop offset="0%" stopColor={c.accent} stopOpacity={0.6 * open} />
          <stop offset="55%" stopColor={c.accent} stopOpacity={0.16 * open} />
          <stop offset="100%" stopColor={c.accent} stopOpacity={0} />
        </linearGradient>
        <filter id={`${id}-bloom`} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation={cw * 0.12} />
        </filter>
        <clipPath id={`${id}-door`}>
          <rect x={door.x0} y={door.y0} width={dw} height={door.y1 - door.y0} />
        </clipPath>
      </defs>

      {/* the edges where the walls meet the floor and ceiling, drawn out from the far end */}
      {corners.map((p, k) => {
        const d = tween(t, [0.05 + k * 0.06, 0.95 + k * 0.06], [0, 1], "out")
        return <line key={k} x1={farPts[k][0]} y1={farPts[k][1]} x2={farPts[k][0] + (p.x - farPts[k][0]) * d} y2={farPts[k][1] + (p.y - farPts[k][1]) * d} stroke={alpha(c.text, 0.34)} strokeWidth={1.6} />
      })}

      {/* ribs of the corridor, nearer ones arriving later */}
      {ribs.map((s, k) => {
        const r = scaleRect(far, vx, vy, s)
        const p = appear(t, 0.1 + k * 0.05, 0.5)
        const warmth = open * Math.max(0, 0.7 - k * 0.09)
        return (
          <rect
            key={k}
            x={r.x0}
            y={r.y0}
            width={r.x1 - r.x0}
            height={r.y1 - r.y0}
            fill="none"
            stroke={mix(c.text, c.accent, Math.min(1, warmth * 1.4))}
            strokeOpacity={0.22 + warmth * 0.4}
            strokeWidth={1.2 + k * 0.25}
            opacity={p}
          />
        )
      })}

      {/* ceiling lights, one between each pair of ribs */}
      {ribs.slice(0, -1).map((s, k) => {
        const a = scaleRect(far, vx, vy, s * 1.08)
        const b = scaleRect(far, vx, vy, s * 1.3)
        const half = cw * 0.14
        const pts = [
          [vx - half * s * 1.08, a.y0],
          [vx + half * s * 1.08, a.y0],
          [vx + half * s * 1.3, b.y0],
          [vx - half * s * 1.3, b.y0],
        ]
        // On the tall stage the nearest lights would sit behind the title: leave them out.
        if (Math.min(a.y0, b.y0) < lightTop) return null
        return <polygon key={k} points={pts.map((q) => q.join(",")).join(" ")} fill={alpha(c.text, 0.5)} opacity={appear(t, 0.2 + k * 0.05, 0.4)} />
      })}

      {/* the far wall */}
      <rect x={far.x0} y={far.y0} width={cw} height={ch} fill={mix(c.bg, c.text, 0.06)} stroke={alpha(c.text, 0.34)} strokeWidth={1.4} />

      {/* light on the polished floor */}
      <polygon points={`${door.x0},${door.y1} ${door.x1},${door.y1} ${near.x1},${near.y1} ${near.x0},${near.y1}`} fill={`url(#${id}-floor)`} />

      {/* bloom around the doorway */}
      <rect x={door.x0} y={door.y0} width={dw} height={door.y1 - door.y0} fill={c.accent} opacity={0.75 * open} filter={`url(#${id}-bloom)`} />

      {/* the light beyond the door, and the two leaves sliding apart */}
      <g clipPath={`url(#${id}-door)`}>
        <rect x={door.x0} y={door.y0} width={dw} height={door.y1 - door.y0} fill={`url(#${id}-glow)`} />
        {[-1, 1].map((side) => {
          const x = side < 0 ? door.x0 - leaf : vx + leaf
          return (
            <g key={side}>
              <rect x={x} y={door.y0} width={dw / 2} height={door.y1 - door.y0} fill={mix(c.bg, c.text, 0.12)} />
              <rect x={x + dw * 0.17} y={door.y0 + ch * 0.12} width={dw * 0.16} height={ch * 0.28} fill={mix(c.bg, c.text, 0.05)} stroke={alpha(c.text, 0.25)} strokeWidth={1} />
              <line x1={side < 0 ? x + dw / 2 - 1 : x + 1} y1={door.y0} x2={side < 0 ? x + dw / 2 - 1 : x + 1} y2={door.y1} stroke={alpha(c.text, 0.35)} strokeWidth={1.5} />
            </g>
          )
        })}
        {/* the seam of light before the door parts */}
        <rect x={vx - 1.5} y={door.y0} width={3} height={door.y1 - door.y0} fill={warm} opacity={tween(t, [0.6, 1.2], [0, 1], "out") * (1 - open)} />
      </g>
      <rect x={door.x0} y={door.y0} width={dw} height={door.y1 - door.y0} fill="none" stroke={alpha(c.text, 0.45)} strokeWidth={1.6} />
    </svg>
  )
}

/* ---------- the doorway seen close, head-on ---------- */

const Doorway: React.FC<{ c: Colours; t: number; W: number; H: number; x: number; top: number; floor: number; width: number; from: number; id: string }> = ({ c, t, W, H, x, top, floor, width, from, id }) => {
  const warm = mix(c.accent, "#ffffff", 0.55)
  const lift = tween(t, [from, from + 1.6], [0.7, 1], "inOut")
  const spread = W * 0.9
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <defs>
        <radialGradient id={`${id}-glow`} cx="50%" cy="70%" r="75%">
          <stop offset="0%" stopColor={warm} />
          <stop offset="50%" stopColor={c.accent} />
          <stop offset="100%" stopColor={c.accentDeep} />
        </radialGradient>
        <linearGradient id={`${id}-floor`} gradientUnits="userSpaceOnUse" x1={0} y1={floor} x2={0} y2={H}>
          <stop offset="0%" stopColor={c.accent} stopOpacity={0.55 * lift} />
          <stop offset="100%" stopColor={c.accent} stopOpacity={0} />
        </linearGradient>
        <filter id={`${id}-bloom`} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation={width * 0.3} />
        </filter>
      </defs>
      <line x1={-20} y1={floor} x2={W + 20} y2={floor} stroke={alpha(c.text, 0.3)} strokeWidth={1.6} />
      <polygon points={`${x},${floor} ${x + width},${floor} ${x + width / 2 + spread / 2},${H} ${x + width / 2 - spread / 2},${H}`} fill={`url(#${id}-floor)`} />
      <rect x={x} y={top} width={width} height={floor - top} fill={c.accent} opacity={0.7 * lift} filter={`url(#${id}-bloom)`} />
      <rect x={x} y={top} width={width} height={floor - top} fill={`url(#${id}-glow)`} opacity={0.6 + 0.4 * lift} />
      {/* the leaves, slid back into the wall on either side */}
      {[-1, 1].map((side) => (
        <rect key={side} x={side < 0 ? x - width * 0.5 : x + width} y={top} width={width * 0.5} height={floor - top} fill={mix(c.bg, c.text, 0.1)} stroke={alpha(c.text, 0.3)} strokeWidth={1.4} />
      ))}
      <rect x={x} y={top} width={width} height={floor - top} fill="none" stroke={alpha(c.text, 0.5)} strokeWidth={2} />
    </svg>
  )
}

/* ---------- the application ---------- */

const Category: React.FC<{ c: Colours; t: number; at: number; tall: boolean; name: string; fresh?: boolean; tick: number }> = ({ c, t, at, tall, name, fresh, tick }) => {
  const sz = type(tall)
  const p = appear(t, at, fresh ? 0.6 : 0.45)
  const box = tall ? 46 : 40
  return (
    <div style={{ position: "relative", display: "flex", alignItems: "center", gap: tall ? 30 : 26, padding: tall ? "30px 44px" : "26px 40px", borderTop: `1.5px solid ${c.line}`, ...(fresh ? slide(p, "right", 80) : blurIn(p, 6)) }}>
      {fresh ? <div style={{ position: "absolute", inset: 0, background: alpha(c.accent, 0.13), transform: `scaleX(${appear(t, at + 0.15, 0.6)})`, transformOrigin: "0 50%" }} /> : null}
      {fresh ? <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, background: c.accent }} /> : null}
      <div style={{ position: "relative", width: box, height: box, flex: "none", border: `2px solid ${fresh ? c.accent : c.cardMuted}`, borderRadius: 4, background: fresh ? alpha(c.accent, tick) : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <PiCheck size={box * 0.72} color={fresh ? "#ffffff" : c.cardMuted} style={{ opacity: tick, transform: `scale(${0.6 + 0.4 * tick})` }} />
      </div>
      <div style={{ position: "relative", fontFamily: c.look.text, fontSize: tall ? sz.body : sz.body - 2, fontWeight: fresh ? 600 : 400, color: fresh ? c.cardText : c.cardMuted, flex: 1 }}>{name}</div>
      {fresh ? (
        <Label c={c} size={sz.label} colour={c.accentDeep} style={{ position: "relative", opacity: appear(t, at + 0.4, 0.4) }}>
          New
        </Label>
      ) : null}
    </div>
  )
}

const Application: React.FC<{ c: Colours; t: number; tall: boolean; left: number; top: number; width: number; height?: number; from: number; fresh: number; apply: number }> = ({ c, t, tall, left, top, width, height, from, fresh, apply }) => {
  const sz = type(tall)
  const enter = appear(t, from + 0.05, 0.7)
  const stamp = spring(t, apply, 0.7, 11)
  const stampOn = appear(t, apply, 0.18)
  const tick = appear(t, apply - 0.05, 0.35)
  return (
    <Card c={c} left={left} top={top} width={width} height={height} radius={6} style={{ ...slide(enter, "up", 90) }}>
      <div style={{ padding: tall ? "48px 44px 34px" : "40px 40px 28px" }}>
        <Label c={c} size={sz.label} colour={c.accentDeep}>
          Semicon 2.0
        </Label>
        <div style={{ marginTop: 14, fontFamily: c.look.display, fontSize: tall ? 64 : 52, fontWeight: c.look.weight, letterSpacing: c.look.tracking, lineHeight: 1.05, color: c.cardText }}>Application</div>
      </div>
      <div style={{ padding: tall ? "10px 44px 18px" : "6px 40px 14px" }}>
        <Label c={c} size={sz.label} colour={c.cardMuted}>
          Who can apply
        </Label>
      </div>
      <Category c={c} t={t} at={from + 0.35} tall={tall} name="Fabrication units" tick={1} />
      <Category c={c} t={t} at={from + 0.45} tall={tall} name="Packaging and assembly" tick={1} />
      <Category c={c} t={t} at={fresh} tall={tall} name="Chemical suppliers" fresh tick={tick} />
      <div style={{ borderTop: `1.5px solid ${c.line}`, padding: tall ? "40px 44px" : "30px 40px 40px", display: "flex", flexDirection: "column", gap: tall ? 26 : 20, opacity: appear(t, from + 0.6, 0.5) }}>
        {[0.62, 0.44, 0.54, 0.3].map((w, k) => (
          <div key={k} style={{ height: tall ? 16 : 13, width: `${w * 100}%`, borderRadius: 8, background: c.line }} />
        ))}
      </div>
      {/* tall: the form continues down the page, to a signature line */}
      {tall ? (
        <div style={{ opacity: appear(t, from + 0.7, 0.5) }}>
          {[
            [0.5, 0.68, 0.38],
            [0.58, 0.34],
          ].map((group, g) => (
            <div key={g} style={{ borderTop: `1.5px solid ${alpha(c.line, 0.7)}`, padding: "40px 44px", display: "flex", flexDirection: "column", gap: 26 }}>
              {group.map((w, k) => (
                <div key={k} style={{ height: 16, width: `${w * 100}%`, borderRadius: 8, background: alpha(c.line, 0.7) }} />
              ))}
            </div>
          ))}
          {/* the signature line, near y 1700 on the stage */}
          <div style={{ padding: "50px 44px 0", width: 380 }}>
            <div style={{ height: 1.5, background: c.cardMuted, transformOrigin: "0 50%", transform: `scaleX(${tween(t, [from + 0.8, from + 1.5], [0, 1], "out")})` }} />
            <div style={{ marginTop: 14, height: 12, width: "40%", borderRadius: 6, background: alpha(c.line, 0.7) }} />
          </div>
        </div>
      ) : null}
      {/* the stamp, pressed on as "apply" is said */}
      <div
        style={{
          position: "absolute",
          right: tall ? 60 : 44,
          top: tall ? 84 : 58,
          padding: tall ? "14px 30px" : "10px 24px",
          border: `4px solid ${c.accent}`,
          borderRadius: 8,
          color: c.accent,
          fontFamily: c.look.mono,
          fontSize: tall ? 40 : 34,
          fontWeight: 600,
          letterSpacing: "0.2em",
          textTransform: "uppercase",
          opacity: stampOn * 0.92,
          transform: `rotate(-8deg) scale(${(1.5 - 0.5 * stamp).toFixed(4)})`,
          transformOrigin: "50% 50%",
        }}
      >
        Open
      </div>
    </Card>
  )
}

/* ---------- the scene ---------- */

export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const sz = type(tall)
  const b1 = when(voice, "under semicon", 3.9)
  const b2 = when(voice, "the firms", 6.44)
  const opened = when(voice, "opened", 1.18)
  const open = tween(t, [opened, opened + 1.3], [0, 1], "inOut")
  const semicon = when(voice, "semicon", 4.1)
  const feed = when(voice, "feed chip", 7.0)
  const apply = when(voice, "apply", 8.58)

  // Shot 1: the corridor, the door at its end opening on "opened".
  const v = tall ? { vx: 540, vy: 1180, cw: 420, ch: 560 } : { vx: 1250, vy: 610, cw: 330, ch: 420 }

  return (
    <>
      <Shot t={t} from={0} to={b1} W={W} H={H} enter="cut">
        <Camera t={t} seconds={seconds} W={W} H={H} from={0} to={b1} move="push" amount={0.12} origin={`${v.vx}px ${v.vy}px`}>
          <Corridor c={c} t={t} W={W} H={H} {...v} open={open} id="a" lightTop={tall ? 560 : -Infinity} />
        </Camera>
        {tall ? (
          <Title c={c} t={t} tall at={0.15} size={sz.display} top={250}>
            Semicon 2.0 opens its <b>doors</b>
          </Title>
        ) : (
          <Title c={c} t={t} tall={false} at={0.15} size={sz.display} left={110} top={120} width={720}>
            Semicon 2.0 opens its <b>doors</b>
          </Title>
        )}
      </Shot>

      {/* Shot 2: the name, beside the open doorway */}
      <Shot t={t} from={b1} to={b2} W={W} H={H}>
        <Camera t={t} seconds={seconds} W={W} H={H} from={b1} to={b2} move="push" amount={0.05} origin={tall ? "50% 70%" : "75% 50%"}>
          {tall ? (
            <Doorway c={c} t={t} W={W} H={H} x={380} top={760} floor={1500} width={320} from={b1} id="b" />
          ) : (
            <Doorway c={c} t={t} W={W} H={H} x={1400} top={170} floor={860} width={300} from={b1} id="b" />
          )}
        </Camera>
        {tall ? (
          <>
            <Label c={c} size={sz.label} colour={c.accent} style={{ position: "absolute", left: 70, top: 300, width: 940, textAlign: "center", ...blurIn(appear(t, b1 + 0.1, 0.5), 6) }}>
              India&rsquo;s chip programme
            </Label>
            <Title c={c} t={t} tall at={semicon - 0.1} size={sz.hero} top={370} align="center">
              Semicon <b>2.0</b>
            </Title>
            <Rule c={c} left={390} top={600} width={300} p={tween(t, [semicon + 0.4, semicon + 1.1], [0, 1], "out")} colour={c.accent} />
          </>
        ) : (
          <>
            <Label c={c} size={sz.label} colour={c.accent} style={{ position: "absolute", left: 110, top: 330, ...blurIn(appear(t, b1 + 0.1, 0.5), 6) }}>
              India&rsquo;s chip programme
            </Label>
            <Title c={c} t={t} tall={false} at={semicon - 0.1} size={196} left={104} top={390} width={1210}>
              Semicon <b>2.0</b>
            </Title>
            <Rule c={c} left={110} top={660} width={420} p={tween(t, [semicon + 0.4, semicon + 1.1], [0, 1], "out")} colour={c.accent} />
          </>
        )}
      </Shot>

      {/* Shot 3: the application, with chemical suppliers now on it */}
      <Shot t={t} from={b2} to={seconds} W={W} H={H}>
        {tall ? (
          <>
            <Title c={c} t={t} tall at={b2 + 0.05} size={sz.display} top={250}>
              Chemical suppliers can now <b>apply</b>
            </Title>
            <Camera t={t} seconds={seconds} W={W} H={H} from={b2} move="push" amount={0.04} origin="50% 40%">
              <Application c={c} t={t} tall left={70} top={560} width={940} height={1500} from={b2} fresh={feed} apply={apply} />
            </Camera>
          </>
        ) : (
          <>
            <Title c={c} t={t} tall={false} at={b2 + 0.05} size={sz.display} left={110} top={300} width={760}>
              Chemical suppliers can now <b>apply</b>
            </Title>
            <Camera t={t} seconds={seconds} W={W} H={H} from={b2} move="push" amount={0.04} origin="70% 50%">
              <Application c={c} t={t} tall={false} left={1000} top={210} width={700} from={b2} fresh={feed} apply={apply} />
            </Camera>
          </>
        )}
      </Shot>
    </>
  )
}
