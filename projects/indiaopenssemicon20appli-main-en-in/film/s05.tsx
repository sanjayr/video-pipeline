import React from "react"
import { FaPerson } from "react-icons/fa6"

import { alpha, appear, Box, countTo, drift, ease, Headline, mix, rise, type SceneProps } from "../../src/kit"

// A chip-making campus at dusk, seen from above. As the investment counts up to 7,503 crore,
// its production halls light up copper one by one. Then workers stream along the roads while
// the jobs counter fills, and finally the roads glow copper, linking the campus into one ecosystem.

const T_CAMPUS = 0.2 // the dark campus appears
const T_COUNT = 0.6 // the number starts counting
const D_COUNT = 2.8 // and lands at T_COUNT + D_COUNT
const T_HEAD = 2.6 // "Projected investment"
const T_JOBS = 4.4 // jobs card and workers
const T_ECO = 7.8 // the roads link up in copper

// kit's mix() returns "rgb(...)"; turn it back into hex so it can be mixed again
function hex(rgbText: string): string {
  const m = rgbText.match(/\d+/g) ?? ["0", "0", "0"]
  return "#" + m.slice(0, 3).map((v) => Number(v).toString(16).padStart(2, "0")).join("")
}
const mx = (a: string, b: string, k: number) => hex(mix(a, b, k))

type Hall ={ x: number; y: number; w: number; h: number; i: number }

