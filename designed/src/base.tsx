/**
 * The kit for coded scenes: scenes written for one video by Claude Code (see pipeline/film.py and designed/KIT.md).
 * A coded scene is a React component that draws on a fixed stage (1920x1080 wide, or 1080x1920 tall) from the
 * time `t` in seconds. Everything here is pure: the same `t` always gives the same picture.
 */
import React from "react"
import { Easing, interpolate } from "remotion"

import { alpha, lightness, lookOf, mix, type Brand, type Look } from "./lib"

export { alpha, mix }

/** The colours of the video, worked out from its three brand colours. */
export type Colours = {
  /** The page behind everything (already drawn; use it for cut-outs). */
  bg: string
  /** The brand's accent, and softer and deeper versions of it. */
  accent: string
  accentSoft: string
  accentDeep: string
  /** Text on the page, and a quieter version. */
  text: string
  muted: string
  /** A surface for cards, windows and screens, its text, its quiet text, and its hairline. */
  card: string
  cardText: string
  cardMuted: string
  line: string
  /** Meanings. */
  good: string
  warn: string
  bad: string
  /** True when the page is dark. */
  dark: boolean
  /** A hairline on the page itself: rules, panel edges, chart axes. */
  hair: string
  /** The film's look: its faces (`look.display`, `look.text`, `look.mono`), headline weight and panel radius. */
  look: Look
}

export function colours(brand: Brand, look: Look = lookOf(undefined, "en")): Colours {
  const dark = lightness(brand.background) < 0.5
  const card = dark ? "#ffffff" : "#ffffff"
  const cardText = dark ? mix(brand.background, "#000000", 0.25) : mix(brand.text, "#000000", 0.1)
  return {
    bg: brand.background,
    accent: brand.accent,
    accentSoft: alpha(brand.accent, 0.16),
    accentDeep: mix(brand.accent, "#000000", 0.25),
    text: brand.text,
    muted: alpha(brand.text, 0.68),
    card,
    cardText,
    cardMuted: mix(cardText, "#ffffff", 0.45),
    line: mix(cardText, "#ffffff", 0.86),
    good: "#16a34a",
    warn: "#f59e0b",
    bad: "#dc2626",
    dark,
    hair: alpha(brand.text, dark ? 0.16 : 0.14),
    look,
  }
}

export type SceneProps = {
  /** Seconds since the scene began. */
  t: number
  /** How long the scene lasts, in the same seconds as `t`. */
  seconds: number
  /** True on the tall stage (1080x1920), false on the wide one (1920x1080). */
  tall: boolean
  /** The stage's size. */
  W: number
  H: number
  c: Colours
  language: string
  /** The narration of this scene, word by word, with when each is spoken (empty until the voice is recorded). */
  voice: { w: string; s: number; e: number }[]
  /** When the music's beats fall in this scene, in seconds from its start (empty when the video has no studio music). */
  beats: number[]
}

/* ---------- motion: ease-out only, no bounce ---------- */

const OUT = Easing.bezier(0.16, 1, 0.3, 1)

/** `v` mapped from [a, b] to [c, d], fast at first and gentle at the end, held outside the range. */
export function ease(v: number, [a, b]: [number, number], [c, d]: [number, number]): number {
  return interpolate(v, [a, Math.max(b, a + 0.01)], [c, d], { easing: OUT, extrapolateLeft: "clamp", extrapolateRight: "clamp" })
}

/** 0 to 1, starting at `start` seconds and taking `length` seconds. */
export function appear(t: number, start: number, length = 0.6): number {
  return ease(t, [start, start + length], [0, 1])
}

/** 1 while `t` is between the two moments, with soft edges: for things that come and go. */
export function during(t: number, from: number, to: number, edge = 0.4): number {
  return Math.min(appear(t, from, edge), 1 - appear(t, to - edge, edge))
}

/** A slow drift between -1 and 1, for idle movement. Give each thing its own `seed`. */
export function drift(t: number, seed = 0, speed = 1): number {
  return Math.sin(t * 1.3 * speed + seed * 2.1)
}

/** The style that fades and lifts something into place as `p` goes from 0 to 1. */
export function rise(p: number, by = 28): React.CSSProperties {
  return { opacity: p, transform: `translate3d(0, ${((1 - p) * by).toFixed(2)}px, 0)` }
}

/** Counts up to `to`: countTo(1250, p) at p = 0.5 is "625". Keeps Indian digit grouping. */
export function countTo(to: number, p: number, decimals = 0): string {
  return (to * Math.max(0, Math.min(1, p))).toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
}

/* ---------- building blocks ---------- */

type Place = { left?: number; top?: number; right?: number; bottom?: number; width?: number; height?: number }

/** An absolutely placed box. Everything on the stage is placed in stage pixels. */
export const Box: React.FC<Place & { style?: React.CSSProperties; children?: React.ReactNode }> = ({ style, children, ...place }) => (
  <div style={{ position: "absolute", ...place, ...style }}>{children}</div>
)

