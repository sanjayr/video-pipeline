import React from "react"
import { FaClock, FaIndustry, FaTriangleExclamation, FaTruckFast } from "react-icons/fa6"

import { alpha, appear, Box, Card, drift, ease, Headline, IconTile, mix, rise, type SceneProps } from "../../src/kit"

// A top-down production line: suppliers feed wafer carriers along a belt into the fab.
// One delivery is missing; when that gap reaches the fab, the line stalls.

const T_STOP = 5.4 // belt starts slowing
const D_STOP = 0.8 // and is still by T_STOP + D_STOP
const GAP_OUT = 1.6 // the gap leaves the supplier dock at about this moment

function Carrier({ size, id }: { size: number; id: string }) {
  const r = size * 0.36
  const cx = size / 2
  return (
    <svg width={size} height={size} style={{ display: "block" }}>
      <defs>
        <radialGradient id={`w${id}`} cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#f6e2cf" />
          <stop offset="0.45" stopColor="#d99a62" />
          <stop offset="1" stopColor="#8a4a1c" />
        </radialGradient>
        <clipPath id={`c${id}`}>
          <circle cx={cx} cy={cx} r={r} />
        </clipPath>
      </defs>
      <rect x={2} y={2} width={size - 4} height={size - 4} rx={size * 0.16} fill="#dfe6ee" stroke="#9fb0c4" strokeWidth={3} />
      <rect x={size * 0.08} y={size * 0.08} width={size * 0.84} height={size * 0.84} rx={size * 0.12} fill="#c4cfdb" />
      <circle cx={cx} cy={cx} r={r} fill={`url(#w${id})`} />
      <g clipPath={`url(#c${id})`} stroke="#5a2e10" strokeOpacity={0.35} strokeWidth={1.2}>
        {[-3, -2, -1, 0, 1, 2, 3].map((k) => (
          <React.Fragment key={k}>
            <line x1={cx + k * r * 0.28} y1={0} x2={cx + k * r * 0.28} y2={size} />
            <line x1={0} y1={cx + k * r * 0.28} x2={size} y2={cx + k * r * 0.28} />
          </React.Fragment>
        ))}
      </g>
      <rect x={cx - r * 0.18} y={cx - r - 1} width={r * 0.36} height={6} fill="#c4cfdb" />
    </svg>
  )
}

