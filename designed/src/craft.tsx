/**
 * The craft half of the kit: what makes a coded scene read as a designed film rather than a slide. Typography that
 * arrives word by word and then holds still, a camera, shots inside a scene, full-bleed pictures, big numerals,
 * hairlines, and timing taken from the recorded voice. Everything is a pure function of `t`.
 */
import React from "react"
import { Easing, Img, interpolate, staticFile } from "remotion"

import { alpha, appear, mix, type Colours } from "./base"

/* ---------- easing by role ---------- */

const CURVES = {
  /** An arrival: fast, then a long soft landing. */
  out: Easing.bezier(0.16, 1, 0.3, 1),
  /** A camera move or a change of colour: gentle at both ends. */
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  /** A leaving or a zoom through: it gathers speed. */
  in: Easing.bezier(0.7, 0, 0.84, 0),
  linear: Easing.linear,
}

/** `v` mapped from [a, b] to [c, d] on the curve for its role, held outside the range. */
export function tween(v: number, [a, b]: [number, number], [c, d]: [number, number], role: keyof typeof CURVES = "out"): number {
  return interpolate(v, [a, Math.max(b, a + 0.01)], [c, d], { easing: CURVES[role], extrapolateLeft: "clamp", extrapolateRight: "clamp" })
}

/** 0 to 1 with a settle: `damping` 1 never overshoots, 0.8 lands with a breath of life. For position and size only. */
export function spring(t: number, start: number, damping = 0.85, speed = 9): number {
  const x = Math.max(0, t - start)
  if (damping >= 1) return 1 - Math.exp(-speed * x) * (1 + speed * x)
  const w = speed * Math.sqrt(1 - damping * damping)
  return 1 - Math.exp(-damping * speed * x) * (Math.cos(w * x) + ((damping * speed) / w) * Math.sin(w * x))
}

/** Sharpens into place without moving: for titles, which land and then stay dead still. */
export function blurIn(p: number, blur = 10): React.CSSProperties {
  return { opacity: p, filter: p < 1 ? `blur(${((1 - p) * blur).toFixed(2)}px)` : undefined }
}

