/**
 * Techniques for coded scenes beyond the basic kit: space (3D), shapes that turn into other shapes, charts worked
 * out from their figures, type fitted to a width, organic movement and hand-drawn strokes. Each has a page in
 * designed/skills/ saying when to use it and how. Everything here is a function of the scene's `t`: nothing moves
 * by itself, so a frame drawn twice is the same frame.
 */
import React from "react"

import { fitText, measureText } from "@remotion/layout-utils"
import { noise2D } from "@remotion/noise"
import { evolvePath, getLength, getPointAtLength, getTangentAtLength, translatePath } from "@remotion/paths"
import { makeArrow, makeCircle, makeHeart, makePolygon, makeRect, makeStar, makeTriangle } from "@remotion/shapes"
import { useThree } from "@react-three/fiber"
import { ThreeCanvas } from "@remotion/three"
import { hierarchy, treemap } from "d3-hierarchy"
import { scaleLinear } from "d3-scale"
import { arc as arcOf, area as areaOf, curveMonotoneX, line as lineOf, pie as pieOf } from "d3-shape"
import { interpolate as flubber } from "flubber"
import rough from "roughjs"
import * as THREE from "three"

import { mix, type Colours } from "./base"
import { CELLS } from "./world"

type Point = { x: number; y: number }
type Frame = { left: number; top: number; width: number; height: number }

/* ---------- shapes that turn into other shapes ---------- */

const centred = (made: { path: string; width: number; height: number }, x: number, y: number) => translatePath(made.path, x - made.width / 2, y - made.height / 2)

/** SVG paths of plain shapes, each centred on (x, y): what `shapeTo` turns into one another. */
export const shape = {
  circle: (x: number, y: number, radius: number) => centred(makeCircle({ radius }), x, y),
  rect: (x: number, y: number, width: number, height: number, cornerRadius = 0) => centred(makeRect({ width, height, cornerRadius }), x, y),
  star: (x: number, y: number, outerRadius: number, points = 5, innerRadius = outerRadius * 0.45) => centred(makeStar({ points, innerRadius, outerRadius }), x, y),
  triangle: (x: number, y: number, length: number, direction: "up" | "down" | "left" | "right" = "up") => centred(makeTriangle({ length, direction }), x, y),
  polygon: (x: number, y: number, radius: number, points = 6) => centred(makePolygon({ points, radius }), x, y),
  heart: (x: number, y: number, height: number) => centred(makeHeart({ height }), x, y),
  arrow: (x: number, y: number, length: number, direction: "up" | "down" | "left" | "right" = "right") =>
    centred(makeArrow({ length, direction, headWidth: length * 0.5, headLength: length * 0.36, shaftWidth: length * 0.2 }), x, y),
}

const morphs = new Map<string, (p: number) => string>()

/**
 * One filled shape on its way to being another: `shapeTo(from, to)(p)` is the SVG path a share `p` of the way.
 * Any two closed paths will do (from `shape`, or an icon's own path), however different.
 */
export function shapeTo(from: string, to: string): (p: number) => string {
  const key = from + "|" + to
  if (!morphs.has(key)) {
    const between = flubber(from, to, { maxSegmentLength: 6 })
    morphs.set(key, (p: number) => (p <= 0 ? from : p >= 1 ? to : between(p)))
  }
  return morphs.get(key)!
}

/** The stroke of any SVG path drawn a share `p` of its length: spread onto the `path` element. */
export function drawn(d: string, p: number): { strokeDasharray: string; strokeDashoffset: number } {
  return evolvePath(Math.max(0, Math.min(1, p)), d)
}

/** The point a share `p` along any SVG path, and the way it is heading there (degrees), for a thing that rides it. */
export function along(d: string, p: number): Point & { angle: number } {
  const at = getLength(d) * Math.max(0, Math.min(1, p))
  const point = getPointAtLength(d, at) ?? { x: 0, y: 0 }
  const heading = getTangentAtLength(d, at) ?? { x: 1, y: 0 }
  return { x: point.x, y: point.y, angle: (Math.atan2(heading.y, heading.x) * 180) / Math.PI }
}

/* ---------- charts worked out from their figures ---------- */

/**
 * A line or area chart of `values` inside a frame, on a scale from `from` (default 0) to `to` (default the largest
 * value). `line` and `area` are SVG paths; `at(i)` is where value `i` sits; `y(v)` is the height of any value (for
 * gridlines and labels); `smooth` rounds the line without overshooting its points.
 */
