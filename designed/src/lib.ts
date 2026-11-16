import { Easing, interpolate } from "remotion"

export type Brand = { background: string; accent: string; text: string }

export type Job = {
  /** "coded" is a scene written for one video (see Film.tsx); the others are the built-in layouts. */
  template: "title" | "bullets" | "stat" | "screenshot" | "coded"
  props: Record<string, unknown>
  width: number
  height: number
  fps: number
  seconds: number
  frames: number
  brand: Brand
  language: string
  /** Set by render.mjs for the screenshot template: where the browser can fetch the picture. */
  imageUrl?: string
  /** Set by calculateMetadata once the picture has been measured. */
  imageWidth?: number
  imageHeight?: number
}

/* ---------- colour ---------- */

export function rgb(hex: string): [number, number, number] {
  let h = hex.replace("#", "")
  if (h.length === 3) h = h.split("").map((c) => c + c).join("")
  const n = parseInt(h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function alpha(hex: string, a: number): string {
  const [r, g, b] = rgb(hex)
  return `rgba(${r},${g},${b},${a})`
}

export function mix(from: string, to: string, t: number): string {
  const a = rgb(from)
  const b = rgb(to)
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t))
  return `rgb(${c[0]},${c[1]},${c[2]})`
}

/** 0 (black) to 1 (white). */
export function lightness(hex: string): number {
  const [r, g, b] = rgb(hex)
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
}

/* ---------- type ---------- */

const INDIC = /^(hi|kn|ta|te|ml|mr|bn|gu|pa|or|od|as|ne|kok|sa)\b/i

/** Fonts that ship with Windows. Nirmala UI draws every Indian script; Segoe UI draws Latin. */
export function fontStack(language: string): string {
  return INDIC.test(language)
    ? '"Nirmala UI", "Segoe UI", "Segoe UI Symbol", sans-serif'
    : '"Segoe UI", "Nirmala UI", "Segoe UI Symbol", sans-serif'
}

/** Indian scripts carry marks above and below the line, so they need more room between lines. */
export function leading(language: string, latin: number): number {
  return INDIC.test(language) ? latin + 0.22 : latin
}

/* ---------- layout ---------- */

export type Box = { x: number; y: number; w: number; h: number }

export type Layout = {
  width: number
  height: number
  /** The shorter side: sizes are fractions of it, so every canvas gets the same proportions. */
  short: number
  landscape: boolean
  /** Side margin. */
  pad: number
  /** Top margin for anything that stays left of the logo. */
  topPad: number
  /** The logo is overlaid top-right later; text stays out of this corner. */
  logo: { left: number; bottom: number }
  /** Where text may go when it uses the full width: below the logo, above the captions. */
  safe: Box
}

export function layout(width: number, height: number): Layout {
  const short = Math.min(width, height)
  const ratio = height / width
  const landscape = ratio < 0.8
  const pad = Math.round(Math.max(short * 0.075, width * 0.07))
  const topPad = Math.round(short * 0.07)
  // Logo: 16% of the shorter side wide, 4% margin; assumed no taller than it is wide, plus breathing room.
  const logoBottom = Math.round(short * 0.225)
  const logoLeft = Math.round(width - short * 0.235)
  // Captions: the bottom 24% on 9:16, 12% elsewhere, plus breathing room.
  const captions = Math.round(height * (ratio > 1.5 ? 0.24 : 0.12) + short * 0.02)
  return {
    width,
    height,
    short,
    landscape,
    pad,
    topPad,
    logo: { left: logoLeft, bottom: logoBottom },
    safe: { x: pad, y: logoBottom, w: width - 2 * pad, h: height - logoBottom - captions },
  }
}

/* ---------- motion ---------- */

const OUT = Easing.bezier(0.16, 1, 0.3, 1)
const IN_OUT = Easing.bezier(0.45, 0, 0.25, 1)

/** 0 to 1 between `start` and `start + length` (seconds), fast at first and gentle at the end. */
export function enter(t: number, start: number, length = 0.8): number {
  return interpolate(t, [start, start + Math.max(length, 0.05)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: OUT,
  })
}

/** 0 to 1 between two moments, gentle at both ends. */
export function glide(t: number, start: number, end: number): number {
  return interpolate(t, [start, Math.max(end, start + 0.05)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: IN_OUT,
  })
}

/**
 * Squeezes a template's timings into short scenes: everything has arrived half a second
 * before the end, however short the scene is.
 */
export function pace(seconds: number, lastArrival: number): number {
  const room = Math.max(0.25, seconds - 0.6)
  return Math.min(1, room / lastArrival)
}

/* ---------- numbers ---------- */

/**
 * "95%" at progress 0.5 is "48%": the first number in the text counts up, the words around it stay.
 * At progress 1 the text is returned exactly as written.
 */
export function countUp(value: string, progress: number): string {
  if (progress >= 1) return value
  const found = value.match(/\d[\d,]*(?:\.\d+)?/)
  if (!found || found.index === undefined) return value
  const written = found[0]
  const target = Number(written.replace(/,/g, ""))
  if (!Number.isFinite(target)) return value
  const decimals = (written.split(".")[1] || "").length
  const now = (target * Math.max(0, progress)).toFixed(decimals)
  let shown = now
  if (written.includes(",")) {
    const western = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(written)
    shown = Number(now).toLocaleString(western ? "en-US" : "en-IN", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  }
  return value.slice(0, found.index) + shown + value.slice(found.index + written.length)
}
