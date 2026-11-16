import React from "react"
import { FaCircleCheck, FaFileSignature } from "react-icons/fa6"

import { alpha, appear, Box, drift, ease, Headline, mix, rise, type SceneProps } from "../../src/kit"

// A wall of twelve approval panels. They light up copper one after another while the big
// counter beside them ticks 1 to 12; then the label and note land and the wall keeps a soft glow.

const T_WALL = 0.2 // the dark wall appears
const T_FIRST = 0.6 // first panel lights
const STEP = 0.16 // gap between panels
const T_HEAD = 2.5 // label and note after the count
const N = 12

export default function Scene({ t, tall, c }: SceneProps) {
  const L = tall
    ? {
        num: { x: 70, y: 450, w: 940, h: 340 },
        numSize: 320,
        grid: { x: 70, y: 810, w: 940, h: 450 },
        cols: 4,
        gap: 18,
        id: 32,
        icon: 30,
        stamp: 46,
      }
    : {
        num: { x: 110, y: 350, w: 500, h: 560 },
        numSize: 380,
        grid: { x: 650, y: 360, w: 1160, h: 540 },
        cols: 4,
        gap: 24,
        id: 30,
        icon: 32,
        stamp: 58,
      }

  const rows = Math.ceil(N / L.cols)
  const cw = (L.grid.w - (L.cols - 1) * L.gap) / L.cols
  const ch = (L.grid.h - (rows - 1) * L.gap) / rows

  const wallIn = appear(t, T_WALL, 0.7)
  const lit = (i: number) => appear(t, T_FIRST + i * STEP, 0.35)
  const count = Array.from({ length: N }).reduce<number>((n, _, i) => n + (lit(i) > 0.5 ? 1 : 0), 0)
  const done = appear(t, T_FIRST + (N - 1) * STEP + 0.2, 0.6)
  const sweep = ((t - 3.2) * 0.45) % 1.3 // a slow glow travelling across the wall after the count

  const panelOff = mix(c.bg, "#9fb3cf", 0.14)

  return (
    <>
      <Headline
        c={c}
        t={t}
        tall={tall}
        at={T_HEAD}
        small={<span style={{ color: c.accent, fontWeight: 700 }}>Already in place</span>}
      >
        New approvals <span style={{ color: c.accent }}>secured</span>
      </Headline>

      {/* the big counter */}
      <Box
        left={L.num.x}
        top={L.num.y}
        width={L.num.w}
        height={L.num.h}
        style={{
          ...rise(appear(t, T_FIRST - 0.2, 0.5), 24),
          display: "flex",
          flexDirection: "column",
          alignItems: tall ? "center" : "flex-start",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            fontSize: L.numSize,
            fontWeight: 900,
            lineHeight: 0.9,
            letterSpacing: "-0.04em",
            color: c.accent,
            fontVariantNumeric: "tabular-nums",
            textShadow: `0 0 ${30 + 30 * done * (0.5 + 0.5 * drift(t, 2, 1.4))}px ${alpha(c.accent, 0.25 + 0.25 * done)}`,
          }}
        >
          {count}
        </div>
        {!tall ? (
          <div
            style={{
              ...rise(done, 16),
              marginTop: 24,
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "10px 24px",
              borderRadius: 999,
              background: alpha(c.good, 0.18),
              border: `2px solid ${c.good}`,
              color: "#ffffff",
              fontSize: 34,
              fontWeight: 800,
              whiteSpace: "nowrap",
            }}
          >
            <span style={{ color: c.good, display: "flex" }}>
              <FaCircleCheck />
            </span>
            Approved
          </div>
        ) : null}
      </Box>

      {/* the wall */}
      <Box
        left={L.grid.x - 18}
        top={L.grid.y - 18}
        width={L.grid.w + 36}
        height={L.grid.h + 36}
        style={{
          ...rise(wallIn, 30),
          borderRadius: 30,
          background: alpha(mix(c.bg, "#000000", 0.3), 0.7),
          border: `2px solid ${mix(alpha("#ffffff", 0.14), c.accent, done * 0.8)}`,
          boxShadow: `0 0 ${70 * done}px ${alpha(c.accent, 0.22 * done)}`,
        }}
      />
      {Array.from({ length: N }).map((_, i) => {
        const col = i % L.cols
        const row = Math.floor(i / L.cols)
        const p = lit(i)
        const stamp = ease(t, [T_FIRST + i * STEP + 0.1, T_FIRST + i * STEP + 0.5], [0, 1])
        // after the count, a soft wave of light passes along the wall
        const d = (col + row * 0.6) / (L.cols + rows * 0.6)
        const wave = t > 3.2 ? Math.max(0, 1 - Math.abs(sweep - d) * 5) : 0
        const fill = mix(panelOff, c.accent, p * (0.82 + 0.18 * wave))
        return (
          <Box
            key={i}
            left={L.grid.x + col * (cw + L.gap)}
            top={L.grid.y + row * (ch + L.gap)}
            width={cw}
            height={ch}
            style={{
              ...rise(wallIn, 30),
              borderRadius: 18,
              background: `linear-gradient(160deg, ${mix(fill, "#ffffff", 0.18 * p)} 0%, ${fill} 55%, ${mix(fill, c.accentDeep, 0.5 * p)} 100%)`,
              border: `2px solid ${p > 0.05 ? alpha("#ffffff", 0.25 + 0.2 * p) : alpha("#ffffff", 0.12)}`,
              boxShadow: `0 10px 26px ${alpha("#000000", 0.35)}, 0 0 ${36 * p + 20 * wave}px ${alpha(c.accent, 0.5 * p)}`,
              overflow: "hidden",
            }}
          >
            {/* document icon and number */}
            <Box
              left={tall ? 16 : 22}
              top={tall ? 14 : 20}
              style={{ display: "flex", alignItems: "center", gap: 10, color: p > 0.5 ? "#ffffff" : alpha("#ffffff", 0.45) }}
            >
              <span style={{ fontSize: L.icon, display: "flex" }}>
                <FaFileSignature />
              </span>
              <span style={{ fontSize: L.id, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{String(i + 1).padStart(2, "0")}</span>
            </Box>
            {/* filler lines of the document */}
            {!tall
              ? [0, 1].map((k) => (
                  <Box
                    key={k}
                    left={22}
                    top={ch - 58 + k * 22}
                    width={k === 0 ? cw * 0.5 : cw * 0.34}
                    height={10}
                    style={{ borderRadius: 5, background: alpha("#ffffff", 0.18 + 0.2 * p) }}
                  />
                ))
              : null}
            {/* the approval stamp */}
            <Box
              right={tall ? 14 : 22}
              bottom={tall ? 12 : 20}
              style={{
                opacity: stamp,
                transform: `scale(${1.25 - 0.25 * stamp})`,
                transformOrigin: "center",
                color: "#ffffff",
                fontSize: L.stamp,
                display: "flex",
                filter: `drop-shadow(0 4px 10px ${alpha("#000000", 0.3)})`,
              }}
            >
              <FaCircleCheck />
            </Box>
          </Box>
        )
      })}
    </>
  )
}
