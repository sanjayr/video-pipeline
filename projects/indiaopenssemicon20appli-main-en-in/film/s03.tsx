import React from "react"
import { FaBoxOpen, FaCircleCheck, FaFlask, FaIndustry } from "react-icons/fa6"

import { alpha, appear, Box, drift, ease, Headline, mix, rise, type SceneProps } from "../../src/kit"

// One programme, three connected stations: Chemicals -> Fab -> Packaging.
// Fab and packaging are already in; the chemical station slides into the empty slot,
// the copper pipe joins it to the line, and supply flows through all three.

const T_SLOT = 1.0 // empty slot shows
const T_CHEM = 1.6 // chemical station slides in
const T_PIPE = 3.0 // pipe from chemicals to fab draws
const T_FLOW = 4.0 // supply flows
const T_ONE = 5.4 // the programme frame closes around all three
const T_SUB = 5.0 // subline

function ChemArt({ t, id }: { t: number; id: string }) {
  const lvl = 0.62 + 0.03 * drift(t, 7, 1.2)
  return (
    <svg viewBox="0 0 200 150" width="100%" height="100%" style={{ display: "block" }}>
      <defs>
        <linearGradient id={`liq${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2b27a" />
          <stop offset="1" stopColor="#b25e22" />
        </linearGradient>
      </defs>
      {/* drums */}
      {[18, 62].map((x, i) => (
        <g key={i}>
          <rect x={x} y={52} width={38} height={86} rx={6} fill="#c9d3df" stroke="#8ea0b6" strokeWidth={2} />
          <rect x={x} y={70} width={38} height={4} fill="#8ea0b6" />
          <rect x={x} y={114} width={38} height={4} fill="#8ea0b6" />
          <ellipse cx={x + 19} cy={52} rx={19} ry={5} fill="#dfe6ee" stroke="#8ea0b6" strokeWidth={2} />
        </g>
      ))}
      {/* flask */}
      <path d="M128 30 h28 v34 l30 60 a8 8 0 0 1 -7 12 h-74 a8 8 0 0 1 -7 -12 l30 -60 z" fill="#eef3f8" stroke="#8ea0b6" strokeWidth={3} />
      <clipPath id={`fl${id}`}>
        <path d="M128 30 h28 v34 l30 60 a8 8 0 0 1 -7 12 h-74 a8 8 0 0 1 -7 -12 l30 -60 z" />
      </clipPath>
      <rect x={90} y={30 + 106 * (1 - lvl)} width={110} height={140} fill={`url(#liq${id})`} clipPath={`url(#fl${id})`} />
      {[0, 1, 2].map((k) => {
        const ph = (t * 0.5 + k / 3) % 1
        return <circle key={k} cx={132 + k * 10} cy={128 - ph * 50} r={3 + k} fill="#ffffff" opacity={0.7 * (1 - ph)} />
      })}
      <rect x={124} y={24} width={36} height={8} rx={3} fill="#8ea0b6" />
    </svg>
  )
}

function FabArt({ t, id }: { t: number; id: string }) {
  const scan = 30 + ((t * 0.35) % 1) * 90
  return (
    <svg viewBox="0 0 200 150" width="100%" height="100%" style={{ display: "block" }}>
      <defs>
        <radialGradient id={`wf${id}`} cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#f6e2cf" />
          <stop offset="0.45" stopColor="#d99a62" />
          <stop offset="1" stopColor="#8a4a1c" />
        </radialGradient>
        <clipPath id={`wc${id}`}>
          <circle cx={100} cy={75} r={62} />
        </clipPath>
      </defs>
      <circle cx={100} cy={75} r={62} fill={`url(#wf${id})`} stroke="#8a4a1c" strokeWidth={2} />
      <g clipPath={`url(#wc${id})`}>
        {Array.from({ length: 11 }).map((_, k) => (
          <React.Fragment key={k}>
            <line x1={38 + k * 12.4} y1={0} x2={38 + k * 12.4} y2={150} stroke="#5a2e10" strokeOpacity={0.35} strokeWidth={1.2} />
            <line x1={0} y1={13 + k * 12.4} x2={200} y2={13 + k * 12.4} stroke="#5a2e10" strokeOpacity={0.35} strokeWidth={1.2} />
          </React.Fragment>
        ))}
        <rect x={30} y={scan - 3} width={140} height={6} fill="#ffffff" opacity={0.55} />
      </g>
      <rect x={92} y={10} width={16} height={6} fill="#ffffff" />
    </svg>
  )
}

function PackArt({ t }: { t: number }) {
  const lift = 3 * drift(t, 9, 1)
  return (
    <svg viewBox="0 0 200 150" width="100%" height="100%" style={{ display: "block" }}>
      {/* pins */}
      {Array.from({ length: 6 }).map((_, k) => (
        <React.Fragment key={k}>
          <rect x={58 + k * 15} y={20 + lift} width={7} height={18} rx={2} fill="#b8c4d2" />
          <rect x={58 + k * 15} y={112 + lift} width={7} height={18} rx={2} fill="#b8c4d2" />
          <rect x={30} y={45 + k * 12 + lift} width={18} height={7} rx={2} fill="#b8c4d2" />
          <rect x={152} y={45 + k * 12 + lift} width={18} height={7} rx={2} fill="#b8c4d2" />
        </React.Fragment>
      ))}
      <rect x={46} y={36 + lift} width={108} height={78} rx={8} fill="#1d2a3c" stroke="#3b4c63" strokeWidth={2} />
      <rect x={76} y={55 + lift} width={48} height={40} rx={4} fill="#c87533" opacity={0.9} />
      <circle cx={58} cy={48 + lift} r={4} fill="#3b4c63" />
    </svg>
  )
}

export default function Scene({ t, tall, c }: SceneProps) {
  const L = tall
    ? { frame: { x: 70, y: 520, w: 940, h: 740 }, st: { y: 610, w: 280, h: 600 }, xs: [100, 400, 700], art: 250, label: 34, status: 28, icon: 30, head: 30 }
    : { frame: { x: 110, y: 320, w: 1700, h: 580 }, st: { y: 420, w: 440, h: 440 }, xs: [180, 740, 1300], art: 210, label: 40, status: 30, icon: 34, head: 30 }

  const frameIn = appear(t, 0.3, 0.8)
  const fabIn = appear(t, 0.5, 0.7)
  const packIn = appear(t, 0.75, 0.7)
  const slotIn = appear(t, T_SLOT, 0.6)
  const chemIn = appear(t, T_CHEM, 0.9)
  const pipeA = ease(t, [T_PIPE, T_PIPE + 0.9], [0, 1])
  const flow = appear(t, T_FLOW, 0.6)
  const one = appear(t, T_ONE, 0.9)
  const pulse = 0.5 + 0.5 * drift(t, 3, 1.6)

  const steel = mix(c.bg, "#9fb3cf", 0.22)
  const pipeY = L.st.y + 40 + L.art / 2 // through the middle of the pictures
  const pipeH = tall ? 22 : 26

  const stations = [
    { key: "chem", name: "Chemicals", icon: <FaFlask />, art: <ChemArt t={t} id={tall ? "t" : "w"} />, p: chemIn, on: appear(t, T_ONE + 0.2) },
    { key: "fab", name: "Fab", icon: <FaIndustry />, art: <FabArt t={t} id={tall ? "t" : "w"} />, p: fabIn, on: appear(t, T_ONE + 0.5) },
    { key: "pack", name: "Packaging", icon: <FaBoxOpen />, art: <PackArt t={t} />, p: packIn, on: appear(t, T_ONE + 0.8) },
  ]

  // pipe segments between station edges
  const seg = (i: number) => ({ x0: L.xs[i] + L.st.w - 6, x1: L.xs[i + 1] + 6 })
  const pipe = (i: number, grow: number, live: number) => {
    const s = seg(i)
    const w = (s.x1 - s.x0) * grow
    return (
      <Box key={`pipe${i}`} left={s.x0} top={pipeY - pipeH / 2} width={s.x1 - s.x0} height={pipeH}>
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: w,
            height: pipeH,
            borderRadius: pipeH / 2,
            background: `linear-gradient(180deg, ${mix(c.accent, "#ffffff", 0.45)} 0%, ${c.accent} 45%, ${c.accentDeep} 100%)`,
            boxShadow: `0 0 ${18 + 22 * live * pulse}px ${alpha(c.accent, 0.35 + 0.35 * live)}`,
          }}
        />
        {/* supply pellets */}
        {Array.from({ length: 3 }).map((_, k) => {
          const ph = (t * 0.7 + k / 3) % 1
          const fade = Math.min(1, ph * 6, (1 - ph) * 6)
          return (
            <div
              key={k}
              style={{
                position: "absolute",
                left: ph * (s.x1 - s.x0) - 8,
                top: pipeH / 2 - 8,
                width: 16,
                height: 16,
                borderRadius: 8,
                background: "#ffffff",
                opacity: live * fade * 0.95,
                boxShadow: `0 0 12px #ffffff`,
              }}
            />
          )
        })}
      </Box>
    )
  }

  return (
    <>
      <Headline
        c={c}
        t={t}
        tall={tall}
        small={<span style={{ color: c.accent, fontWeight: 700, opacity: appear(t, T_SUB, 0.7) }}>Joining fabs and packaging firms</span>}
      >
        Chemical suppliers are <span style={{ color: c.accent }}>in</span>
      </Headline>

      {/* the programme frame */}
      <Box
        left={L.frame.x}
        top={L.frame.y}
        width={L.frame.w}
        height={L.frame.h}
        style={{
          ...rise(frameIn, 24),
          borderRadius: 28,
          border: `3px solid ${mix(alpha("#ffffff", 0.16), c.accent, one)}`,
          background: alpha(c.accent, 0.04 + 0.06 * one),
          boxShadow: `0 0 ${60 * one}px ${alpha(c.accent, 0.25 * one)}`,
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 34,
            top: -26,
            padding: "6px 22px",
            borderRadius: 999,
            background: mix(c.bg, c.accent, 0.12 + 0.88 * one),
            border: `2px solid ${c.accent}`,
            color: "#ffffff",
            fontSize: L.head,
            fontWeight: 800,
            letterSpacing: "0.12em",
            whiteSpace: "nowrap",
          }}
        >
          SEMICON 2.0{one > 0.5 ? " · ONE PROGRAMME" : ""}
        </div>
      </Box>

      {/* pipes, behind the stations */}
      {pipe(1, 1, Math.max(appear(t, 1.2), flow))}
      {pipe(0, pipeA, flow)}

      {/* empty slot that the chemical station fills */}
      <Box
        left={L.xs[0]}
        top={L.st.y}
        width={L.st.w}
        height={L.st.h}
        style={{
          borderRadius: 24,
          border: `4px dashed ${alpha("#ffffff", 0.55)}`,
          boxSizing: "border-box",
          opacity: slotIn * (1 - chemIn),
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: alpha("#ffffff", 0.6),
          fontSize: tall ? 80 : 96,
          fontWeight: 800,
        }}
      >
        ?
      </Box>

      {stations.map((s, i) => {
        const isChem = i === 0
        const enter = isChem
          ? { opacity: Math.min(1, s.p * 1.5), transform: `translateX(${(1 - s.p) * -120}px)` }
          : rise(s.p, 30)
        const live = isChem ? Math.max(s.on, 0) : Math.max(appear(t, 1.2), s.on)
        const glowNew = isChem ? appear(t, T_CHEM + 0.6) : 0
        return (
          <Box key={s.key} left={L.xs[i]} top={L.st.y} width={L.st.w} height={L.st.h} style={enter}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: 24,
                background: isChem ? mix(steel, c.accent, 0.22) : steel,
                border: `2px solid ${isChem ? alpha(c.accent, 0.4 + 0.6 * glowNew) : alpha("#ffffff", 0.2)}`,
                boxShadow: `0 18px 44px ${alpha("#000000", 0.4)}${isChem ? `, 0 0 ${30 + 24 * pulse * glowNew}px ${alpha(c.accent, 0.45 * glowNew)}` : ""}`,
              }}
            />
            {/* picture window */}
            <div
              style={{
                position: "absolute",
                left: tall ? 18 : 30,
                right: tall ? 18 : 30,
                top: 40,
                height: L.art,
                borderRadius: 16,
                background: mix(c.bg, "#000000", 0.25),
                padding: tall ? 10 : 14,
                boxSizing: "border-box",
              }}
            >
              {s.art}
            </div>
            {/* name */}
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 40 + L.art + (tall ? 34 : 30),
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
                color: "#ffffff",
                fontSize: L.label,
                fontWeight: 800,
              }}
            >
              <span style={{ color: c.accent, fontSize: L.icon, display: "flex" }}>{s.icon}</span>
              {s.name}
            </div>
            {/* status */}
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: tall ? 34 : 34,
                display: "flex",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: tall ? "6px 16px" : "8px 20px",
                  borderRadius: 999,
                  background: alpha(isChem && live < 0.5 ? c.accent : c.good, 0.2),
                  border: `2px solid ${isChem && live < 0.5 ? c.accent : c.good}`,
                  color: "#ffffff",
                  fontSize: L.status,
                  fontWeight: 800,
                  whiteSpace: "nowrap",
                }}
              >
                {isChem && live < 0.5 ? (
                  <>NEW</>
                ) : (
                  <>
                    <span style={{ color: c.good, display: "flex", fontSize: L.status + 2 }}>
                      <FaCircleCheck />
                    </span>
                    {isChem ? "Joined" : "In programme"}
                  </>
                )}
              </div>
            </div>
          </Box>
        )
      })}
    </>
  )
}