export default function Scene({ t, tall, c }: SceneProps) {
  const L = tall
    ? {
        dock: { x: 70, y: 470, w: 180, h: 320 },
        belt: { x: 220, y: 540, h: 180, end: 840 },
        fab: { x: 800, y: 430, w: 210, h: 400 },
        S: 168,
        size: 136,
        cards: [0, 1, 2].map((i) => ({ x: 70, y: 880 + i * 140, w: 940, h: 120 })),
        text: 40,
        icon: 84,
        tag: 32,
      }
    : {
        dock: { x: 110, y: 290, w: 230, h: 340 },
        belt: { x: 300, y: 370, h: 180, end: 1530 },
        fab: { x: 1500, y: 260, w: 310, h: 400 },
        S: 176,
        size: 140,
        cards: [0, 1, 2].map((i) => ({ x: 110 + i * 580, y: 710, w: 540, h: 180 })),
        text: 36,
        icon: 96,
        tag: 30,
      }

  // Belt motion: steady, then an ease-out stop.
  const dockRight = L.dock.x + L.dock.w
  const gapStopX = L.fab.x - L.S / 2 - 10 // gap centre when the line is still
  const v = (gapStopX - dockRight) / (T_STOP - GAP_OUT + D_STOP / 2)
  const u = Math.min(1, Math.max(0, (t - T_STOP) / D_STOP))
  const pos = t <= T_STOP ? v * t : v * T_STOP + ((v * D_STOP) / 2) * (1 - (1 - u) * (1 - u))
  const posStop = v * T_STOP + (v * D_STOP) / 2
  const shift = pos - posStop
  const gapX = gapStopX + shift - L.belt.x // gap centre inside the belt

  const lineIn = appear(t, 0.35, 0.8)
  const gapMark = appear(t, 4.0, 0.6)
  const stalled = appear(t, 5.9, 0.5)
  const pulse = stalled * (0.5 + 0.5 * drift(t, 4, 2.2))

  const beltW = L.belt.end - L.belt.x
  const panel = mix(c.bg, "#ffffff", 0.12)
  const steel = mix(c.bg, "#9fb3cf", 0.35)
  const running = mix(c.good, c.bad, stalled)

  const carriers: React.ReactNode[] = []
  for (let k = -16; k <= 4; k++) {
    if (k === 0) continue
    const x = gapX + k * L.S
    if (x < -L.S || x > beltW + L.S) continue
    carriers.push(
      <Box key={k} left={x - L.size / 2} top={(L.belt.h - L.size) / 2} width={L.size} height={L.size}>
        <Carrier size={L.size} id={`${tall ? "t" : "w"}${k}`} />
      </Box>,
    )
  }

  const points: { icon: React.ReactNode; text: string; at: number; colour: string }[] = [
    { icon: <FaIndustry />, text: "Chip factories need steady supply", at: 1.0, colour: c.accent },
    { icon: <FaClock />, text: "Materials must arrive on time", at: 3.0, colour: c.accent },
    { icon: <FaTriangleExclamation />, text: "Gaps can stall production", at: 5.2, colour: c.bad },
  ]

  return (
    <>
      <Headline c={c} t={t} tall={tall}>
        The weak <span style={{ color: c.accent }}>link</span>
      </Headline>

      <Box left={0} top={0} width={tall ? 1080 : 1920} height={tall ? 1920 : 1080} style={{ ...rise(lineIn, 30) }}>
        {/* the belt */}
        <Box
          left={L.belt.x}
          top={L.belt.y}
          width={beltW}
          height={L.belt.h}
          style={{
            overflow: "hidden",
            borderRadius: 10,
            background: `repeating-linear-gradient(90deg, ${mix(c.bg, "#000000", 0.35)} 0px, ${mix(c.bg, "#000000", 0.35)} 30px, ${mix(c.bg, "#000000", 0.18)} 30px, ${mix(c.bg, "#000000", 0.18)} 38px)`,
            backgroundPositionX: `${pos % 38}px`,
            borderTop: `5px solid ${c.accent}`,
            borderBottom: `5px solid ${c.accent}`,
            boxShadow: `0 0 34px ${alpha(c.accent, 0.35)}`,
            boxSizing: "border-box",
          }}
        >
          {carriers}
          {/* the empty slot */}
          <Box
            left={gapX - L.size / 2}
            top={(L.belt.h - 10 - L.size) / 2}
            width={L.size}
            height={L.size}
            style={{
              borderRadius: L.size * 0.16,
              border: `4px dashed ${alpha(c.bad, 0.95)}`,
              background: alpha(c.bad, 0.12 + 0.18 * pulse),
              boxSizing: "border-box",
              opacity: gapMark,
            }}
          />
        </Box>

        {/* tag that follows the gap */}
        <Box
          left={Math.min(L.belt.x + gapX - 160, L.fab.x - 300)}
          top={L.belt.y - (tall ? 74 : 72)}
          width={320}
          style={{ display: "flex", justifyContent: "center", ...rise(gapMark, 14) }}
        >
          <div
            style={{
              padding: "6px 18px",
              borderRadius: 999,
              background: c.bad,
              color: "#ffffff",
              fontSize: L.tag,
              fontWeight: 800,
              whiteSpace: "nowrap",
              boxShadow: `0 6px 20px ${alpha(c.bad, 0.4)}`,
            }}
          >
            Late delivery
          </div>
        </Box>

        {/* supplier dock */}
        <Box
          left={L.dock.x}
          top={L.dock.y}
          width={L.dock.w}
          height={L.dock.h}
          style={{
            background: panel,
            borderRadius: 20,
            border: `2px solid ${alpha("#ffffff", 0.18)}`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            boxShadow: `0 16px 40px ${alpha("#000000", 0.35)}`,
          }}
        >
          <span style={{ color: c.accent, fontSize: tall ? 64 : 76, display: "flex", transform: `translateX(${3 * drift(t, 1, 3) * (1 - stalled)}px)` }}>
            <FaTruckFast />
          </span>
          <span style={{ color: c.text, fontSize: tall ? 32 : 34, fontWeight: 700 }}>Suppliers</span>
        </Box>

        {/* the fab */}
        <Box
          left={L.fab.x}
          top={L.fab.y}
          width={L.fab.w}
          height={L.fab.h}
          style={{
            background: steel,
            borderRadius: 22,
            border: `2px solid ${alpha("#ffffff", 0.22)}`,
            boxShadow: `0 16px 40px ${alpha("#000000", 0.35)}, 0 0 ${50 * pulse}px ${alpha(c.bad, 0.6 * stalled)}`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: tall ? 14 : 18,
          }}
        >
          <span style={{ color: "#ffffff", fontSize: tall ? 64 : 84, display: "flex" }}>
            <FaIndustry />
          </span>
          <span style={{ color: c.text, fontSize: tall ? 34 : 38, fontWeight: 800, letterSpacing: "0.08em" }}>FAB</span>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: tall ? "6px 14px" : "8px 18px",
              borderRadius: 999,
              background: alpha(running, 0.22),
              border: `2px solid ${running}`,
            }}
          >
            <span style={{ width: 14, height: 14, borderRadius: 7, background: running, boxShadow: `0 0 12px ${running}` }} />
            <span style={{ color: "#ffffff", fontSize: tall ? 28 : 30, fontWeight: 800 }}>{stalled > 0.5 ? "Stalled" : "Running"}</span>
          </div>
        </Box>
      </Box>

      {/* the three points */}
      {points.map((p, i) => {
        const a = appear(t, p.at, 0.7)
        const box = L.cards[i]
        const warn = i === 2
        return (
          <Card
            key={i}
            c={c}
            left={box.x}
            top={box.y}
            width={box.w}
            height={box.h}
            radius={20}
            style={{
              ...rise(a, 30),
              boxShadow: warn ? `0 14px 40px ${alpha(c.bad, 0.25 + 0.25 * pulse)}` : undefined,
            }}
          >
            <Box
              left={tall ? 26 : 30}
              top={0}
              height={box.h}
              width={box.w - (tall ? 52 : 60)}
              style={{ display: "flex", alignItems: "center", gap: tall ? 28 : 26 }}
            >
              <IconTile colour={p.colour} size={L.icon} solid>
                {p.icon}
              </IconTile>
              <div style={{ fontSize: L.text, fontWeight: 800, lineHeight: 1.18, color: c.cardText, flex: 1 }}>{p.text}</div>
            </Box>
          </Card>
        )
      })}
    </>
  )
}
