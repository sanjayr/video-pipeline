/**
 * An atlas for coded scenes: the world with its countries, a view that can travel and close in, countries lit one
 * at a time, and routes that pass through real places. The outlines are Natural Earth's, in the edition drawn from
 * India's point of view (see make_atlas.py): never replace them with outlines from anywhere else.
 */
import React from "react"

import { alpha, mix, type Colours } from "./base"
import { COUNTRIES } from "./atlasdata"

/** What the stage looks at: the place at its centre and how many degrees of longitude fit across its width. */
export type View = { lon: number; lat: number; span: number }

const mercator = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (Math.max(-80, Math.min(84, lat)) * Math.PI) / 360)) * 180) / Math.PI

/** Where a place is on the stage, in a view. */
export function atlasPoint(view: View, W: number, H: number, lon: number, lat: number): { x: number; y: number } {
  const k = W / view.span
  return { x: W / 2 + (lon - view.lon) * k, y: H / 2 - (mercator(lat) - mercator(view.lat)) * k }
}

/** The view a share `p` of the way from one view to another: the centre travels evenly, the span closes in evenly to the eye. */
export function viewBetween(a: View, b: View, p: number): View {
  return { lon: a.lon + (b.lon - a.lon) * p, lat: a.lat + (b.lat - a.lat) * p, span: a.span * Math.pow(b.span / a.span, p) }
}

const ALL = Object.values(COUNTRIES).join("")

/**
 * The countries of the world in a view. `lit` picks countries out by their three-letter code (IND, RUS, BRA...):
 * each is filled with a tint of its colour and outlined in it, `p` (0 to 1) bringing it in. `land` and `border`
 * are the colours of every other country and of the lines between them.
 */
export const Atlas: React.FC<{ c: Colours; W: number; H: number; view: View; lit?: { code: string; colour?: string; p?: number; fill?: number }[]; land?: string; border?: string }> = ({ c, W, H, view, lit = [], land, border }) => {
  const k = W / view.span
  const move = `translate(${(W / 2 - view.lon * k).toFixed(2)} ${(H / 2 + mercator(view.lat) * k).toFixed(2)}) scale(${k.toFixed(4)})`
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
      <g transform={move}>
        <path d={ALL} fill={land ?? mix(c.bg, c.text, 0.07)} stroke={border ?? alpha(c.text, 0.16)} strokeWidth={1} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {lit.map(({ code, colour = c.accent, p = 1, fill = 0.3 }) =>
          COUNTRIES[code] && p > 0.001 ? (
            <path key={code} d={COUNTRIES[code]} fill={alpha(colour, fill * p)} stroke={alpha(colour, p)} strokeWidth={3} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          ) : null,
        )}
      </g>
    </svg>
  )
}

/**
 * A route through places (`[lon, lat]` each, in order) as one smooth line on the stage: `d` is its SVG path and
 * `at(p)` the point a share `p` of the way along, for a ship or a tip that travels it. Draw it growing from its start
 * with pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p}. Give enough places to keep a sea route at sea.
 */
export function route(view: View, W: number, H: number, places: [number, number][]): { d: string; at: (p: number) => { x: number; y: number } } {
  const pts = places.map(([lon, lat]) => atlasPoint(view, W, H, lon, lat))
  const line: { x: number; y: number }[] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]
    for (let s = 0; s < 16; s++) {
      const u = s / 16, u2 = u * u, u3 = u2 * u
      line.push({
        x: 0.5 * (2 * p1.x + (p2.x - p0.x) * u + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 + (3 * p1.x - p0.x - 3 * p2.x + p3.x) * u3),
        y: 0.5 * (2 * p1.y + (p2.y - p0.y) * u + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 + (3 * p1.y - p0.y - 3 * p2.y + p3.y) * u3),
      })
    }
  }
  line.push(pts[pts.length - 1])
  const along = [0]
  for (let i = 1; i < line.length; i++) along.push(along[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y))
  const total = along[along.length - 1] || 1
  return {
    d: "M" + line.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join("L"),
    at: (p: number) => {
      const want = Math.max(0, Math.min(1, p)) * total
      let i = 1
      while (i < along.length - 1 && along[i] < want) i++
      const share = (want - along[i - 1]) / (along[i] - along[i - 1] || 1)
      return { x: line[i - 1].x + (line[i].x - line[i - 1].x) * share, y: line[i - 1].y + (line[i].y - line[i - 1].y) * share }
    },
  }
}