/** Slides in a short way from one side as `p` goes 0 to 1. */
export function slide(p: number, from: "left" | "right" | "up" | "down" = "up", by = 60): React.CSSProperties {
  const d = (1 - p) * by
  const [x, y] = from === "left" ? [-d, 0] : from === "right" ? [d, 0] : from === "down" ? [0, -d] : [0, d]
  return { opacity: Math.min(1, p * 1.6), transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)` }
}

/* ---------- the recorded voice ---------- */

/** One word of the narration and when it is spoken, in seconds from the start of the scene. */
export type Spoken = { w: string; s: number; e: number }

const plain = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")

/**
 * The moment the narrator starts saying `phrase` (its first words are enough), so the picture can arrive with
 * the word. `fallback` is used when the voice has not been recorded yet or the phrase is not found.
 */
export function when(voice: Spoken[] | undefined, phrase: string, fallback: number): number {
  const wanted = phrase.split(/\s+/).map(plain).filter(Boolean)
  if (!voice?.length || !wanted.length) return fallback
  for (let i = 0; i + wanted.length <= voice.length; i++) {
    if (wanted.every((word, k) => plain(voice[i + k].w) === word)) return Math.max(0, voice[i].s - 0.12)
  }
  return fallback
}

/* ---------- type ---------- */

/** The type sizes of a stage. Use these, not sizes of your own, so every scene of a film is set alike. */
export function type(tall: boolean) {
  return tall
    ? { hero: 148, display: 96, title: 64, body: 40, label: 28, micro: 24 }
    : { hero: 168, display: 104, title: 60, body: 36, label: 24, micro: 20 }
}

/** Text that arrives word by word, sharpening into place, and then holds still. */
export const Words: React.FC<{ t: number; at?: number; gap?: number; style?: React.CSSProperties; children: string }> = ({ t, at = 0.2, gap = 0.07, style, children }) => (
  <span style={style}>
    {children.split(/(\s+)/).map((part, index) =>
      part.trim() ? (
        <span key={index} style={{ display: "inline-block", ...blurIn(appear(t, at + (index / 2) * gap, 0.32), 8) }}>
          {part}
        </span>
      ) : (
        part
      ),
    )}
  </span>
)

/**
 * The scene's line of type, set in the film's display face. It arrives word by word and then does not move.
 * Wrap the one word that carries the meaning in `<b>` to set it in the accent colour. Place it with `left`, `top`
 * and `width`, or leave them out for the usual place (top-left on the wide stage, top-centre on the tall one).
 */
export const Title: React.FC<{
  c: Colours
  t: number
  tall: boolean
  at?: number
  size?: number
  left?: number
  top?: number
  width?: number
  align?: "left" | "center"
  eyebrow?: string
  sub?: string
  children: React.ReactNode
}> = ({ c, t, tall, at = 0.15, size, left, top, width, align, eyebrow, sub, children }) => {
  const look = c.look
  const sizes = type(tall)
  const big = size ?? sizes.display
  const parts = React.Children.toArray(children)
  let order = 0
  const word = (text: string, key: string, colour?: string) =>
    text.split(/(\s+)/).map((part, index) => {
      if (!part.trim()) return part
      const p = appear(t, at + 0.12 + order++ * 0.075, 0.34)
      return (
        <span key={key + index} style={{ display: "inline-block", color: colour, ...blurIn(p, 9) }}>
          {part}
        </span>
      )
    })
  return (
    <div
      style={{
        position: "absolute",
        left: left ?? (tall ? 70 : 110),
        top: top ?? (tall ? 250 : 96),
        width: width ?? (tall ? 940 : 1300),
        textAlign: align ?? (tall ? "center" : "left"),
        color: c.text,
      }}
    >
      {eyebrow ? (
        <div style={{ ...blurIn(appear(t, at, 0.4), 6), fontFamily: look.mono, fontSize: sizes.micro, fontWeight: 500, letterSpacing: "0.22em", textTransform: "uppercase", color: c.accent, marginBottom: big * 0.22 }}>
          {eyebrow}
        </div>
      ) : null}
      <div style={{ fontFamily: look.display, fontSize: big, fontWeight: look.weight, lineHeight: look.leading, letterSpacing: look.tracking, textWrap: "balance" }}>
        {parts.map((part, index) =>
          typeof part === "string" || typeof part === "number"
            ? word(String(part), "w" + index)
            : React.isValidElement<{ children?: React.ReactNode }>(part)
              ? word(String(part.props.children ?? ""), "b" + index, c.accent)
              : part,
        )}
      </div>
      {sub ? (
        <div style={{ ...blurIn(appear(t, at + 0.5 + order * 0.075, 0.5), 6), marginTop: big * 0.28, fontFamily: look.text, fontSize: sizes.body, fontWeight: 400, lineHeight: 1.35, color: c.muted, textWrap: "balance" }}>
          {sub}
        </div>
      ) : null}
    </div>
  )
}

/** A very large figure, set in the film's numeral face: the hero of a scene about a number. */
export const Figure: React.FC<{ c: Colours; size: number; colour?: string; style?: React.CSSProperties; children: React.ReactNode }> = ({ c, size, colour, style, children }) => (
  <div style={{ fontFamily: c.look.numeral, fontSize: size, fontWeight: c.look.weight, lineHeight: 0.95, letterSpacing: "-0.045em", fontVariantNumeric: "tabular-nums", color: colour ?? c.text, whiteSpace: "nowrap", ...style }}>
    {children}
  </div>
)

/** A small quiet label in capitals: a category, a unit, a date. Not a button and not a badge. */
export const Label: React.FC<{ c: Colours; size?: number; colour?: string; style?: React.CSSProperties; children: React.ReactNode }> = ({ c, size = 22, colour, style, children }) => (
  <div style={{ fontFamily: c.look.mono, fontSize: size, fontWeight: 500, letterSpacing: "0.18em", textTransform: "uppercase", color: colour ?? c.muted, whiteSpace: "nowrap", ...style }}>
    {children}
  </div>
)

/** A hairline that draws itself from one end as `p` goes 0 to 1. Lines organise a frame better than boxes do. */
export const Rule: React.FC<{ c: Colours; left: number; top: number; width?: number; height?: number; p?: number; colour?: string }> = ({ c, left, top, width, height, p = 1, colour }) => {
  const across = height === undefined
  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        width: across ? width : 2,
        height: across ? 2 : height,
        background: colour ?? c.hair,
        transform: across ? `scaleX(${p})` : `scaleY(${p})`,
        transformOrigin: "0 0",
      }}
    />
  )
}

/* ---------- camera, shots, pictures ---------- */

type Move = "push" | "pull" | "left" | "right" | "up" | "down" | "none"

/**
 * A camera over everything inside it: one slow move across the whole scene (or between `from` and `to`), easing
 * at both ends. `amount` is how far: 0.06 is a gentle push, 0.12 is strong. Wrap the picture, not the title.
 */
export const Camera: React.FC<{ t: number; seconds: number; W: number; H: number; move?: Move; amount?: number; from?: number; to?: number; origin?: string; children: React.ReactNode }> = ({
  t,
  seconds,
  W,
  H,
  move = "push",
  amount = 0.06,
  from = 0,
  to,
  origin = "50% 50%",
  children,
}) => {
  const p = tween(t, [from, to ?? seconds], [0, 1], "inOut")
  const scale = move === "push" ? 1 + amount * p : move === "pull" ? 1 + amount * (1 - p) : 1 + amount
  const x = move === "left" ? amount * W * (0.5 - p) : move === "right" ? amount * W * (p - 0.5) : 0
  const y = move === "up" ? amount * H * (0.5 - p) : move === "down" ? amount * H * (p - 0.5) : 0
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: move === "none" ? undefined : `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(5)})`, transformOrigin: origin }}>
      {children}
    </div>
  )
}

/**
 * One shot of a scene: its children are on screen only between `from` and `to` seconds. A scene of more than five
 * seconds is two or three shots, each a different framing of the same idea. A shot sharpens in quickly and leaves
 * faster than it came; give `enter="cut"` for a hard cut.
 */
export const Shot: React.FC<{ t: number; from: number; to: number; W: number; H: number; enter?: "blur" | "cut" | "rise"; children: React.ReactNode }> = ({ t, from, to, W, H, enter = "blur", children }) => {
  if (t < from - 0.02 || t > to + 0.02) return null
  const arrive = enter === "cut" ? 1 : tween(t, [from, from + 0.3], [0, 1], "out")
  const leave = tween(t, [to - 0.16, to], [1, 0], "in")
  const p = Math.min(arrive, leave)
  const scale = enter === "rise" ? 1.04 - 0.04 * arrive : 1
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: p, filter: p < 1 && enter !== "cut" ? `blur(${((1 - p) * 10).toFixed(2)}px)` : undefined, transform: scale !== 1 ? `scale(${scale.toFixed(4)})` : undefined }}>
      {children}
    </div>
  )
}

/** The moments that split a scene of `seconds` into `count` shots: shots(9, 3) is [0, 3, 6, 9]. */
export function shots(seconds: number, count: number): number[] {
  return Array.from({ length: count + 1 }, (_, index) => Math.round(((seconds * index) / count) * 100) / 100)
}

/**
 * A photograph or still filling the whole frame behind the scene, moving slowly, darkened towards the side where
 * the words go so they stay readable. `src` is a file listed under "Pictures you can use". It reaches past the
 * stage, so it also fills the square and portrait shapes.
 */
export const Backdrop: React.FC<{ c: Colours; src: string; t: number; seconds: number; W: number; H: number; move?: Move; scrim?: number; side?: "left" | "bottom" | "all"; at?: number }> = ({
  c,
  src,
  t,
  seconds,
  W,
  H,
  move = "push",
  scrim = 0.72,
  side = "left",
  at = 0,
}) => {
  const p = tween(t, [0, seconds], [0, 1], "inOut")
  const scale = move === "push" ? 1.04 + 0.07 * p : move === "pull" ? 1.11 - 0.07 * p : 1.08
  const x = move === "left" ? 2 * (0.5 - p) : move === "right" ? 2 * (p - 0.5) : 0
  const y = move === "up" ? 2 * (0.5 - p) : move === "down" ? 2 * (p - 0.5) : 0
  const shade = (a: number) => alpha(c.bg, a)
  const veil =
    side === "left"
      ? `linear-gradient(90deg, ${shade(scrim)} 0%, ${shade(scrim * 0.78)} 38%, ${shade(scrim * 0.18)} 72%, ${shade(0.05)} 100%)`
      : side === "bottom"
        ? `linear-gradient(180deg, ${shade(0.1)} 0%, ${shade(scrim * 0.35)} 45%, ${shade(scrim)} 100%)`
        : shade(scrim)
  return (
    <div style={{ position: "absolute", left: -W * 0.5, top: -H * 0.5, width: W * 2, height: H * 2, overflow: "hidden", opacity: appear(t, at, 0.5) }}>
      <Img src={staticFile(src)} style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", objectFit: "cover", transform: `translate3d(${x.toFixed(3)}%, ${y.toFixed(3)}%, 0) scale(${scale.toFixed(5)})` }} />
      <div style={{ position: "absolute", inset: 0, background: veil }} />
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse at 50% 50%, ${alpha("#000000", 0)} 40%, ${alpha("#000000", 0.38)} 100%)` }} />
    </div>
  )
}