/** The scene's headline, in the same place in every scene: top-left on the wide stage, top-centre on the tall one. */
export const Headline: React.FC<{ c: Colours; t: number; tall: boolean; at?: number; eyebrow?: string; small?: React.ReactNode; children: React.ReactNode }> = ({
  c,
  t,
  tall,
  at = 0.15,
  eyebrow,
  small,
  children,
}) => {
  const p = appear(t, at, 0.7)
  const s = appear(t, at + 0.35, 0.7)
  return (
    <div
      style={{
        position: "absolute",
        left: tall ? 70 : 110,
        top: tall ? 250 : 84,
        width: tall ? 940 : 1380,
        textAlign: tall ? "center" : "left",
      }}
    >
      {eyebrow ? (
        <div style={{ ...rise(p, 14), fontSize: tall ? 30 : 26, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: c.accent, marginBottom: 16 }}>
          {eyebrow}
        </div>
      ) : null}
      <div style={{ ...rise(p, 22), fontFamily: c.look.display, fontSize: tall ? 76 : 68, fontWeight: c.look.weight, lineHeight: c.look.leading, letterSpacing: c.look.tracking, color: c.text, textWrap: "balance" }}>
        {children}
      </div>
      {small ? (
        <div style={{ ...rise(s, 16), marginTop: 20, fontSize: tall ? 38 : 34, fontWeight: 500, lineHeight: 1.35, color: c.muted, textWrap: "balance" }}>{small}</div>
      ) : null}
    </div>
  )
}

/** A white surface with a soft shadow: the base of every window, panel and tile. */
export const Card: React.FC<Place & { c: Colours; radius?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({
  c,
  radius = 22,
  style,
  children,
  ...place
}) => (
  <div
    style={{
      position: "absolute",
      background: c.card,
      color: c.cardText,
      borderRadius: radius,
      overflow: "hidden",
      boxShadow: `0 30px 70px ${alpha("#000000", c.dark ? 0.45 : 0.16)}, 0 2px 0 ${alpha("#ffffff", 0.06)}`,
      ...place,
      ...style,
    }}
  >
    {children}
  </div>
)

/** A phone. Its screen is 9:19.5; draw the app inside as children, in the screen's own pixels (width - 28 wide). */
export const Phone: React.FC<Place & { c: Colours; width: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({
  c,
  width,
  style,
  children,
  ...place
}) => {
  const height = Math.round(width * 2.05)
  return (
    <div
      style={{
        position: "absolute",
        width,
        height,
        borderRadius: width * 0.14,
        background: "#0f1320",
        padding: 14,
        boxShadow: `0 40px 90px ${alpha("#000000", c.dark ? 0.55 : 0.28)}, inset 0 0 0 2px ${alpha("#ffffff", 0.14)}`,
        ...place,
        ...style,
      }}
    >
      <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: width * 0.105, overflow: "hidden", background: "#f5f7fb", color: c.cardText }}>
        {children}
        <div style={{ position: "absolute", left: "50%", top: 12, width: width * 0.28, height: 22, marginLeft: -(width * 0.14), borderRadius: 20, background: "#0f1320" }} />
      </div>
    </div>
  )
}

/** A browser window with a title bar. Draw the page inside as children. */
export const Browser: React.FC<Place & { c: Colours; address?: string; style?: React.CSSProperties; children?: React.ReactNode }> = ({
  c,
  address,
  style,
  children,
  ...place
}) => (
  <Card c={c} radius={18} {...place} style={style}>
    <div style={{ height: 52, display: "flex", alignItems: "center", gap: 10, padding: "0 20px", background: mix(c.card, "#000000", 0.05), borderBottom: `1px solid ${c.line}` }}>
      {["#ff5f57", "#febc2e", "#28c840"].map((dot) => (
        <span key={dot} style={{ width: 14, height: 14, borderRadius: "50%", background: dot }} />
      ))}
      <span style={{ marginLeft: 16, flex: "0 1 46%", height: 28, borderRadius: 14, background: mix(c.card, "#000000", 0.09), display: "flex", alignItems: "center", padding: "0 14px", fontSize: 16, color: c.cardMuted }}>
        {address}
      </span>
    </div>
    <div style={{ position: "relative", width: "100%", height: "calc(100% - 52px)" }}>{children}</div>
  </Card>
)

/** A rounded label: a status, a tag, a count. */
export const Pill: React.FC<{ colour: string; solid?: boolean; size?: number; style?: React.CSSProperties; children: React.ReactNode }> = ({
  colour,
  solid,
  size = 24,
  style,
  children,
}) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: size * 0.4,
      padding: `${size * 0.3}px ${size * 0.7}px`,
      borderRadius: size * 2,
      fontSize: size,
      fontWeight: 700,
      lineHeight: 1.1,
      whiteSpace: "nowrap",
      background: solid ? colour : alpha(colour, 0.14),
      color: solid ? "#ffffff" : colour,
      ...style,
    }}
  >
    {children}
  </span>
)

/** A rounded square holding an icon. */
export const IconTile: React.FC<{ colour: string; size?: number; solid?: boolean; style?: React.CSSProperties; children: React.ReactNode }> = ({
  colour,
  size = 96,
  solid,
  style,
  children,
}) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: size * 0.26,
      display: "grid",
      placeItems: "center",
      fontSize: size * 0.5,
      background: solid ? colour : alpha(colour, 0.15),
      color: solid ? "#ffffff" : colour,
      flex: "none",
      ...style,
    }}
  >
    {children}
  </div>
)

/** A grey bar standing in for a line of text inside a mock screen. */
export const Line: React.FC<{ width: number | string; height?: number; colour?: string; style?: React.CSSProperties }> = ({ width, height = 14, colour = "#d5dbe6", style }) => (
  <div style={{ width, height, borderRadius: height, background: colour, ...style }} />
)

/** The SVG path of a smooth line through `values` (each 0 to 1, 1 at the top) inside a box. For charts. */
export function linePath(values: number[], x: number, y: number, width: number, height: number): string {
  const points = values.map((value, index) => [x + (index / Math.max(1, values.length - 1)) * width, y + (1 - value) * height])
  return points.map(([px, py], index) => (index ? `L${px.toFixed(1)},${py.toFixed(1)}` : `M${px.toFixed(1)},${py.toFixed(1)}`)).join(" ")
}
