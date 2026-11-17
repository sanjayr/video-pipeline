import React from "react"

import { alpha, atlasPoint, between, mix, Rise, route, type Colours, type View } from "../../src/kit"

/** What every scene of this film shares: its colours for the oil's origins, its type, its sea routes and its small parts. */

export const INK = { red: "#E5484D", teal: "#56C7D8", purple: "#9D7CF2", amber: "#F2A33A" }

/** The film's headline type: condensed capitals. */
export function caps(c: Colours, size: number): React.CSSProperties {
  return { fontFamily: `Bahnschrift, ${c.look.display}`, fontStretch: "condensed", fontWeight: 700, fontSize: size, letterSpacing: "0.012em", textTransform: "uppercase", lineHeight: 1.08, whiteSpace: "nowrap" }
}

/** The tall stage sees a narrower piece of the map: close in so the story's region still fills it. */
export function fit(view: View, tall: boolean, lon?: number, lat?: number): View {
  return tall ? { lon: lon ?? view.lon, lat: lat ?? view.lat, span: view.span * 0.6 } : view
}

/** Sea routes, as places a tanker passes ([longitude, latitude]). Illustrative: they keep to the sea, not to a real voyage. */
const EAST = (south: number): [number, number][] => [[22, -36.5 - south], [32, -31 - south], [38.5, -24], [42.3, -13], [45, -4], [52, 6], [62, 15.5], [69.6, 22.4]]
export const ROUTES: Record<string, [number, number][]> = {
  russia: [[28.7, 60.3], [24, 59.6], [19, 57.5], [14.5, 55.2], [11.5, 56.6], [9.5, 58], [4, 56], [1.6, 51], [-4, 49.3], [-7, 47.5], [-10.5, 43.5], [-10.5, 38], [-7.5, 36], [-5.5, 36], [-2, 36.3], [5, 37.7], [11.5, 37.3], [22, 34.2], [32.3, 31.7], [32.55, 29.9], [35.5, 25], [38.5, 20.5], [41.5, 15.5], [43.3, 12.6], [48, 12.5], [54, 14], [62, 18.5], [69.6, 22.4]],
  gulf: [[48.8, 29.8], [50.5, 27.6], [52.6, 26.3], [56.4, 26.5], [58.6, 24.8], [63, 23.4], [69.6, 22.4]],
  guyana: [[-57.5, 7.6], [-45, 3], [-30, -8], [-10, -25], [14.5, -36.4], ...EAST(0)],
  venezuela: [[-64.8, 10.4], [-60.5, 11.6], [-55, 9.2], [-44, 1.6], [-29, -9.6], [-9, -26.6], [14.5, -37.1], ...EAST(0.6)],
  brazil: [[-43, -24], [-30, -29], [-5, -34.5], [15, -37.8], ...EAST(1.2)],
  angola: [[12.8, -8.8], [10.6, -18], [12.6, -30], [16.5, -36], ...EAST(-1)],
  blacksea: [[37.8, 44.6], [34, 43.4], [30.5, 42], [29.15, 41.25], [28.9, 40.9], [27.6, 40.6], [26.2, 40.1], [25.4, 38.6], [26.2, 36], [29, 33.3], [32.2, 31.8], [32.5, 29.9], [35.3, 25.2], [38.3, 20.7], [41.3, 15.7], [43.2, 12.7], [48, 12.1], [54.4, 13.2], [62.4, 17.6], [69.6, 22.2]],
}

/** Tankers under way on a finished route: `count` dots that travel it over and over. Put it inside <Lines>. */
export const Ships: React.FC<{ view: View; W: number; H: number; name: string; t: number; from: number; colour: string; count?: number; speed?: number; r?: number }> = ({ view, W, H, name, t, from, colour, count = 5, speed = 0.07, r = 7 }) => {
  if (t < from) return null
  const line = route(view, W, H, ROUTES[name])
  const shown = Math.min(1, (t - from) / 0.6)
  return (
    <>
      {Array.from({ length: count }, (_, k) => {
        const p = ((t - from) * speed + k / count) % 1
        const q = line.at(p)
        return <circle key={k} cx={q.x} cy={q.y} r={r} fill={mix(colour, "#FFFFFF", 0.7)} opacity={shown * Math.min(1, p * 12, (1 - p) * 12)} />
      })}
    </>
  )
}