export function plot(values: number[], frame: Frame, options: { from?: number; to?: number; smooth?: boolean } = {}) {
  const x = scaleLinear().domain([0, Math.max(1, values.length - 1)]).range([frame.left, frame.left + frame.width])
  const y = scaleLinear().domain([options.from ?? 0, options.to ?? Math.max(...values)]).range([frame.top + frame.height, frame.top])
  const points = values.map((value, index) => [x(index), y(value)] as [number, number])
  const through = lineOf()
  const under = areaOf().y0(frame.top + frame.height)
  if (options.smooth) {
    through.curve(curveMonotoneX)
    under.curve(curveMonotoneX)
  }
  return {
    line: through(points) ?? "",
    area: under(points) ?? "",
    at: (index: number): Point => ({ x: points[index][0], y: points[index][1] }),
    y: (value: number) => y(value),
    ticks: (count = 4) => y.ticks(count),
  }
}

/**
 * The slices of a pie (or of a ring, with `inner`) centred on (x, y), swept clockwise from the top as `p` goes
 * from 0 to 1. Each has its filled path `d`, its `share` of the whole, and `mid`, the point a label hangs from.
 */
export function slices(values: number[], x: number, y: number, radius: number, inner = 0, p = 1): { d: string; share: number; mid: Point }[] {
  const total = values.reduce((sum, value) => sum + value, 0) || 1
  const sweep = Math.max(0, Math.min(1, p)) * 2 * Math.PI
  return pieOf<number>().sort(null)(values).map((slice) => {
    const startAngle = Math.min(slice.startAngle, sweep)
    const endAngle = Math.min(slice.endAngle, sweep)
    const d = endAngle > startAngle ? arcOf()({ innerRadius: inner, outerRadius: radius, startAngle, endAngle }) ?? "" : ""
    const middle = (slice.startAngle + slice.endAngle) / 2 - Math.PI / 2
    const reach = radius * 1.16
    return { d: d && translatePath(d, x, y), share: slice.value / total, mid: { x: x + Math.cos(middle) * reach, y: y + Math.sin(middle) * reach } }
  })
}

/** A treemap: `values` as tiles that fill a frame, each tile's area in proportion to its value, largest first. */
export function tiles(values: number[], frame: Frame, gap = 6): (Frame & { value: number; index: number })[] {
  const root = hierarchy<{ value?: number; index?: number; children?: { value: number; index: number }[] }>({ children: values.map((value, index) => ({ value, index })) })
    .sum((node) => node.value ?? 0)
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
  const laid = treemap<{ value?: number; index?: number }>().size([frame.width, frame.height]).paddingInner(gap).round(true)(root)
  return laid.leaves().map((leaf) => ({ left: frame.left + leaf.x0, top: frame.top + leaf.y0, width: leaf.x1 - leaf.x0, height: leaf.y1 - leaf.y0, value: leaf.value ?? 0, index: leaf.data.index ?? 0 }))
}

/* ---------- type fitted to a width ---------- */

/** The largest size at which `text` fits `width` on one line in a face, never above `most`. */
export function fitType(text: string, width: number, fontFamily: string, fontWeight: number | string = 600, most = 1000): number {
  if (typeof document === "undefined") return Math.min(most, width / Math.max(1, text.length) / 0.55)
  return Math.min(most, fitText({ text, withinWidth: width, fontFamily, fontWeight, validateFontIsLoaded: false }).fontSize)
}

/** How wide `text` is at a size in a face. */
export function textWidth(text: string, fontFamily: string, fontSize: number, fontWeight: number | string = 600): number {
  if (typeof document === "undefined") return text.length * fontSize * 0.55
  return measureText({ text, fontFamily, fontSize, fontWeight, validateFontIsLoaded: false }).width
}

/**
 * A word or short line arriving letter by letter, each letter rising through the line it stands on. `at` is when
 * the first letter starts, `gap` the time between letters. Set the size, face and colour on `style`.
 */
export const Letters: React.FC<{ t: number; at?: number; gap?: number; style?: React.CSSProperties; children: string }> = ({ t, at = 0.2, gap = 0.035, style, children }) => (
  <span style={{ display: "inline-flex", overflow: "hidden", whiteSpace: "pre", paddingBottom: "0.12em", ...style }}>
    {Array.from(children).map((letter, index) => {
      const p = Math.max(0, Math.min(1, (t - at - index * gap) / 0.5))
      const eased = 1 - (1 - p) ** 4
      return (
        <span key={index} style={{ display: "inline-block", transform: `translateY(${(1 - eased) * 105}%)` }}>
          {letter}
        </span>
      )
    })}
  </span>
)

/* ---------- organic movement ---------- */