function Campus({ t, w, h, cols, rows, id, c }: { t: number; w: number; h: number; cols: number; rows: number; id: string; c: SceneProps["c"] }) {
  const road = Math.round(Math.min(w / cols, h / rows) * 0.16)
  const pad = road
  const hw = (w - pad * 2 - (cols - 1) * road) / cols
  const hh = (h - pad * 2 - (rows - 1) * road) / rows
  const N = cols * rows
  // a fixed, orderly lighting order that sweeps across the campus
  const halls: Hall[] = []
  for (let r = 0; r < rows; r++)
    for (let k = 0; k < cols; k++) halls.push({ x: pad + k * (hw + road), y: pad + r * (hh + road), w: hw, h: hh, i: r * cols + (r % 2 ? cols - 1 - k : k) })

  const eco = appear(t, T_ECO, 1.2)
  const ground = mix(c.bg, "#000000", 0.25)
  const roadCol = mix(mx(c.bg, "#9fb3cf", 0.12), c.accent, eco * 0.75)
  const roof = mx(c.bg, "#9fb3cf", 0.42)
  const workers = appear(t, T_JOBS, 1.0)

  // road centre lines (horizontal and vertical)
  const hRoads = Array.from({ length: rows + 1 }, (_, r) => (r === 0 ? pad / 2 : r === rows ? h - pad / 2 : pad + r * (hh + road) - road / 2))
  const vRoads = Array.from({ length: cols + 1 }, (_, k) => (k === 0 ? pad / 2 : k === cols ? w - pad / 2 : pad + k * (hw + road) - road / 2))

  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} style={{ display: "block", overflow: "visible" }}>
      <defs>
        <linearGradient id={`win${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd9a8" />
          <stop offset="1" stopColor={c.accent} />
        </linearGradient>
        <filter id={`glow${id}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={road * 0.7} />
        </filter>
      </defs>
      <rect x={0} y={0} width={w} height={h} rx={26} fill={ground} stroke={alpha("#ffffff", 0.12)} strokeWidth={2} />

      {/* roads */}
      {hRoads.map((y, r) => (
        <rect key={`hr${r}`} x={pad / 2 - road * 0.18} y={y - road * 0.18} width={w - pad + road * 0.36} height={road * 0.36} rx={road * 0.18} fill={roadCol} />
      ))}
      {vRoads.map((x, k) => (
        <rect key={`vr${k}`} x={x - road * 0.18} y={pad / 2 - road * 0.18} width={road * 0.36} height={h - pad + road * 0.36} rx={road * 0.18} fill={roadCol} />
      ))}
      {eco > 0 ? (
        <g filter={`url(#glow${id})`} opacity={0.55 * eco * (0.75 + 0.25 * drift(t, 4, 1.4))}>
          {hRoads.map((y, r) => (
            <rect key={`hg${r}`} x={pad / 2} y={y - road * 0.2} width={w - pad} height={road * 0.4} fill={c.accent} />
          ))}
          {vRoads.map((x, k) => (
            <rect key={`vg${k}`} x={x - road * 0.2} y={pad / 2} width={road * 0.4} height={h - pad} fill={c.accent} />
          ))}
        </g>
      ) : null}

      {/* halls */}
      {halls.map((hall) => {
        const on = appear(t, T_COUNT + 0.15 + (hall.i / N) * (D_COUNT - 0.3), 0.45)
        const shimmer = 0.85 + 0.15 * drift(t, hall.i, 0.9)
        const bays = 4
        const bw = hall.w / bays
        return (
          <g key={hall.i}>
            {/* light spilling onto the ground */}
            <rect x={hall.x - road * 0.3} y={hall.y - road * 0.3} width={hall.w + road * 0.6} height={hall.h + road * 0.6} rx={12} fill={c.accent} opacity={0.3 * on * shimmer} filter={`url(#glow${id})`} />
            {/* roof */}
            <rect x={hall.x} y={hall.y} width={hall.w} height={hall.h} rx={8} fill={mix(roof, c.accent, on * 0.12)} stroke={alpha("#ffffff", 0.18 + 0.2 * on)} strokeWidth={2} />
            {/* roof bays with skylights */}
            {Array.from({ length: bays }).map((_, b) => {
              const bx = hall.x + b * bw
              return (
                <g key={b}>
                  {b > 0 ? <line x1={bx} y1={hall.y + 6} x2={bx} y2={hall.y + hall.h - 6} stroke={alpha("#000000", 0.35)} strokeWidth={2} /> : null}
                  <rect
                    x={bx + bw * 0.35}
                    y={hall.y + hall.h * 0.3}
                    width={bw * 0.3}
                    height={hall.h * 0.56}
                    rx={3}
                    fill={on > 0.02 ? `url(#win${id})` : mix(c.bg, "#000000", 0.4)}
                    opacity={0.25 + 0.75 * on * shimmer}
                  />
                </g>
              )
            })}
            {/* rooftop plant units along the top edge */}
            {[0.18, 0.5, 0.82].map((f, u) => (
              <rect key={u} x={hall.x + hall.w * f - hall.w * 0.07} y={hall.y + hall.h * 0.08} width={hall.w * 0.14} height={hall.h * 0.13} rx={2} fill={mix(roof, "#ffffff", 0.35)} />
            ))}
          </g>
        )
      })}

      {/* trucks bringing supplies along the outer roads */}
      {[0, 1, 2].map((k) => {
        const ph = (t * 0.07 + k / 3) % 1
        const perim = 2 * (w - pad) + 2 * (h - pad)
        let d = ph * perim
        let x = pad / 2
        let y = pad / 2
        let horiz = true
        if (d < w - pad) x += d
        else if ((d -= w - pad) < h - pad) (x = w - pad / 2), (y += d), (horiz = false)
        else if ((d -= h - pad) < w - pad) (x = w - pad / 2 - d), (y = h - pad / 2)
        else (d -= w - pad), (x = pad / 2), (y = h - pad / 2 - d), (horiz = false)
        const lw = road * 0.7
        const lh = road * 0.3
        return (
          <rect
            key={`tr${k}`}
            x={x - (horiz ? lw : lh) / 2}
            y={y - (horiz ? lh : lw) / 2}
            width={horiz ? lw : lh}
            height={horiz ? lh : lw}
            rx={3}
            fill="#e8eef5"
            opacity={appear(t, T_CAMPUS + 0.4, 0.8)}
          />
        )
      })}

      {/* workers streaming along the inner roads */}
      {workers > 0
        ? hRoads.slice(1, -1).flatMap((y, r) =>
            Array.from({ length: 9 }).map((_, k) => {
              const dir = r % 2 ? -1 : 1
              const ph = (((t * 0.06 * dir + k / 9 + r * 0.13) % 1) + 1) % 1
              const show = appear(t, T_JOBS + (k / 9) * 1.6, 0.4)
              return <circle key={`wk${r}-${k}`} cx={pad / 2 + ph * (w - pad)} cy={y + (k % 2 ? -1 : 1) * road * 0.05} r={road * 0.13} fill="#ffffff" opacity={show * 0.95} />
            }),
          )
        : null}
      {workers > 0
        ? vRoads.slice(1, -1).flatMap((x, q) =>
            Array.from({ length: 6 }).map((_, k) => {
              const dir = q % 2 ? 1 : -1
              const ph = (((t * 0.06 * dir + k / 6 + q * 0.21) % 1) + 1) % 1
              const show = appear(t, T_JOBS + 0.4 + (k / 6) * 1.6, 0.4)
              return <circle key={`wv${q}-${k}`} cx={x} cy={pad / 2 + ph * (h - pad)} r={road * 0.13} fill="#ffffff" opacity={show * 0.95} />
            }),
          )
        : null}
    </svg>
  )
}

