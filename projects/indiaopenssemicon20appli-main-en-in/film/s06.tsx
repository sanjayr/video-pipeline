import React from "react"
import { FaCommentDots, FaPaperPlane, FaRegHeart, FaUser } from "react-icons/fa6"

import { alpha, appear, Box, Card, drift, ease, Headline, mix, rise, type SceneProps } from "../../src/kit"

// One polished, home-made chip sits on the navy surface. A copper rim light sweeps over it and its
// circuit traces light up one by one, wiring it into the country (self-reliance). Then a comment card
// opens: sample answers arrive and a new comment is typed, inviting the viewer to add theirs.

const T_CHIP = 0.4 // chip lands
const T_TRACE = 1.0 // traces start drawing
const D_TRACE = 2.2
const T_CARD = 3.3 // comment card ("Tell us in the comments")
const T_COMMENTS = 3.8 // sample comments arrive
const T_TYPE = 4.6 // the viewer's comment is typed
const D_TYPE = 0.9

const SAMPLES = ["Memory chips", "Display panels", "Power chips"]
const TYPED = "Sensors, made in India"

type Pt = [number, number]

// a point a fraction f of the way along a polyline
function along(pts: Pt[], f: number): Pt {
  const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]))
  let d = f * lens.reduce((a, b) => a + b, 0)
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const k = lens[i] ? Math.min(1, d / lens[i]) : 0
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]
    }
    d -= lens[i]
  }
  return pts[pts.length - 1]
}