/** A slow, never-repeating wander around a resting place: add it to a position so a thing floats instead of sitting. */
export function wander(seed: string | number, t: number, amount = 12, speed = 0.25): Point {
  return { x: noise2D(`${seed}x`, t * speed, 0) * amount, y: noise2D(`${seed}y`, 0, t * speed) * amount }
}

/**
 * A line that breathes: an SVG path from (x, y) running `width` to the right, lifted and dropped by `height` in a
 * slow, organic wave that travels as `t` runs. Several with different seeds make water, wind, sound, a signal.
 */
export function wave(seed: string | number, t: number, x: number, y: number, width: number, height: number, speed = 0.3, detail = 2.2): string {
  const steps = 48
  const points = Array.from({ length: steps + 1 }, (_, n) => [x + (n / steps) * width, y + noise2D(String(seed), (n / steps) * detail, t * speed) * height] as [number, number])
  return lineOf().curve(curveMonotoneX)(points) ?? ""
}

/* ---------- hand-drawn strokes ---------- */

const pen = rough.generator()
const wobble = (seed: number, roughness: number) => ({ seed: seed + 1, roughness, bowing: 1.2, disableMultiStroke: true, preserveVertices: false })
const strokes = (drawable: Parameters<typeof pen.toPaths>[0]) => pen.toPaths(drawable).map((made) => made.d)

/**
 * Shapes as a hand would draw them: each gives the SVG paths of its strokes, the same every time for the same
 * `seed`. Draw them with `Sketch`. For a film in a hand-drawn, whiteboard or notebook style only.
 */
export const sketch = {
  line: (a: Point, b: Point, seed = 1, roughness = 1.1) => strokes(pen.line(a.x, a.y, b.x, b.y, wobble(seed, roughness))),
  rect: (frame: Frame, seed = 1, roughness = 1.1) => strokes(pen.rectangle(frame.left, frame.top, frame.width, frame.height, wobble(seed, roughness))),
  circle: (x: number, y: number, diameter: number, seed = 1, roughness = 1.1) => strokes(pen.circle(x, y, diameter, wobble(seed, roughness))),
  oval: (x: number, y: number, width: number, height: number, seed = 1, roughness = 1.1) => strokes(pen.ellipse(x, y, width, height, wobble(seed, roughness))),
  path: (d: string, seed = 1, roughness = 1.1) => strokes(pen.path(d, wobble(seed, roughness))),
  arrow: (a: Point, b: Point, seed = 1, head = 28) => {
    const turn = Math.atan2(b.y - a.y, b.x - a.x)
    const barb = (side: number) => ({ x: b.x - Math.cos(turn + side * 0.45) * head, y: b.y - Math.sin(turn + side * 0.45) * head })
    return [...sketch.line(a, b, seed), ...sketch.line(barb(1), b, seed + 7, 0.6), ...sketch.line(barb(-1), b, seed + 13, 0.6)]
  },
}

/** Hand-drawn strokes drawing themselves one after another as `p` goes from 0 to 1. Goes inside an `<svg>`. */
export const Sketch: React.FC<{ d: string[]; p: number; colour: string; width?: number }> = ({ d, p, colour, width = 5 }) => (
  <>
    {d.map((stroke, index) => {
      const share = Math.max(0, Math.min(1, p * d.length - index))
      return share > 0 ? <path key={index} d={stroke} fill="none" stroke={colour} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" {...drawn(stroke, share)} /> : null
    })}
  </>
)

/* ---------- space: real 3D ---------- */

/** Where a camera sits when it circles the middle of the space: `turn` in degrees round it, `height` above it. */
export function orbit(turn: number, distance = 9, height = 2.5): [number, number, number] {
  const angle = (turn * Math.PI) / 180
  return [Math.sin(angle) * distance, height, Math.cos(angle) * distance]
}

/**
 * A space with depth, filling the stage: solid objects lit softly from the upper left, over the film's own ground
 * (the space itself is clear). `eye` is where the camera is and `target` what it looks at; move the eye with
 * `orbit` for a slow turn round the subject. Its children are three.js objects: `Solid`, `Globe`, or plain
 * `<mesh>` elements. One unit is roughly a hand's width of the frame at the default eye.
 */
export const Space: React.FC<{ W: number; H: number; eye?: [number, number, number]; target?: [number, number, number]; fov?: number; children: React.ReactNode }> = ({ W, H, eye = [0, 2.5, 9], target = [0, 0, 0], fov = 35, children }) => (
  <ThreeCanvas width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }} camera={{ position: eye, fov, near: 0.1, far: 200 }}>
    <Aim eye={eye} target={target} fov={fov} />
    <ambientLight intensity={1.15} />
    <directionalLight position={[-6, 9, 7]} intensity={2.1} />
    <directionalLight position={[7, 3, -4]} intensity={0.5} />
    {children}
  </ThreeCanvas>
)

