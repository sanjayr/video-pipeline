import React from "react"

import { Rise, type Colours } from "../../src/kit"

/* Illustration fills named by the film's direction: sunny yellow and sky blue fill shapes only, never type. */
export const SKY = "#8CC6EA"
export const SUN = "#F5C443"
export const SKIN = "#C68A62"

/* The memory dot: every scene ends with it alone at the centre of the stage, this size, and the next begins there. */
export const R0 = 28

export const lerp = (a: number, b: number, p: number) => a + (b - a) * p

/** The memory: a solid round dot centred on (x, y). */
export const Dot: React.FC<{ x: number; y: number; r: number; colour: string; opacity?: number; children?: React.ReactNode }> = ({ x, y, r, colour, opacity = 1, children }) =>
  r <= 0.3 ? null : (
    <div style={{ position: "absolute", left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderRadius: r, background: colour, opacity, display: "grid", placeItems: "center", overflow: "hidden" }}>{children}</div>
  )

/** A headline of a few lines, each rising through its mask line; `p(n)` is the progress of line n. */
export const Lines: React.FC<{ c: Colours; lines: React.ReactNode[]; left: number; top: number; size: number; p: (n: number) => number; colour?: string; align?: "left" | "center"; width?: number }> = ({
  c,
  lines,
  left,
  top,
  size,
  p,
  colour,
  align = "left",
  width,
}) => (
  <>
    {lines.map((line, n) => (
      <div key={n} style={{ position: "absolute", left, top: top + n * size * 1.1, width, textAlign: align, fontFamily: c.look.display, fontSize: size, fontWeight: c.look.weight, letterSpacing: c.look.tracking, lineHeight: 1.08, whiteSpace: "nowrap", color: colour ?? c.text }}>
        <Rise p={p(n)}>{line}</Rise>
      </div>
    ))}
  </>
)

/** The pages' text rows: where each row starts and how long it is, as a share of the page. */
export const ROWS = [1, 0.82, 0.94, 0.68, 0.88]

/**
 * A large open book seen flat-on: a navy cover, a sky-blue left page and a sunny right page, five rows of text on
 * each. `open` unfolds the pages from the spine; `row(page, n)` is how much of each row is written (0 to 1).
 */
export const OpenBook: React.FC<{ c: Colours; x: number; y: number; w: number; h: number; open: number; row: (page: number, n: number) => number }> = ({ c, x, y, w, h, open, row }) => {
  const mid = w / 2
  const page = (side: 1 | -1) => {
    const edge = mid + side * mid
    return `M ${mid} ${h * 0.08} Q ${mid + side * mid * 0.5} ${-h * 0.03} ${edge} ${h * 0.05} L ${edge} ${h * 0.93} Q ${mid + side * mid * 0.5} ${h * 0.86} ${mid} ${h} Z`
  }
  const g = (h * 0.62) / ROWS.length
  return (
    <svg width={w + 40} height={h + 40} viewBox={`-20 -20 ${w + 40} ${h + 40}`} style={{ position: "absolute", left: x - 20, top: y - 20, overflow: "visible" }}>
      <g transform={`translate(${mid} ${h}) scale(${Math.max(0.001, open)} ${Math.max(0.001, open)}) translate(${-mid} ${-h})`}>
        <path d={`M ${-14} ${h * 0.09} L ${w + 14} ${h * 0.09} L ${w + 14} ${h * 0.97} Q ${mid * 1.5} ${h * 0.92} ${mid} ${h + 20} Q ${mid * 0.5} ${h * 0.92} ${-14} ${h * 0.97} Z`} fill={c.text} />
        <path d={page(-1)} fill={SKY} />
        <path d={page(1)} fill={SUN} />
        <path d={`M ${mid} ${h * 0.08} L ${mid} ${h}`} stroke={c.text} strokeWidth={5} />
        {[0, 1].map((side) =>
          ROWS.map((len, n) => {
            const left = side ? mid + w * 0.07 : w * 0.07
            const full = (side ? ROWS[(n + 2) % ROWS.length] : len) * w * 0.34
            const f = Math.max(0, Math.min(1, row(side, n)))
            return f > 0.001 ? <rect key={`${side}-${n}`} x={left} y={h * 0.2 + n * g} width={full * f} height={Math.max(10, h * 0.035)} rx={Math.max(5, h * 0.0175)} fill={c.text} fillOpacity={0.62} /> : null
          }),
        )}
      </g>
    </svg>
  )
}

/** Where a row of `OpenBook` ends, in stage pixels: where its memory sits. */
export function rowEnd(x: number, y: number, w: number, h: number, side: number, n: number): { x: number; y: number } {
  const mid = w / 2
  const left = side ? mid + w * 0.07 : w * 0.07
  const full = (side ? ROWS[(n + 2) % ROWS.length] : ROWS[n]) * w * 0.34
  const g = (h * 0.62) / ROWS.length
  return { x: x + left + full + h * 0.06, y: y + h * 0.2 + n * g + Math.max(10, h * 0.035) / 2 }
}
