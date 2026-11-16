import React from "react"

import { appear, arc, between, blurIn, Camera, countTo, kmBetween, Label, mapPoint, onBeat, Rise, tween, WorldMap, type SceneProps } from "../../src/kit"

const HOME = { name: "Bengaluru", lon: 77.59, lat: 12.97 }
const CITIES = [
  { name: "Dubai", lon: 55.27, lat: 25.2, dx: -14, dy: -44, side: "right" },
  { name: "Singapore", lon: 103.82, lat: 1.35, dx: 18, dy: 10, side: "left" },
  { name: "Tokyo", lon: 139.69, lat: 35.68, dx: 18, dy: -14, side: "left" },
  { name: "London", lon: -0.13, lat: 51.51, dx: -14, dy: -44, side: "right" },
  { name: "Sydney", lon: 151.21, lat: -33.87, dx: -14, dy: 18, side: "right" },
  { name: "New York", lon: -74.01, lat: 40.71, dx: -14, dy: -44, side: "right" },
] as const
const COUNT = ["no", "one", "two", "three", "four", "five", "six"]

/**
 * REFERENCE SCENE 4, "From Bengaluru" (data look, 10 seconds): an animated world map.
 *
 * The motif is the dot that marks home. The land spreads outwards from it as a field of dots (`WorldMap`), arcs fly
 * from it to six cities one beat apart (`arc`, drawn with pathLength), each landing with its name and its real
 * distance (`kmBetween`), then the arcs run back and the dot is left alone.
 *
 * What to take from it: places are put on the map by longitude and latitude (`mapPoint`), never by eye; every
 * figure is worked out, not typed in; the running figure follows the arc being drawn; on the tall stage the map is
 * larger than the frame and placed so the story's region fills it, and a city that falls outside is left out.
 */
export default function Scene({ t, seconds, tall, W, H, c, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look

  /* the moments of the scene */
  const first = 2.6
  const every = 0.8
  const total = 7.5
  const leave = 9.2

  /* one layout for each stage */
  const L = tall
    ? { map: { left: -1034, top: 700, width: 2200 }, head: { left: 70, top: 250, size: 88 }, read: { left: 70, top: 470, width: 940, align: "left" as const }, figure: 110 }
    : { map: { left: 110, top: 300, width: 1700 }, head: { left: 110, top: 96, size: 88 }, read: { left: 1110, top: 110, width: 700, align: "right" as const }, figure: 120 }
  const place = (lon: number, lat: number) => mapPoint(lon, lat, L.map.left, L.map.top, L.map.width)
  const home = place(HOME.lon, HOME.lat)
  const cities = CITIES.map((city) => ({ ...city, at: place(city.lon, city.lat), km: kmBetween(HOME.lon, HOME.lat, city.lon, city.lat) }))
    .filter((city) => city.at.x > 40 && city.at.x < W - 40)
    .map((city, n) => ({ ...city, start: on(first + n * every) }))
  const gone = tween(t, [leave, leave + 0.45], [1, 0], "in")
  const flown = (start: number) => Math.min(tween(t, [start, start + 0.9], [0, 1], "inOut"), gone)

  /* the figure follows the arc being drawn, then adds every flight up */
  const current = [...cities].reverse().find((city) => t >= city.start)
  const sum = cities.reduce((all, city) => all + city.km, 0)
  const summing = t >= on(total)

  return (
    <>
      <Camera t={t} seconds={seconds} W={W} H={H} from={first} to={leave} amount={0.05} origin={`${((home.x / W) * 100).toFixed(1)}% ${((home.y / H) * 100).toFixed(1)}%`}>
        <WorldMap c={c} left={L.map.left} top={L.map.top} width={L.map.width} from={[HOME.lon, HOME.lat]} p={Math.min(tween(t, [0.6, 2.6], [0, 1], "inOut"), tween(t, [leave + 0.1, leave + 0.6], [1, 0], "in"))} />
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {cities.map((city) => {
            const p = flown(city.start)
            if (p <= 0) return null
            const path = arc(home, city.at, city.at.x < home.x ? 0.2 : 0.24)
            const tip = path.at(p)
            return (
              <g key={city.name}>
                <path d={path.d} fill="none" stroke={c.accent} strokeWidth={3} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
                <circle cx={tip.x} cy={tip.y} r={p < 1 ? 6 : 8} fill={p < 1 ? c.text : c.accent} />
              </g>
            )
          })}
          <circle cx={home.x} cy={home.y} r={13 * appear(t, 0.2, 0.5)} fill={c.accent} />
          <circle cx={home.x} cy={home.y} r={24 * appear(t, 0.4, 0.6)} fill="none" stroke={c.accent} strokeWidth={2} opacity={Math.min(appear(t, 0.4, 0.6), gone)} />
        </svg>
        {cities.map((city) => (
          <div key={city.name} style={{ position: "absolute", top: city.at.y + city.dy, ...(city.side === "right" && city.at.x > 220 ? { right: W - city.at.x - city.dx } : { left: city.at.x + Math.abs(city.dx) }), ...blurIn(Math.min(appear(t, city.start + 0.8, 0.4), gone), 5) }}>
            <Label c={c} size={20} colour={c.text}>{city.name}</Label>
          </div>
        ))}
        <div style={{ position: "absolute", left: home.x + 34, top: home.y - 12, ...blurIn(Math.min(appear(t, 0.8, 0.4), gone), 5) }}>
          <Label c={c} size={20} colour={c.accent}>{HOME.name}</Label>
        </div>
      </Camera>

      {["From Bengaluru,", "to everywhere."].map((text, n) => (
        <div key={text} style={{ position: "absolute", left: L.head.left, top: L.head.top + n * L.head.size * 1.1, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.1, whiteSpace: "nowrap", color: n ? c.accent : c.text }}>
          <Rise p={between(t, n ? on(total) : 0.4, leave + 0.1)}>{text}</Rise>
        </div>
      ))}

      <div style={{ position: "absolute", left: L.read.left, top: L.read.top, width: L.read.width, textAlign: L.read.align }}>
        <div style={{ ...blurIn(between(t, first, leave, 0.4), 5), display: "inline-block" }}>
          <Label c={c} size={22} colour={c.accent}>{summing ? `All ${COUNT[cities.length]} flights` : current ? `To ${current.name}` : ""}</Label>
        </div>
        <div style={{ marginTop: 14, fontFamily: look.numeral, fontSize: L.figure, fontWeight: look.weight, letterSpacing: "-0.04em", lineHeight: 1, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", color: c.text }}>
          <Rise p={between(t, first, leave)}>
            {summing ? countTo(sum, tween(t, [on(total), on(total) + 1.0], [0.75, 1], "out")) : current ? countTo(current.km, flown(current.start)) : "0"}
            <span style={{ fontFamily: look.text, fontSize: L.figure * 0.42, letterSpacing: "-0.02em", marginLeft: 16, color: c.muted }}>km</span>
          </Rise>
        </div>
      </div>
    </>
  )
}