/** Keeps the canvas's camera where the scene says, frame by frame. */
const Aim: React.FC<{ eye: [number, number, number]; target: [number, number, number]; fov: number }> = ({ eye, target, fov }) => {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera
  const invalidate = useThree((state) => state.invalidate)
  React.useLayoutEffect(() => {
    camera.position.set(...eye)
    camera.fov = fov
    camera.lookAt(...target)
    camera.updateProjectionMatrix()
    invalidate()
  })
  return null
}

type Solidity = { position?: [number, number, number]; rotation?: [number, number, number]; scale?: number | [number, number, number]; colour: string; opacity?: number; matte?: boolean }

/**
 * A solid object in a `Space`. `shape` and `size`: "box" [width, height, depth], "slab" the same with rounded
 * feel for a card, screen or coin stack layer, "ball" [radius], "rod" [radius, length], "ring" [radius, thickness],
 * "cone" [radius, height]. Rotation is in degrees. `matte` (default) is a soft clay finish; false is glossier.
 */
export const Solid: React.FC<Solidity & { shape: "box" | "slab" | "ball" | "rod" | "ring" | "cone"; size: number[] }> = ({ shape: kind, size, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, colour, opacity = 1, matte = true }) => {
  const [a = 1, b = a, d = a] = size
  const turn = rotation.map((degrees) => (degrees * Math.PI) / 180) as [number, number, number]
  return (
    <mesh position={position} rotation={turn} scale={scale}>
      {kind === "box" || kind === "slab" ? <boxGeometry args={[a, b, d]} /> : null}
      {kind === "ball" ? <sphereGeometry args={[a, 64, 48]} /> : null}
      {kind === "rod" ? <cylinderGeometry args={[a, a, b, 64]} /> : null}
      {kind === "ring" ? <torusGeometry args={[a, b, 32, 96]} /> : null}
      {kind === "cone" ? <coneGeometry args={[a, b, 64]} /> : null}
      <meshStandardMaterial color={colour} roughness={matte ? 0.85 : 0.35} metalness={matte ? 0 : 0.15} transparent={opacity < 1} opacity={opacity} />
    </mesh>
  )
}

/**
 * The Earth as a ball of land dots (coastlines only: no countries, no borders), in a `Space`. `spin` turns it
 * (degrees; longitude `spin` faces the camera at 0 tilt), `p` brings the dots out. `pins` are places by
 * [longitude, latitude], raised above the surface in the accent colour.
 */
export const Globe: React.FC<{ c: Colours; radius?: number; spin?: number; tilt?: number; p?: number; land?: string; sea?: string; pins?: { at: [number, number]; size?: number; colour?: string }[] }> = ({ c, radius = 2.6, spin = 0, tilt = 18, p = 1, land, sea, pins = [] }) => {
  const place = (lon: number, lat: number, r: number): [number, number, number] => {
    const phi = (lat * Math.PI) / 180
    const theta = (lon * Math.PI) / 180
    return [Math.cos(phi) * Math.sin(theta) * r, Math.sin(phi) * r, Math.cos(phi) * Math.cos(theta) * r]
  }
  const dots = React.useMemo(() => {
    const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(radius * 0.017, 8, 6), new THREE.MeshBasicMaterial({ color: land ?? c.text }), CELLS.length)
    const matrix = new THREE.Matrix4()
    CELLS.forEach((cell, index) => {
      matrix.setPosition(...place(cell.lon, cell.lat, radius * 1.004))
      mesh.setMatrixAt(index, matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    return mesh
  }, [radius, land, c.text])
  dots.count = Math.round(CELLS.length * Math.max(0, Math.min(1, p)))
  return (
    <group rotation={[(tilt * Math.PI) / 180, (-spin * Math.PI) / 180, 0]}>
      <mesh>
        <sphereGeometry args={[radius, 96, 64]} />
        <meshStandardMaterial color={sea ?? mix(c.bg, c.text, 0.1)} roughness={0.95} />
      </mesh>
      <primitive object={dots} />
      {pins.map((pin, index) => (
        <mesh key={index} position={place(pin.at[0], pin.at[1], radius * 1.03)}>
          <sphereGeometry args={[radius * (pin.size ?? 0.035), 24, 16]} />
          <meshBasicMaterial color={pin.colour ?? c.accent} />
        </mesh>
      ))}
    </group>
  )
}