/** The card that opens an act: a small spaced line, a rule that draws, and the act's name. */
export const ActCard: React.FC<{ c: Colours; t: number; from: number; to: number; W: number; H: number; tall: boolean; act: string; children: React.ReactNode }> = ({ c, t, from, to, W, H, tall, act, children }) => {
  const size = tall ? 76 : 88
  const top = H * (tall ? 0.42 : 0.44)
  const shown = between(t, from, to, 0.6, 0.35)
  return (
    <>
      <div style={{ position: "absolute", left: 0, width: W, top: top - 64, textAlign: "center", fontFamily: c.look.mono, fontSize: 24, fontWeight: 500, letterSpacing: "0.5em", textTransform: "uppercase", color: alpha(INK.amber, 0.9), opacity: shown }}>{act}</div>
      <div style={{ position: "absolute", left: W / 2 - 130 * shown, top: top - 16, width: 260 * shown, height: 2, background: alpha(c.text, 0.35) }} />
      <div style={{ ...caps(c, size), position: "absolute", left: 0, width: W, top: top + 4, textAlign: "center", color: c.text }}>
        <Rise p={between(t, from + 0.2, to)}>{children}</Rise>
      </div>
    </>
  )
}

/** A refinery at night, flat: tanks, columns of different heights, a pipe rack and a flare. 1000 x 420 units, `width` wide. */
export const Refinery: React.FC<{ c: Colours; left: number; top: number; width: number; t: number; from: number }> = ({ c, left, top, width, t, from }) => {
  const body = mix(c.bg, c.text, 0.3)
  const columns: [number, number, number][] = [[330, 250, 26], [392, 330, 30], [452, 210, 24], [506, 290, 28], [566, 180, 24], [622, 240, 26]]
  const grow = (k: number) => Math.max(0, Math.min(1, (t - from - k * 0.09) / 0.6))
  const ease = (p: number) => 1 - (1 - p) * (1 - p)
  return (
    <svg width={width} height={width * 0.42} viewBox="0 0 1000 420" style={{ position: "absolute", left, top, overflow: "visible" }}>
      <rect x={20} y={398} width={960} height={5} fill={alpha(c.text, 0.3)} />
      {[40, 122, 204].map((x, k) => (
        <rect key={x} x={x} y={398 - 62 * ease(grow(k))} width={70} height={62 * ease(grow(k))} rx={10} fill={body} />
      ))}
      <rect x={300} y={352} width={420} height={8} fill={body} opacity={ease(grow(3))} />
      {columns.map(([x, h, w], k) => (
        <React.Fragment key={x}>
          <rect x={x} y={398 - h * ease(grow(k + 2))} width={w} height={h * ease(grow(k + 2))} rx={w / 2} fill={body} />
          {[0.25, 0.5, 0.75].map((share) => (
            <rect key={share} x={x + w / 2 - 3} y={398 - h * share} width={6} height={6} fill="#FFD9A0" opacity={grow(k + 2) >= 1 ? 0.9 : 0} />
          ))}
        </React.Fragment>
      ))}
      <rect x={842} y={398 - 340 * ease(grow(8))} width={10} height={340 * ease(grow(8))} fill={body} />
      <circle cx={847} cy={48} r={34 * ease(grow(11))} fill={alpha(INK.amber, 0.28)} />
      <circle cx={847} cy={48} r={17 * ease(grow(11))} fill="#FFC27A" />
    </svg>
  )
}