export default function Scene({ t, tall, c }: SceneProps) {
  const L = tall
    ? {
        num: { x: 70, y: 400, w: 940, h: 240 },
        numSize: 190,
        crore: 64,
        campus: { x: 70, y: 660, w: 940, h: 420 },
        cols: 5,
        rows: 2,
        jobs: { x: 70, y: 1100, w: 940, h: 170 },
        jobsNum: 64,
        jobsText: 36,
        icons: 10,
        iconSize: 46,
      }
    : {
        num: { x: 110, y: 230, w: 760, h: 360 },
        numSize: 230,
        crore: 80,
        campus: { x: 930, y: 230, w: 880, h: 670 },
        cols: 4,
        rows: 3,
        jobs: { x: 110, y: 630, w: 760, h: 270 },
        jobsNum: 76,
        jobsText: 38,
        icons: 10,
        iconSize: 50,
      }

  const campusIn = appear(t, T_CAMPUS, 0.8)
  const countP = ease(t, [T_COUNT, T_COUNT + D_COUNT], [0, 1])
  const landed = appear(t, T_COUNT + D_COUNT - 0.1, 0.6)
  const jobsIn = appear(t, T_JOBS, 0.7)
  const jobsP = ease(t, [T_JOBS + 0.3, T_JOBS + 2.4], [0, 1])
  const glow = 0.5 + 0.5 * drift(t, 2, 1.3)

  return (
    <>
      <Headline c={c} t={t} tall={tall} at={T_HEAD}>
        Projected <span style={{ color: c.accent }}>investment</span>
      </Headline>

      {/* the big number */}
      <Box
        left={L.num.x}
        top={L.num.y}
        width={L.num.w}
        height={L.num.h}
        style={{
          ...rise(appear(t, T_COUNT - 0.3, 0.5), 24),
          display: "flex",
          flexDirection: tall ? "row" : "column",
          alignItems: tall ? "baseline" : "flex-start",
          justifyContent: "center",
          gap: tall ? 24 : 0,
        }}
      >
        <div
          style={{
            fontSize: L.numSize,
            fontWeight: 900,
            lineHeight: 0.95,
            letterSpacing: "-0.04em",
            color: c.accent,
            fontVariantNumeric: "tabular-nums",
            whiteSpace: "nowrap",
            textShadow: `0 0 ${30 + 30 * landed * glow}px ${alpha(c.accent, 0.25 + 0.25 * landed)}`,
          }}
        >
          ₹{countTo(7503, countP)}
        </div>
        <div style={{ fontSize: L.crore, fontWeight: 800, color: c.text, lineHeight: 1.1, marginTop: tall ? 0 : 8, letterSpacing: "-0.01em" }}>crore</div>
      </Box>

      {/* the campus */}
      <Box left={L.campus.x} top={L.campus.y} width={L.campus.w} height={L.campus.h} style={{ ...rise(campusIn, 30), filter: `drop-shadow(0 24px 50px ${alpha("#000000", 0.45)})` }}>
        <Campus t={t} w={L.campus.w} h={L.campus.h} cols={L.cols} rows={L.rows} id={tall ? "t" : "w"} c={c} />
      </Box>

      {/* jobs card */}
      <Box
        left={L.jobs.x}
        top={L.jobs.y}
        width={L.jobs.w}
        height={L.jobs.h}
        style={{
          ...rise(jobsIn, 30),
          borderRadius: 28,
          background: alpha(mx(c.bg, "#000000", 0.3), 0.75),
          border: `2px solid ${mix(mx(c.bg, "#ffffff", 0.16), c.accent, jobsP)}`,
          boxShadow: `0 18px 44px ${alpha("#000000", 0.4)}, 0 0 ${40 * jobsP}px ${alpha(c.accent, 0.2 * jobsP)}`,
          boxSizing: "border-box",
          padding: tall ? "18px 30px" : "30px 40px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: tall ? 10 : 22,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 18, whiteSpace: "nowrap" }}>
          <span style={{ fontSize: L.jobsText, fontWeight: 700, color: c.muted }}>Over</span>
          <span style={{ fontSize: L.jobsNum, fontWeight: 900, color: c.accent, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" }}>{countTo(7000, jobsP)}</span>
          <span style={{ fontSize: L.jobsText, fontWeight: 700, color: c.text }}>direct jobs expected</span>
        </div>
        <div style={{ display: "flex", gap: tall ? 30 : 22, alignItems: "center" }}>
          {Array.from({ length: L.icons }).map((_, k) => {
            const on = appear(t, T_JOBS + 0.3 + k * 0.2, 0.4)
            return (
              <span
                key={k}
                style={{
                  display: "flex",
                  fontSize: L.iconSize,
                  color: mix(mx(c.bg, "#ffffff", 0.28), c.accent, on),
                  transform: `translateY(${(1 - on) * 10}px)`,
                  filter: on > 0.5 ? `drop-shadow(0 0 8px ${alpha(c.accent, 0.5)})` : undefined,
                }}
              >
                <FaPerson />
              </span>
            )
          })}
        </div>
      </Box>
    </>
  )
}