function Chip({ t, size, id, c }: { t: number; size: number; id: string; c: SceneProps["c"] }) {
  const PINS = 7
  const gap = 28
  const pinXs = Array.from({ length: PINS }, (_, i) => 300 + (i - (PINS - 1) / 2) * gap)
  // top-side traces; the other sides are the same group rotated
  const traces: Pt[][] = pinXs.map((x, i) => {
    const off = x - 300
    const up = 40 + (i % 2) * 22
    return [
      [x, 172],
      [x, 172 - up],
      [x + off * 0.9, 172 - up - Math.abs(off) * 0.9 - 30],
      [x + off * 0.9, 20],
    ]
  })
  const sweep = ease(t, [T_CHIP + 0.4, T_CHIP + 2.0], [-0.6, 1.4]) + 0.08 * drift(t, 5, 0.6)
  const glow = 0.5 + 0.5 * drift(t, 2, 1.2)
  const linked = appear(t, T_TRACE + D_TRACE - 0.2, 0.8)
  const steel = mix(c.bg, "#9fb3cf", 0.18)

  return (
    <svg viewBox="0 0 600 600" width={size} height={size} style={{ display: "block", overflow: "visible" }}>
      <defs>
        <radialGradient id={`die${id}`} cx="0.35" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#f6dcc2" />
          <stop offset="0.45" stopColor={c.accent} />
          <stop offset="1" stopColor={c.accentDeep} />
        </radialGradient>
        <linearGradient id={`body${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2a3a52" />
          <stop offset="1" stopColor="#141f30" />
        </linearGradient>
        <linearGradient id={`rim${id}`} x1="0" y1="0" x2="1" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset={Math.max(0, sweep - 0.25)} stopColor="#ffffff" stopOpacity={0} />
          <stop offset={Math.min(1, Math.max(0, sweep))} stopColor="#ffe2c4" stopOpacity={0.95} />
          <stop offset={Math.min(1, Math.max(0, sweep + 0.25))} stopColor="#ffffff" stopOpacity={0} />
        </linearGradient>
        <filter id={`soft${id}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={14} />
        </filter>
      </defs>

      {/* board glow under the chip */}
      <rect x={170} y={170} width={260} height={260} rx={30} fill={c.accent} opacity={0.18 + 0.22 * linked * glow} filter={`url(#soft${id})`} />

      {/* traces, four sides */}
      {[0, 90, 180, 270].map((rot, side) => (
        <g key={rot} transform={`rotate(${rot} 300 300)`}>
          {traces.map((pts, i) => {
            const start = T_TRACE + ((side * PINS + i) / (4 * PINS)) * (D_TRACE - 0.5)
            const p = ease(t, [start, start + 0.5], [0, 1])
            const d = "M" + pts.map((q) => q.join(" ")).join(" L")
            const end = pts[pts.length - 1]
            const ph = (((t - start) * 0.45 + i * 0.17) % 1 + 1) % 1
            const dot = along(pts, ph)
            return (
              <g key={i}>
                <path d={d} fill="none" stroke={alpha("#9fb3cf", 0.18)} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
                <path
                  d={d}
                  fill="none"
                  stroke={c.accent}
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1}
                  strokeDasharray="1 1"
                  strokeDashoffset={1 - p}
                />
                <circle cx={end[0]} cy={end[1]} r={9} fill={p > 0.98 ? c.accent : steel} stroke={alpha("#ffffff", 0.3)} strokeWidth={2} />
                {p > 0.98 ? <circle cx={dot[0]} cy={dot[1]} r={6} fill="#ffffff" opacity={0.9 * Math.min(1, ph * 5, (1 - ph) * 5)} /> : null}
              </g>
            )
          })}
          {/* pins */}
          {pinXs.map((x, i) => (
            <rect key={`p${i}`} x={x - 7} y={168} width={14} height={30} rx={3} fill="#c9d3df" />
          ))}
        </g>
      ))}

      {/* package */}
      <rect x={190} y={190} width={220} height={220} rx={18} fill={`url(#body${id})`} stroke="#46597a" strokeWidth={3} />
      <circle cx={214} cy={214} r={7} fill="#46597a" />
      {/* die */}
      <rect x={240} y={240} width={120} height={120} rx={10} fill={`url(#die${id})`} />
      {Array.from({ length: 5 }).map((_, k) => (
        <React.Fragment key={k}>
          <line x1={250 + k * 25} y1={244} x2={250 + k * 25} y2={356} stroke="#5a2e10" strokeOpacity={0.3} strokeWidth={1.5} />
          <line x1={244} y1={250 + k * 25} x2={356} y2={250 + k * 25} stroke="#5a2e10" strokeOpacity={0.3} strokeWidth={1.5} />
        </React.Fragment>
      ))}
      {/* copper rim light sweeping along the package edge */}
      <rect x={190} y={190} width={220} height={220} rx={18} fill="none" stroke={`url(#rim${id})`} strokeWidth={6} />
      <rect x={190} y={190} width={220} height={220} rx={18} fill="none" stroke={c.accent} strokeOpacity={0.35 + 0.35 * linked * glow} strokeWidth={3} />
    </svg>
  )
}

function Comment({ text, size, avatar, p, c, likes }: { text: string; size: number; avatar: number; p: number; c: SceneProps["c"]; likes?: boolean }) {
  return (
    <div style={{ ...rise(p, 24), display: "flex", alignItems: "center", gap: 20 }}>
      <div
        style={{
          width: avatar,
          height: avatar,
          borderRadius: avatar / 2,
          background: alpha(c.accent, 0.16),
          color: c.accentDeep,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: avatar * 0.42,
          flexShrink: 0,
        }}
      >
        <FaUser />
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ width: avatar * 1.6, height: 10, borderRadius: 5, background: c.line }} />
        <div style={{ fontSize: size, fontWeight: 700, color: c.cardText, whiteSpace: "nowrap" }}>{text}</div>
      </div>
      {likes ? (
        <span style={{ color: c.cardMuted, fontSize: size * 0.85, display: "flex" }}>
          <FaRegHeart />
        </span>
      ) : null}
    </div>
  )
}