/** A price tag with one word on it, swinging to rest. */
export const PriceTag: React.FC<{ c: Colours; left: number; top: number; width: number; p: number; children: string }> = ({ c, left, top, width, p, children }) => (
  <div style={{ position: "absolute", left, top, width, height: width * 0.36, opacity: Math.min(1, p * 3), transform: `rotate(${(-30 + 23 * p).toFixed(2)}deg) scale(${(0.8 + 0.2 * p).toFixed(3)})`, transformOrigin: "88% 50%" }}>
    <svg width={width} height={width * 0.36} viewBox="0 0 500 180" style={{ position: "absolute", left: 0, top: 0 }}>
      <path d="M14,14 L400,14 L486,90 L400,166 L14,166 Z" fill="#F1E6C8" />
      <circle cx={430} cy={90} r={13} fill={c.bg} />
    </svg>
    <div style={{ ...caps(c, width * 0.17), position: "absolute", left: width * 0.07, top: 0, height: width * 0.36, display: "flex", alignItems: "center", color: INK.red }}>{children}</div>
  </div>
)

/** The place a share `p` of the way along a route, as [longitude, latitude], smoothed so a camera can follow it. */
export function along(name: string, p: number): [number, number] {
  const places = ROUTES[name]
  const lengths = places.slice(1).map((q, i) => Math.hypot(q[0] - places[i][0], q[1] - places[i][1]))
  const total = lengths.reduce((a, b) => a + b, 0)
  const one = (share: number): [number, number] => {
    let want = Math.max(0, Math.min(1, share)) * total
    for (let i = 0; i < lengths.length; i++) {
      if (want <= lengths[i] || i === lengths.length - 1) {
        const u = Math.min(1, want / (lengths[i] || 1))
        return [places[i][0] + (places[i + 1][0] - places[i][0]) * u, places[i][1] + (places[i + 1][1] - places[i][1]) * u]
      }
      want -= lengths[i]
    }
    return places[places.length - 1]
  }
  let lon = 0
  let lat = 0
  for (let k = -6; k <= 6; k++) {
    const q = one(p + k * 0.025)
    lon += q[0] / 13
    lat += q[1] / 13
  }
  return [lon, lat]
}

/** A sea route growing from its start, with a bright tip while it travels. Put it inside <Lines>. */
export const Trail: React.FC<{ view: View; W: number; H: number; name: keyof typeof ROUTES | string; p: number; colour: string; width?: number; dim?: number }> = ({ view, W, H, name, p, colour, width = 6, dim = 1 }) => {
  if (p <= 0.001) return null
  const line = route(view, W, H, ROUTES[name])
  const tip = line.at(p)
  return (
    <>
      <path d={line.d} fill="none" stroke={alpha(colour, 0.9 * dim)} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - Math.min(1, p)} />
      {p < 0.995 ? <circle cx={tip.x} cy={tip.y} r={width * 1.5} fill={mix(colour, "#FFFFFF", 0.55)} /> : null}
    </>
  )
}

export const Lines: React.FC<{ W: number; H: number; children: React.ReactNode }> = ({ W, H, children }) => (
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>{children}</svg>
)

/** The colour of deep water behind the map, lightest where the story is. */
export const Sea: React.FC<{ W: number; H: number; x?: number; y?: number; colour?: string }> = ({ W, H, x = 0.6, y = 0.5, colour = "#0F4A4F" }) => (
  <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, background: `radial-gradient(ellipse ${W * 0.62}px ${H * 0.7}px at ${x * 100}% ${y * 100}%, ${alpha(colour, 0.6)}, ${alpha(colour, 0)} 100%)` }} />
)

