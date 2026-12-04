import React from "react"

import { alpha, between, Camera, fitType, Letters, Rise, textWidth, tween, when, type SceneProps } from "../../src/kit"

/**
 * s02, "The Workshop Details" (advert, 7.2 seconds).
 *
 * The motif is the blue ledger entry, picked up where s01 left it: level on its rule. Shot 1: it slides under
 * "Books in Order" as the name rises huge, letter by letter, then thickens into a band that holds "Free online
 * workshop" in cream. Shot 2: on "Saturday" the ruled page scrolls up and the block slides off the band (the line
 * stays, now slate with "Free" in blue) and grows exactly to one row holding the date, fitted to the full measure.
 * Shot 3: the block extends one row down as "10 am" rises, then one more as "Just one hour" rises on the next rule.
 * It ends with the type sinking through its rules and the block shrinking back to one level entry on its rule, alone.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const look = c.look
  const face = look.display
  const weight = 700
  const track = -0.045

  /* the moments of the scene */
  const free = 0.62
  const date = Math.max(2.2, when(voice, "Saturday", 2.8))
  const ten = Math.max(date + 0.9, when(voice, "at 10 am", 4.4))
  const leave = seconds - 0.6
  const hour = Math.min(leave - 0.8, Math.max(ten + 0.7, when(voice, "just one hour", 5.4)))

  const margin = tall ? 70 : 110
  const measure = W - margin * 2
  const wide = (text: string, size: number, w = weight) => textWidth(text, face, size, w) + track * size * text.length
  /* the size at which a line, with its tracking, exactly fills a width */
  const fitW = (line: string, width: number, most: number) => {
    const s0 = fitType(line, width, face, weight, 1000)
    return Math.min(most, (s0 * width) / Math.max(1, wide(line, s0)))
  }

  /* where s01 left the block (same sums as s01), in stage pixels */
  const s01End = (() => {
    const fit = (line: string, most: number) => Math.min(most, fitType(line, measure, face, weight, most * 2) * 1.06)
    if (tall) {
      const s3 = fit("slips?", 350)
      return { left: margin - 22, top: 1150 + s3 * 0.22, width: wide("order,", s3) + 44, height: 64 }
    }
    const s2 = fit("loose slips?", 420)
    const top = 250 + 150 * 1.16
    return { left: margin + wide("Bring ", s2) + s2 * 0.04 - 22, top: top + s2 * 0.86 + s2 * 0.22, width: wide("order,", s2) + 44, height: 34 }
  })()

  /* the date block: its inner measure and the three rows it holds */
  const inset = tall ? 40 : 44
  const blockLeft = margin - 22
  const blockWidth = measure + 44
  const inner = blockWidth - inset * 2
  const textLeft = blockLeft + inset
  const dateLines = tall ? ["Saturday,", "12 December 2026"] : ["Saturday, 12 December 2026"]
  const D = Math.min(...dateLines.map((l) => fitW(l, inner, tall ? 140 : 160)))
  const T = tall ? Math.min(fitW("10 am", inner * 0.62, 220), D * 1.75) : D * 1.12

  /* one layout for each stage (page pixels; the page scrolls up by `drop` and, on the tall stage, the name settles
     smaller as the date arrives) */
  const S = tall
    ? { top: 250, names: [{ text: "Books in", size: fitW("Books in", measure, 240) }, { text: "Order", size: fitW("Order", measure, 340) }], settle: 0.55, sub: 56, entry: 40, pad: 26, drop: 230, label: { left: margin, top: 180, size: 28 }, pitch: 96, origin: "30% 45%" }
    : { top: 130, names: [{ text: "Books in Order", size: fitW("Books in Order", 1620 - margin, 204) }], settle: 1, sub: 54, entry: 34, pad: 20, drop: 200, label: { left: margin, top: 100, size: 24 }, pitch: 84, origin: "30% 40%" }

  /* the page scroll, the name settling, the block's shots */
  const p1 = tween(t, [0.1, 0.55], [0, 1], "inOut")
  const p2 = tween(t, [free - 0.05, free + 0.4], [0, 1], "inOut")
  const p3 = tween(t, [date - 0.25, date + 0.55], [0, 1], "inOut")
  const pB = tween(t, [ten - 0.15, ten + 0.4], [0, 1], "inOut")
  const pC = tween(t, [hour - 0.15, hour + 0.4], [0, 1], "inOut")
  const p4 = tween(t, [leave, leave + 0.42], [0, 1], "inOut")
  const drop = S.drop * (1 - p3)
  const k = 1 + (S.settle - 1) * p3

  type Line = { text: string; top: number; size: number }
  const names: Line[] = []
  let y = S.top
  S.names.forEach((n, i) => {
    const size = n.size * k
    names.push({ text: n.text, top: y, size })
    y += size * (i < S.names.length - 1 ? 1.04 : 0)
  })
  const base = (l: Line) => l.top + l.size * 0.86
  const last = names[names.length - 1]
  const gap = Math.min(last.size * 0.13, 40)

  /* the block's shapes: an entry under the name, a band holding the sub-line, the date block row by row, an entry */
  const ul = { left: blockLeft, top: base(last) + gap, width: wide(last.text, last.size) + 44, height: S.entry }
  const band = { left: blockLeft, top: ul.top, width: wide("Free online workshop", S.sub, 500) + 64, height: S.sub * 1.5 }
  const dTop = band.top + band.height + (tall ? 28 : 24)

  /* rows inside the block: each line stands on its baseline, each row ends on a rule */
  const rowA = dTop + S.pad
  const dateTops = dateLines.map((_, i) => rowA + i * D * 1.04)
  const dateBase = dateTops[dateTops.length - 1] + D * 0.86
  const rule1 = dateBase + D * 0.25
  const tenTop = rule1 + T * 0.05
  const tenBase = tenTop + T * 0.86
  const rule2 = tenBase + T * 0.25
  const hourTop = rule2 + D * 0.05
  const hourBase = hourTop + D * 0.86
  const rule3 = hourBase + D * 0.25
  const dateA = { left: blockLeft, top: dTop, width: blockWidth, height: rule1 - dTop }
  const dateB = { ...dateA, height: rule2 - dTop }
  const dateC = { ...dateA, height: rule3 + S.pad * 0.4 - dTop }
  const end = { left: blockLeft, top: dTop, width: tall ? 420 : 520, height: S.entry }

  const start = { ...s01End, top: s01End.top - S.drop }
  type Rect = typeof ul
  const mix = (a: Rect, b: Rect, p: number): Rect => ({ left: a.left + (b.left - a.left) * p, top: a.top + (b.top - a.top) * p, width: a.width + (b.width - a.width) * p, height: a.height + (b.height - a.height) * p })
  const block = mix(mix(mix(mix(mix(mix(start, ul, p1), band, p2), dateA, p3), dateB, pB), dateC, pC), end, p4)
  const onBand = p2 > 0.5 && p3 < 0.35

  /* the ruled page */
  const ruleP = (n: number) => tween(t, [0.05 + n * 0.15, 0.8 + n * 0.15], [0, 1], "out")
  const subBase = band.top + band.height / 2 + S.sub * 0.36
  const rows = [...names.map(base), subBase]
  const ledger: number[] = []
  for (let ly = subBase + S.pitch; ly < H + S.drop; ly += S.pitch) ledger.push(ly)
  const ledgerP = tween(t, [0.0, 0.9], [0, 1], "out")

  const out = between(t, -1, leave + 0.3, 0.6, 0.32)
  const hero: React.CSSProperties = { position: "absolute", left: margin, fontFamily: face, fontWeight: weight, letterSpacing: `${track}em`, lineHeight: 1, whiteSpace: "nowrap", color: c.text }
  const sink = (p: number) => ({ transform: `translate3d(0, ${((1 - p) * 118).toFixed(2)}%, 0)` })
  const cream = c.bg
  const gone = 1 - tween(t, [leave, leave + 0.3], [0, 1], "in")
  const innerRule = (top: number, at: number) => (
    <div style={{ position: "absolute", left: textLeft, top, width: inner, height: 3, background: alpha(cream, 0.5), transform: `scaleX(${Math.min(tween(t, [at, at + 0.7], [0, 1], "out"), gone)})`, transformOrigin: "0 0" }} />
  )

  return (
    <>
      <Camera t={t} seconds={seconds} W={W} H={H} from={0} to={seconds} amount={0.03} origin={S.origin}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: `translate3d(0, ${drop.toFixed(2)}px, 0)` }}>
          {ledger.map((ly, n) => (
            <div key={n} style={{ position: "absolute", left: 0, top: ly, width: W, height: 2, background: alpha(c.text, 0.12), transform: `scaleX(${tween(ledgerP, [n * 0.05, n * 0.05 + 0.6], [0, 1], "out")})`, transformOrigin: "0 0" }} />
          ))}
          {rows.map((ry, n) => (
            <div key={`r${n}`} style={{ position: "absolute", left: 0, top: ry, width: W, height: 3, background: alpha(c.text, 0.28), transform: `scaleX(${ruleP(n)})`, transformOrigin: "0 0" }} />
          ))}
          <div style={{ position: "absolute", left: margin - 34, top: -S.drop, width: 3, height: H + S.drop * 2, background: alpha(c.accent, 0.35) }} />

          {/* the name: letter by letter through its rule */}
          {names.map((line, n) => (
            <div key={line.text} style={{ ...hero, top: line.top, fontSize: line.size, clipPath: `inset(-40% -5% ${-(0.12 * line.size).toFixed(1)}px -5%)` }}>
              <div style={sink(out)}>
                <Letters t={t} at={0.15 + n * 0.25} gap={0.035}>{line.text}</Letters>
              </div>
            </div>
          ))}

          {/* the motif */}
          <div style={{ position: "absolute", left: block.left, top: block.top, width: block.width, height: block.height, background: c.accent }} />

          {/* the sub-line: cream on the band, then slate on its rule with "Free" in blue */}
          <div style={{ ...hero, top: band.top + (band.height - S.sub) / 2 - S.sub * 0.06, fontSize: S.sub, fontFamily: look.text, fontWeight: 500, letterSpacing: "-0.02em", color: onBand ? cream : c.text }}>
            <Rise p={between(t, free + 0.2, leave + 0.3, 0.6, 0.32)}>
              <span style={{ color: onBand ? cream : c.accent }}>Free</span> online workshop
            </Rise>
          </div>

          {/* inside the date block, cream: the date fitted to the measure, then a row for the time, then the length */}
          {dateLines.map((line, i) => (
            <div key={line} style={{ ...hero, left: textLeft, top: dateTops[i], fontSize: D, color: cream, fontVariantNumeric: "tabular-nums" }}>
              <Rise p={between(t, date + 0.3 + i * 0.12, leave + 0.25, 0.6, 0.3)}>{line}</Rise>
            </div>
          ))}
          {innerRule(rule1 - 1, ten - 0.2)}
          <div style={{ ...hero, left: textLeft, top: tenTop, fontSize: T, color: cream, fontVariantNumeric: "tabular-nums" }}>
            <Rise p={between(t, ten + 0.05, leave + 0.25, 0.6, 0.3)}>10 am</Rise>
          </div>
          {innerRule(rule2 - 1, hour - 0.2)}
          <div style={{ ...hero, left: textLeft, top: hourTop, fontSize: D, color: cream }}>
            <Rise p={between(t, hour + 0.05, leave + 0.25, 0.6, 0.3)}>Just one hour</Rise>
          </div>
        </div>
      </Camera>

      <div style={{ position: "absolute", left: S.label.left, top: S.label.top, opacity: Math.min(tween(t, [0.2, 0.8], [0, 1]), gone) }}>
        <div style={{ fontFamily: look.text, fontSize: S.label.size, fontWeight: 500, color: c.muted, whiteSpace: "nowrap" }}>Sample event</div>
      </div>
    </>
  )
}