/**
 * A surface in the film's own style: a tinted panel with a hairline, not a white card with a shadow. Use it
 * sparingly; most things need no box at all. For a white product screen use `Card`.
 */
export const Panel: React.FC<{ c: Colours; left?: number; top?: number; right?: number; bottom?: number; width?: number; height?: number; strong?: boolean; style?: React.CSSProperties; children?: React.ReactNode }> = ({
  c,
  strong,
  style,
  children,
  ...place
}) => (
  <div
    style={{
      position: "absolute",
      background: strong ? mix(c.bg, c.text, c.dark ? 0.1 : 0.06) : mix(c.bg, c.text, c.dark ? 0.055 : 0.03),
      border: `1.5px solid ${c.hair}`,
      borderRadius: c.look.radius,
      overflow: "hidden",
      ...place,
      ...style,
    }}
  >
    {children}
  </div>
)

/** A bar that fills to `value` (0 to 1) as `p` goes 0 to 1: for a progress, a share, one bar of a chart. */
export const Bar: React.FC<{ c: Colours; left: number; top: number; width: number; height?: number; value: number; p: number; colour?: string }> = ({ c, left, top, width, height = 10, value, p, colour }) => (
  <div style={{ position: "absolute", left, top, width, height, borderRadius: height, background: c.hair, overflow: "hidden" }}>
    <div style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: "100%", borderRadius: height, background: colour ?? c.accent, transform: `scaleX(${p})`, transformOrigin: "0 50%" }} />
  </div>
)