/** The film's caption block: a small line in spaced capitals over one large line. On screen between `from` and `to`. */
export const Tag: React.FC<{ c: Colours; t: number; from: number; to: number; left: number; top: number; size: number; small?: string; colour?: string; children: React.ReactNode }> = ({ c, t, from, to, left, top, size, small, colour, children }) => (
  <div style={{ position: "absolute", left, top }}>
    <div style={{ fontFamily: c.look.mono, fontSize: Math.max(20, size * 0.26), lineHeight: 1.3, height: Math.max(20, size * 0.26) * 1.3, fontWeight: 500, letterSpacing: "0.2em", textTransform: "uppercase", color: alpha(INK.amber, 0.9), whiteSpace: "nowrap", marginBottom: size * 0.14, opacity: between(t, from, to, 0.5, 0.25), textShadow: `0 0 18px ${c.bg}, 0 0 6px ${c.bg}` }}>{small ?? ""}</div>
    <div style={{ ...caps(c, size), color: colour ?? c.text, textShadow: `0 0 26px ${c.bg}, 0 0 8px ${c.bg}` }}>
      <Rise p={between(t, from + 0.12, to)}>{children}</Rise>
    </div>
  </div>
)

/** A place on the map marked with a dot that lands. */
export const Dot: React.FC<{ view: View; W: number; H: number; at: [number, number]; p: number; colour: string; r?: number }> = ({ view, W, H, at, p, colour, r = 9 }) => {
  if (p <= 0.001) return null
  const q = atlasPoint(view, W, H, at[0], at[1])
  return (
    <>
      <circle cx={q.x} cy={q.y} r={r * (2.6 - 1.6 * p)} fill="none" stroke={alpha(colour, 0.5 * p)} strokeWidth={2} />
      <circle cx={q.x} cy={q.y} r={r * p} fill={colour} />
    </>
  )
}

/** A flat flag, `width` wide and two thirds as high. */
export const Flag: React.FC<{ of: "RUS" | "IND"; left: number; top: number; width: number; p: number }> = ({ of, left, top, width, p }) => {
  const h = (width * 2) / 3
  const bands = of === "RUS" ? ["#FFFFFF", "#1C4FA8", "#D8342B"] : ["#FF9933", "#FFFFFF", "#138808"]
  return (
    <svg width={width} height={h} viewBox="0 0 300 200" style={{ position: "absolute", left, top, opacity: p, transform: `translateY(${(1 - p) * 26}px) scale(${0.94 + 0.06 * p})`, borderRadius: 10, overflow: "hidden" }}>
      {bands.map((fill, i) => (
        <rect key={i} x={0} y={(i * 200) / 3} width={300} height={200 / 3 + 0.5} fill={fill} />
      ))}
      {of === "IND" ? (
        <g stroke="#0A2A8A" fill="none">
          <circle cx={150} cy={100} r={27} strokeWidth={3.4} />
          {Array.from({ length: 24 }, (_, i) => {
            const a = (i * Math.PI) / 12
            return <line key={i} x1={150} y1={100} x2={150 + 26 * Math.cos(a)} y2={100 + 26 * Math.sin(a)} strokeWidth={1.3} />
          })}
          <circle cx={150} cy={100} r={4.5} fill="#0A2A8A" stroke="none" />
        </g>
      ) : null}
    </svg>
  )
}

/** The small note that the routes are drawn to explain, not to scale a voyage. */
export const Note: React.FC<{ c: Colours; W: number; H: number; tall: boolean; p: number; children?: React.ReactNode }> = ({ c, W, H, tall, p, children = "Illustrative routes" }) => (
  <div style={{ position: "absolute", left: tall ? 70 : 110, top: tall ? H - 690 : H - 190, fontFamily: c.look.mono, fontSize: 20, letterSpacing: "0.08em", color: alpha(c.text, 0.45), opacity: p }}>{children}</div>
)

/* ---- parts added for Act Two ---- */

/** Short lanes inside the Gulf, from each exporter's coast to the strait. Illustrative. */
ROUTES.kuwait = [[48.3, 29.0], [50.3, 27.7], [52.6, 26.5], [55.2, 26.2], [56.4, 26.5]]
ROUTES.saudi = [[50.4, 26.9], [51.6, 26.9], [53.6, 26.2], [55.3, 26.1], [56.4, 26.5]]
ROUTES.qatar = [[51.9, 26.2], [53, 26.3], [54.8, 26.0], [56.4, 26.5]]
ROUTES.uae = [[54.2, 24.8], [54.6, 25.5], [55.3, 26.0], [56.4, 26.5]]

