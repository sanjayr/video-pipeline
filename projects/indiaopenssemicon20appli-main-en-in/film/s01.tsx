import React from "react"
import { FaArrowUp, FaBoxOpen, FaCircleCheck, FaFlask, FaIndustry } from "react-icons/fa6"

import { alpha, appear, Box, Card, drift, ease, Headline, IconTile, Line, mix, rise, type SceneProps } from "../../src/kit"

export default function Scene({ t, tall, c }: SceneProps) {
  // The doorway: frame, sign, opening.
  const L = tall
    ? { fx: 190, fy: 650, fw: 700, fh: 520, sign: 76, wall: 26, card: { x: 70, y: 1210, w: 940, h: 180 } }
    : { fx: 1070, fy: 290, fw: 640, fh: 580, sign: 84, wall: 28, card: { x: 110, y: 470, w: 800, h: 250 } }

  const ox = L.fx + L.wall
  const oy = L.fy + L.sign
  const ow = L.fw - L.wall * 2
  const oh = L.fh - L.sign

  const frameIn = appear(t, 0.4, 0.8)
  const open = ease(t, [1.0, 2.8], [0, 1])
  const glow = open * (0.85 + 0.15 * drift(t, 1, 0.8))
  const insideA = appear(t, 3.4)
  const insideB = appear(t, 3.8)
  const cardIn = appear(t, 2.2, 0.8)
  const tick = appear(t, 5.0)
  const flow = appear(t, 5.4)

  const wallCol = mix(c.bg, "#ffffff", 0.14)
  const panelCol = mix(c.bg, "#9fb3cf", 0.3)
  const warm = mix(c.accent, "#ffffff", 0.45)

  const insideTile = (p: number, x: number, icon: React.ReactNode, label: string, row = 0) => (
    <div
      style={{
        position: "absolute",
        left: x,
        top: (tall ? 150 : 190) + row * ((tall ? 96 : 92) + 22),
        width: tall ? 260 : 230,
        height: tall ? 96 : 92,
        borderRadius: 18,
        background: alpha("#ffffff", 0.92),
        boxShadow: `0 10px 30px ${alpha(c.accentDeep, 0.35)}`,
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "0 18px",
        boxSizing: "border-box",
        color: c.cardText,
        fontSize: tall ? 34 : 30,
        fontWeight: 700,
        ...rise(p, 24),
      }}
    >
      <span style={{ color: c.accentDeep, fontSize: tall ? 36 : 32, display: "flex" }}>{icon}</span>
      {label}
    </div>
  )

  const tileW = tall ? 260 : 230
  const gap = 28
  const tilesLeft = (ow - tileW * 2 - gap) / 2

  return (
    <>
      <Headline c={c} t={t} tall={tall} small={<span style={{ color: c.accent, fontWeight: 700 }}>Chemical suppliers can now apply</span>}>
        Semicon 2.0 opens its doors
      </Headline>

      {/* light spilling out onto the floor */}
      <svg
        width={L.fw + 400}
        height={tall ? 70 : 60}
        style={{ position: "absolute", left: L.fx - 200, top: L.fy + L.fh, opacity: glow * 0.9 }}
      >
        <defs>
          <linearGradient id="spill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={warm} stopOpacity="0.75" />
            <stop offset="1" stopColor={c.accent} stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={`${200 + L.wall},0 ${200 + L.fw - L.wall},0 ${L.fw + 400},${tall ? 70 : 60} 0,${tall ? 70 : 60}`} fill="url(#spill)" />
      </svg>

      {/* frame */}
      <Box left={L.fx} top={L.fy} width={L.fw} height={L.fh} style={{ ...rise(frameIn, 30) }}>
        {/* outer glow once open */}
        <div
          style={{
            position: "absolute",
            left: L.wall,
            top: L.sign,
            width: ow,
            height: oh,
            boxShadow: `0 0 ${120 * glow}px ${40 * glow}px ${alpha(c.accent, 0.35)}`,
          }}
        />
        <div style={{ position: "absolute", inset: 0, background: wallCol, borderRadius: "18px 18px 0 0", border: `2px solid ${alpha("#ffffff", 0.18)}` }} />
        {/* sign */}
        <div
          style={{
            position: "absolute",
            left: L.wall,
            top: 14,
            width: ow,
            height: L.sign - 28,
            borderRadius: 10,
            background: mix(c.bg, "#000000", 0.25),
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 18,
            fontSize: tall ? 38 : 36,
            fontWeight: 800,
            letterSpacing: "0.14em",
            color: c.accent,
          }}
        >
          <span style={{ width: 12, height: 12, borderRadius: 6, background: open > 0.05 ? c.good : c.bad }} />
          SEMICON 2.0
        </div>

        {/* opening */}
        <div style={{ position: "absolute", left: L.wall, top: L.sign, width: ow, height: oh, overflow: "hidden", background: mix(c.bg, "#000000", 0.3) }}>
          {/* the lit room beyond */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              opacity: 0.15 + glow * 0.85,
              background: `radial-gradient(ellipse at 50% 45%, ${warm} 0%, ${c.accent} 45%, ${c.accentDeep} 100%)`,
            }}
          />
          {/* floor lines in perspective */}
          <svg width={ow} height={oh} style={{ position: "absolute", left: 0, top: 0, opacity: 0.35 * open }}>
            {[-3, -2, -1, 0, 1, 2, 3].map((k) => (
              <line key={k} x1={ow / 2 + k * 40} y1={oh * 0.55} x2={ow / 2 + k * 220} y2={oh} stroke="#ffffff" strokeWidth={2} />
            ))}
            {[0.62, 0.72, 0.85].map((f) => (
              <line key={f} x1={0} y1={oh * f} x2={ow} y2={oh * f} stroke="#ffffff" strokeWidth={1.5} />
            ))}
            <line x1={0} y1={oh * 0.55} x2={ow} y2={oh * 0.55} stroke="#ffffff" strokeWidth={2} />
          </svg>

          {/* members already inside */}
          {insideTile(insideA, tilesLeft, <FaIndustry />, "Fabs")}
          {insideTile(insideB, tilesLeft + tileW + gap, <FaBoxOpen />, "Packaging")}

          {/* the missing link: an empty place that the newcomer fills */}
          <div
            style={{
              position: "absolute",
              left: (ow - tileW) / 2,
              top: (tall ? 150 : 190) + (tall ? 96 : 92) + 22,
              width: tileW,
              height: tall ? 96 : 92,
              borderRadius: 18,
              border: `3px dashed ${alpha("#ffffff", 0.75 * (1 - appear(t, 5.8)))}`,
              boxSizing: "border-box",
              opacity: appear(t, 4.2),
            }}
          />
          <div style={{ position: "absolute", left: 0, top: 0, width: ow, height: oh, transform: `scale(${1 + 0.03 * Math.max(0, drift(t, 2, 1.6)) * appear(t, 6.4)})`, transformOrigin: "50% 60%" }}>
            {insideTile(appear(t, 5.8), (ow - tileW) / 2, <FaFlask />, "Chemicals", 1)}
          </div>

          {/* sliding doors */}
          {[0, 1].map((side) => {
            const dir = side === 0 ? -1 : 1
            return (
              <div
                key={side}
                style={{
                  position: "absolute",
                  left: side === 0 ? 0 : ow / 2,
                  top: 0,
                  width: ow / 2,
                  height: oh,
                  background: `linear-gradient(90deg, ${panelCol}, ${mix(panelCol, "#ffffff", 0.08)})`,
                  borderLeft: side === 1 ? `2px solid ${alpha("#000000", 0.4)}` : undefined,
                  transform: `translateX(${dir * open * (ow / 2 + 4)}px)`,
                  boxSizing: "border-box",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    left: "22%",
                    width: "56%",
                    top: "14%",
                    height: "34%",
                    borderRadius: 8,
                    background: alpha("#ffffff", 0.12),
                    border: `2px solid ${alpha("#ffffff", 0.2)}`,
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    [side === 0 ? "right" : "left"]: 18,
                    top: "52%",
                    width: 8,
                    height: 70,
                    borderRadius: 4,
                    background: alpha(c.accent, 0.9),
                  }}
                />
              </div>
            )
          })}
        </div>
      </Box>

      {/* the applicant */}
      <Card c={c} left={L.card.x} top={L.card.y} width={L.card.w} height={L.card.h} style={{ ...rise(cardIn, 0), transform: `translateX(${(1 - cardIn) * -60}px)` }}>
        <Box left={tall ? 30 : 36} top={tall ? 30 : 36} style={{ display: "flex", gap: tall ? 24 : 28, alignItems: "center" }}>
          <IconTile colour={c.accent} size={tall ? 120 : 110} solid>
            <FaFlask />
          </IconTile>
          <div>
            <div style={{ fontSize: tall ? 48 : 46, fontWeight: 800, color: c.cardText, lineHeight: 1.1 }}>Chemical suppliers</div>
            <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
              <Line width={tall ? 160 : 150} />
              <Line width={tall ? 110 : 100} />
              <Line width={tall ? 70 : 70} />
            </div>
          </div>
        </Box>
        {tall ? null : (
          <Box left={36} top={170} style={{ display: "flex", alignItems: "center", gap: 14, ...rise(tick, 16) }}>
            <span style={{ color: c.good, fontSize: 38, display: "flex" }}>
              <FaCircleCheck />
            </span>
            <span style={{ fontSize: 34, fontWeight: 700, color: c.cardText }}>Can now apply</span>
          </Box>
        )}
        {tall ? (
          <Box right={30} top={56} style={{ display: "flex", alignItems: "center", gap: 10, ...rise(tick, 16) }}>
            <span style={{ color: c.good, fontSize: 64, display: "flex", transform: `scale(${1 + 0.05 * drift(t, 3, 1.4)})` }}>
              <FaCircleCheck />
            </span>
          </Box>
        ) : (
          <Box right={36} top={36} style={{ ...rise(tick, 16) }}>
            <div
              style={{
                padding: "10px 20px",
                borderRadius: 999,
                background: alpha(c.good, 0.15),
                color: mix(c.good, "#000000", 0.25),
                fontSize: 28,
                fontWeight: 800,
                letterSpacing: "0.04em",
              }}
            >
              NEW
            </div>
          </Box>
        )}
      </Card>

      {/* flow from applicant into the door */}
      {tall ? (
        <Box left={540 - 28} top={L.fy + L.fh + 4} width={56} height={36} style={{ opacity: flow, display: "flex", justifyContent: "center", color: c.accent, fontSize: 32, transform: `translateY(${-4 * ((t * 1.2) % 1)}px)` }}>
          <FaArrowUp />
        </Box>
      ) : (
        <>
          {Array.from({ length: 6 }).map((_, i) => {
            const x0 = L.card.x + L.card.w + 20
            const x1 = L.fx + L.wall + 10
            const ph = ((t * 0.55 + i / 6) % 1)
            const x = x0 + (x1 - x0) * ph
            const fade = Math.min(1, ph * 5, (1 - ph) * 5)
            return (
              <Box
                key={i}
                left={x - 9}
                top={L.card.y + L.card.h / 2 - 9}
                width={18}
                height={18}
                style={{ borderRadius: 9, background: c.accent, opacity: flow * fade, boxShadow: `0 0 16px ${alpha(c.accent, 0.8)}` }}
              />
            )
          })}
        </>
      )}
    </>
  )
}