export default function Scene({ t, tall, c }: SceneProps) {
  const L = tall
    ? { chip: { x: 320, y: 440, s: 440 }, card: { x: 70, y: 892, w: 940, h: 384 }, samples: 2, text: 36, head: 38, avatar: 56, pad: 28, gap: 14 }
    : { chip: { x: 140, y: 290, s: 640 }, card: { x: 870, y: 290, w: 940, h: 616 }, samples: 3, text: 38, head: 40, avatar: 64, pad: 38, gap: 20 }

  const chipIn = appear(t, T_CHIP, 0.8)
  const cardIn = appear(t, T_CARD, 0.7)
  const typed = Math.round(ease(t, [T_TYPE, T_TYPE + D_TYPE], [0, 1]) * TYPED.length)
  const typing = t >= T_TYPE - 0.2
  const caret = typing && Math.floor(t * 2.4) % 2 === 0 ? 1 : 0
  const ready = appear(t, T_TYPE + D_TYPE, 0.5)
  const pulse = 0.5 + 0.5 * Math.sin(t * 4)
  const float = 6 * drift(t, 1, 0.8)

  return (
    <>
      <Headline c={c} t={t} tall={tall}>
        Which <span style={{ color: c.accent }}>component</span> should India make?
      </Headline>

      {/* the chip */}
      <Box left={L.chip.x} top={L.chip.y + float} width={L.chip.s} height={L.chip.s} style={{ ...rise(chipIn, 36), filter: `drop-shadow(0 30px 50px ${alpha("#000000", 0.5)})` }}>
        <Chip t={t} size={L.chip.s} id={tall ? "t" : "w"} c={c} />
      </Box>

      {/* the comment card */}
      <Card c={c} left={L.card.x} top={L.card.y} width={L.card.w} height={L.card.h} radius={28} style={{ ...rise(cardIn, 34) }}>
        <div style={{ position: "absolute", inset: 0, padding: L.pad, boxSizing: "border-box", display: "flex", flexDirection: "column", gap: L.gap }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: L.head, fontWeight: 800, color: c.cardText, whiteSpace: "nowrap" }}>
            <span style={{ color: c.accent, display: "flex" }}>
              <FaCommentDots />
            </span>
            Tell us in the comments
          </div>
          <div style={{ height: 2, background: c.line }} />
          {SAMPLES.slice(0, L.samples).map((s, i) => (
            <Comment key={s} text={s} size={L.text} avatar={L.avatar} p={appear(t, T_COMMENTS + i * 0.3, 0.5)} c={c} likes />
          ))}
          <div style={{ flex: 1 }} />
          {/* the viewer's own comment being typed */}
          <div
            style={{
              ...rise(appear(t, T_COMMENTS + 0.5, 0.5), 20),
              display: "flex",
              alignItems: "center",
              gap: 18,
              padding: "10px 12px 10px 28px",
              borderRadius: 999,
              border: `3px solid ${typing ? c.accent : c.line}`,
              background: alpha(c.accent, typing ? 0.06 : 0),
            }}
          >
            <div style={{ flex: 1, fontSize: L.text, fontWeight: 700, color: typed ? c.cardText : c.cardMuted, whiteSpace: "nowrap", overflow: "hidden" }}>
              {typed ? TYPED.slice(0, typed) : "Add a comment"}
              <span style={{ display: "inline-block", width: 3, height: L.text, marginLeft: 4, verticalAlign: "-0.15em", background: c.accent, opacity: caret }} />
            </div>
            <div
              style={{
                width: L.avatar,
                height: L.avatar,
                borderRadius: L.avatar / 2,
                background: mix("#c9d3df", c.accent, ready),
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: L.avatar * 0.4,
                flexShrink: 0,
                boxShadow: `0 0 ${ready * (10 + 18 * pulse)}px ${alpha(c.accent, 0.6 * ready)}`,
              }}
            >
              <FaPaperPlane />
            </div>
          </div>
        </div>
      </Card>
    </>
  )
}