/** A finished route shown broken: dashes in place of a solid line, for a lane that can no longer be counted on. */
export const Broken: React.FC<{ view: View; W: number; H: number; name: string; colour: string; width?: number; p?: number; march?: number }> = ({ view, W, H, name, colour, width = 6, p = 1, march = 0 }) =>
  p <= 0.001 ? null : <path d={route(view, W, H, ROUTES[name]).d} fill="none" stroke={alpha(colour, p)} strokeWidth={width} strokeLinecap="butt" strokeDasharray={`${width * 2.6} ${width * 2.2}`} strokeDashoffset={-march} />

/** A name set on the map at a place, small and spaced. */
export const Place: React.FC<{ c: Colours; view: View; W: number; H: number; at: [number, number]; p?: number; colour?: string; size?: number; children: React.ReactNode }> = ({ c, view, W, H, at, p = 1, colour, size = 22, children }) => {
  const q = atlasPoint(view, W, H, at[0], at[1])
  return (
    <div style={{ position: "absolute", left: q.x - 300, top: q.y - size * 0.7, width: 600, textAlign: "center", fontFamily: c.look.mono, fontSize: size, fontWeight: 500, letterSpacing: "0.22em", textTransform: "uppercase", color: colour ?? alpha(c.text, 0.6), opacity: p, whiteSpace: "nowrap" }}>{children}</div>
  )
}

/** The tanker of the opening: hull, house, deck and the red line along the hull filled to `load`. */
export const Tanker: React.FC<{ c: Colours; left: number; top: number; width: number; load: number; p: number }> = ({ c, left, top, width, load, p }) => {
  const hull = mix(c.bg, c.text, 0.2)
  const house = mix(c.bg, c.text, 0.27)
  return (
    <svg width={width} height={width * 0.24} viewBox="0 0 1000 240" style={{ position: "absolute", left, top, overflow: "visible", opacity: p }}>
      <rect x={-600} y={182} width={2200} height={3} fill={alpha(c.text, 0.16)} />
      <rect x={45} y={188} width={910 * load} height={26} fill={alpha(INK.red, 0.12)} />
      <rect x={96} y={14} width={26} height={30} fill={house} />
      <rect x={60} y={42} width={96} height={82} fill={house} />
      <rect x={48} y={60} width={120} height={7} fill={house} />
      {[54, 78].map((y) => [72, 86, 100, 114, 128, 142].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width={7} height={7} fill="#FFD9A0" />))}
      <rect x={176} y={108} width={760} height={6} fill={house} />
      {Array.from({ length: 13 }, (_, i) => <rect key={i} x={190 + i * 58} y={100} width={6} height={22} fill={house} />)}
      <rect x={926} y={76} width={5} height={46} fill={house} />
      <path d="M20,122 L990,122 L956,182 L46,182 Z" fill={hull} />
      <rect x={46} y={166} width={910 * load} height={16} fill={INK.red} />
    </svg>
  )
}

/**
 * A small chart in a dark panel: monthly points joined by a line that draws from one to the next. `points` are
 * [month index 0 to 11, value]; `shown` says how many points have arrived (it may be part-way to the next).
 */
