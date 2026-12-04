/**
 * A world map for coded scenes: the land as a field of dots, places put on it by longitude and latitude, and arcs
 * between places. Coastlines only: it shows no countries and no borders, so it takes no side on any of them.
 */
import React from "react"

import { alpha, type Colours } from "./base"
import { LAND, WORLD } from "./worlddata"

/** Where a place is on a map `width` wide whose top-left corner is at (`left`, `top`). The map is width x 0.394 high. */
export function mapPoint(lon: number, lat: number, left: number, top: number, width: number): { x: number; y: number } {
  return { x: left + ((lon + 180) / 360) * width, y: top + ((WORLD.top - lat) / 360) * width }
}

/** The height of a map `width` wide (84 N to 58 S). */
export function mapHeight(width: number): number {
  return (WORLD.rows * WORLD.step * width) / 360
}

/** The distance between two places over the Earth's surface, in km. */
export function kmBetween(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const rad = Math.PI / 180
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(a))
}

/** Every land cell of the dotted world, by longitude and latitude. */
export const CELLS: { lon: number; lat: number }[] = []
LAND.forEach((row, r) => {
  for (let col = 0; col < WORLD.cols; col++) {
    if ((parseInt(row[col >> 2], 16) >> (3 - (col & 3))) & 1) CELLS.push({ lon: -180 + (col + 0.5) * WORLD.step, lat: WORLD.top - (r + 0.5) * WORLD.step })
  }
})

/**
 * The land of the world as dots. `p` (0 to 1) spreads the dots outwards from the place `from` ([lon, lat]), so the
 * map arrives from the point the story starts at. `dot` is the size of a dot as a share of its cell.
 */
export const WorldMap: React.FC<{ c: Colours; left: number; top: number; width: number; p?: number; from?: [number, number]; colour?: string; dot?: number }> = ({ c, left, top, width, p = 1, from = [0, 20], colour, dot = 0.36 }) => {
  const cell = (WORLD.step / 360) * width
  const reach = 200
  return (
    <svg width={width} height={mapHeight(width)} viewBox={`0 0 ${width} ${mapHeight(width)}`} style={{ position: "absolute", left, top, overflow: "visible" }}>
      {CELLS.map((place, index) => {
        const far = Math.min(1, Math.hypot(place.lon - from[0], (place.lat - from[1]) * 1.4) / reach)
        const shown = Math.max(0, Math.min(1, (p * 1.25 - far) * 6))
        if (shown <= 0) return null
        const at = mapPoint(place.lon, place.lat, 0, 0, width)
        return <circle key={index} cx={at.x} cy={at.y} r={cell * dot * (0.4 + 0.6 * shown)} fill={colour ?? alpha(c.text, 0.3)} opacity={shown} />
      })}
    </svg>
  )
}

/**
 * An arc from one point of the stage to another, rising by `lift` (a share of its length): `d` is its SVG path, and
 * `at(p)` the point a share `p` of the way along, for a tip that travels it. Draw the path itself with
 * pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p}, so it grows from its start.
 */
export function arc(a: { x: number; y: number }, b: { x: number; y: number }, lift = 0.22): { d: string; at: (p: number) => { x: number; y: number } } {
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  const control = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - length * lift }
  return {
    d: `M${a.x.toFixed(1)},${a.y.toFixed(1)} Q${control.x.toFixed(1)},${control.y.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`,
    at: (p: number) => ({ x: (1 - p) * (1 - p) * a.x + 2 * (1 - p) * p * control.x + p * p * b.x, y: (1 - p) * (1 - p) * a.y + 2 * (1 - p) * p * control.y + p * p * b.y }),
  }
}