export const Chart: React.FC<{ c: Colours; left: number; top: number; width: number; height: number; title: string; source: string; points: [number, number, string][]; shown: number; p: number; max?: number }> = ({ c, left, top, width, height, title, source, points, shown, p, max = 3 }) => {
  const pad = { l: 64, r: 36, t: 74, b: 78 }
  const x = (month: number) => pad.l + (month / 11) * (width - pad.l - pad.r)
  const y = (value: number) => height - pad.b - (value / max) * (height - pad.t - pad.b)
  const months = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"]
  const mono: React.CSSProperties = { fontFamily: c.look.mono, letterSpacing: "0.16em", textTransform: "uppercase" }
  return (
    <div style={{ position: "absolute", left, top, width, height, background: alpha(c.bg, 0.86), borderRadius: 8, opacity: p }}>
      <div style={{ ...mono, position: "absolute", left: pad.l - 30, top: 24, fontSize: 20, color: alpha(INK.amber, 0.9), whiteSpace: "nowrap" }}>{title}</div>
      <svg width={width} height={height} style={{ position: "absolute", left: 0, top: 0 }}>
        {[0, 1, 2, 3].filter((v) => v <= max).map((v) => (
          <React.Fragment key={v}>
            <line x1={pad.l} x2={width - pad.r} y1={y(v)} y2={y(v)} stroke={alpha(c.text, v === 0 ? 0.3 : 0.1)} strokeWidth={2} />
            <text x={pad.l - 14} y={y(v) + 7} textAnchor="end" fill={alpha(c.text, 0.5)} fontFamily={c.look.mono} fontSize={18}>{v}</text>
          </React.Fragment>
        ))}
        {months.map((m, i) => (
          <text key={i} x={x(i)} y={height - pad.b + 30} textAnchor="middle" fill={alpha(c.text, 0.45)} fontFamily={c.look.mono} fontSize={19}>{m}</text>
        ))}
        {points.slice(1).map(([month, value], i) => {
          const [m0, v0] = points[i]
          const part = Math.max(0, Math.min(1, shown - (i + 1)))
          return part > 0 ? <line key={i} x1={x(m0)} y1={y(v0)} x2={x(m0) + (x(month) - x(m0)) * part} y2={y(v0) + (y(value) - y(v0)) * part} stroke={INK.red} strokeWidth={5} strokeLinecap="round" /> : null
        })}
        {points.map(([month, value, label], i) => {
          const there = Math.max(0, Math.min(1, (shown - i) * 3 - (i === 0 ? 0 : 2)))
          return there > 0 ? (
            <React.Fragment key={i}>
              <circle cx={x(month)} cy={y(value)} r={9 * there} fill={INK.red} />
              <text x={x(month)} y={y(value) - 20} textAnchor="middle" fill={c.text} fontFamily={c.look.mono} fontSize={22} fontWeight={600} opacity={there}>{label}</text>
            </React.Fragment>
          ) : null
        })}
      </svg>
      <div style={{ ...mono, position: "absolute", left: pad.l - 30, bottom: 16, fontSize: 18, letterSpacing: "0.08em", textTransform: "none", color: alpha(c.text, 0.5), whiteSpace: "nowrap" }}>{source}</div>
    </div>
  )
}

/** A ring filled to a share (0 to 1), clockwise from the top. */
export const Ring: React.FC<{ c: Colours; cx: number; cy: number; r: number; thick: number; share: number; colour: string }> = ({ c, cx, cy, r, thick, share, colour }) => {
  const around = 2 * Math.PI * r
  return (
    <svg width={(r + thick) * 2} height={(r + thick) * 2} style={{ position: "absolute", left: cx - r - thick, top: cy - r - thick }}>
      <circle cx={r + thick} cy={r + thick} r={r} fill="none" stroke={mix(c.bg, c.text, 0.14)} strokeWidth={thick} />
      <circle cx={r + thick} cy={r + thick} r={r} fill="none" stroke={colour} strokeWidth={thick} strokeDasharray={`${around * share} ${around}`} transform={`rotate(-90 ${r + thick} ${r + thick})`} />
    </svg>
  )
}

/** An arrow pointing up that grows from its foot: a cost rising. */
export const Up: React.FC<{ left: number; top: number; size: number; p: number; colour: string }> = ({ left, top, size, p, colour }) => (
  <svg width={size} height={size * 1.3} viewBox="0 0 100 130" style={{ position: "absolute", left, top, overflow: "visible" }}>
    <g transform={`translate(0 ${130 * (1 - p)}) scale(1 ${p})`} opacity={Math.min(1, p * 2)}>
      <path d="M50,0 L96,56 L68,56 L68,130 L32,130 L32,56 L4,56 Z" fill={colour} />
    </g>
  </svg>
)

/** A pair of scales: `tilt` in degrees (positive lowers the right pan). The pans are filled in the two colours. */
export const Scales: React.FC<{ c: Colours; cx: number; top: number; width: number; tilt: number; p: number; left: [string, string]; right: [string, string] }> = ({ c, cx, top, width, tilt, p, left, right }) => {
  const beam = width * 0.5
  const rad = (tilt * Math.PI) / 180
  const metal = mix(c.bg, c.text, 0.75)
  const end = (side: number) => ({ x: width / 2 + side * beam * Math.cos(rad), y: 60 + side * beam * Math.sin(rad) })
  const pan = (side: number, [colour, label]: [string, string]) => {
    const e = end(side)
    const drop = width * 0.2
    return (
      <g key={side}>
        <line x1={e.x} y1={e.y} x2={e.x - width * 0.13} y2={e.y + drop} stroke={metal} strokeWidth={3} />
        <line x1={e.x} y1={e.y} x2={e.x + width * 0.13} y2={e.y + drop} stroke={metal} strokeWidth={3} />
        <path d={`M${e.x - width * 0.15},${e.y + drop} L${e.x + width * 0.15},${e.y + drop} Q${e.x},${e.y + drop + width * 0.09} ${e.x - width * 0.15},${e.y + drop} Z`} fill={colour} />
        <text x={e.x} y={e.y + drop + width * 0.12} textAnchor="middle" fill={colour} fontFamily={c.look.mono} fontSize={width * 0.032} letterSpacing="0.2em">{label}</text>
      </g>
    )
  }
  return (
    <svg width={width} height={width * 0.62} style={{ position: "absolute", left: cx - width / 2, top, overflow: "visible", opacity: p }}>
      <rect x={width / 2 - 5} y={50} width={10} height={width * 0.46} fill={metal} />
      <rect x={width / 2 - width * 0.12} y={50 + width * 0.46} width={width * 0.24} height={12} rx={4} fill={metal} />
      <line x1={end(-1).x} y1={end(-1).y} x2={end(1).x} y2={end(1).y} stroke={metal} strokeWidth={8} strokeLinecap="round" />
      <circle cx={width / 2} cy={60} r={11} fill={metal} />
      {pan(-1, left)}
      {pan(1, right)}
    </svg>
  )
}

/** One or two lines of the film's capitals, centred on the stage: for a card between map scenes. */
export const Card: React.FC<{ c: Colours; t: number; from: number; to: number; W: number; top: number; size: number; small?: string; colour?: string; under?: string; children: React.ReactNode }> = ({ c, t, from, to, W, top, size, small, colour, under, children }) => (
  <>
    {small ? <div style={{ position: "absolute", left: 0, width: W, top: top - 56, textAlign: "center", fontFamily: c.look.mono, fontSize: 26, fontWeight: 500, letterSpacing: "0.5em", textTransform: "uppercase", color: alpha(c.text, 0.7), opacity: between(t, from, to, 0.5, 0.25) }}>{small}</div> : null}
    <div style={{ ...caps(c, size), position: "absolute", left: 0, width: W, top, textAlign: "center", color: colour ?? c.text }}>
      <Rise p={between(t, from + 0.1, to)}>{children}</Rise>
    </div>
    {under ? <div style={{ position: "absolute", left: 0, width: W, top: top + size * 1.3, textAlign: "center", fontFamily: c.look.mono, fontSize: 24, fontWeight: 500, letterSpacing: "0.4em", textTransform: "uppercase", color: alpha(INK.amber, 0.9), opacity: between(t, from + 0.4, to, 0.5, 0.25) }}>{under}</div> : null}
  </>
)

/** Where the caption block stands on each stage. */
export const tagAt = (tall: boolean, size = 92) => (tall ? { left: 70, top: 1010, size: Math.round(size * 0.87) } : { left: 110, top: 742, size })
