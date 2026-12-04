import React from "react"

import { alpha, between, Camera, fitType, Letters, morph, Rise, textWidth, tween, when, type SceneProps } from "../../src/kit"

/**
 * s03, "Register Today" (advert, 7.5 seconds).
 *
 * The motif is the blue ledger entry, picked up level on its rule where s02 left it. Shot 1: "Keep your accounts /
 * on a phone" rises huge onto the ruled page and the entry slides under "on a phone". Shot 2: on "free" the lines sink
 * through their rules, "Free." rises enormous in blue and the entry steps up under it; on "limited to 100" it grows
 * into a deep block holding "Only / 100 seats" in cream. Shot 3: that type sinks and the block rounds and settles into
 * the wide "Register today" button, the workshop's name and date above it, "Free · Only 100 seats" below; the camera
 * comes to rest and the call to action holds, still, to the last frame.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const look = c.look
  const face = look.display
  const weight = 700
  const track = -0.045
  const cream = c.bg

  /* the moments of the scene */
  const reg = Math.min(4.9, Math.max(3.9, when(voice, "register today", 5.2)))
  const seats = Math.min(reg - 1.05, Math.max(2.9, when(voice, "limited to 100", 3.6)))
  const free = Math.min(seats - 0.9, Math.max(1.9, when(voice, "it's free", 2.5)))

  const margin = tall ? 70 : 110
  const measure = W - margin * 2
  const wide = (text: string, size: number, w = weight) => textWidth(text, face, size, w) + track * size * text.length
  const fitW = (line: string, width: number, most: number) => {
    const s0 = fitType(line, width, face, weight, 1000)
    return Math.min(most, (s0 * width) / Math.max(1, wide(line, s0)))
  }
  const base = (top: number, size: number) => top + size * 0.86

  /* where s02 left the block (same sums as s02), in stage pixels */
  const s02End = (() => {
    if (tall) {
      const n1 = fitW("Books in", measure, 240) * 0.55
      const n2 = fitW("Order", measure, 340) * 0.55
      const top2 = 250 + n1 * 1.04
      const ulTop = base(top2, n2) + Math.min(n2 * 0.13, 40)
      return { left: margin - 22, top: ulTop + 56 * 1.5 + 28, width: 420, height: 40 }
    }
    const n = fitW("Books in Order", 1620 - margin, 204)
    const ulTop = base(130, n) + Math.min(n * 0.13, 40)
    return { left: margin - 22, top: ulTop + 54 * 1.5 + 24, width: 520, height: 34 }
  })()

  /* one layout for each stage */
  const blockLeft = margin - 22
  const blockWidth = measure + 44
  const inset = tall ? 40 : 44
  const inner = blockWidth - inset * 2
  const textLeft = blockLeft + inset
  const entry = tall ? 40 : 34

  /* the button's arrow, drawn with the letters' stem weight; its gap and width in ems of the label */
  const arrowGap = 0.24
  const arrowW = 0.64
  const arrowSpan = arrowGap + arrowW
  const Arrow = ({ size }: { size: number }) => {
    const w = size * arrowW
    const h = size * 0.6
    const sw = size * 0.12
    const head = h / 2 - sw * 0.5
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: "block", overflow: "visible" }}>
        <path d={`M0 ${h / 2} L${w - sw * 0.75} ${h / 2}`} fill="none" stroke={cream} strokeWidth={sw} />
        <path d={`M${w - sw * 0.5 - head} ${h / 2 - head} L${w - sw * 0.5} ${h / 2} L${w - sw * 0.5 - head} ${h / 2 + head}`} fill="none" stroke={cream} strokeWidth={sw} strokeLinejoin="miter" strokeMiterlimit={4} />
      </svg>
    )
  }

  type Row = { text: string; top: number; size: number }
  const L = (() => {
    if (tall) {
      const a = fitW("Keep your", measure, 230)
      const b = fitW("accounts", measure, 290)
      const p = fitW("on a phone", measure, 230)
      /* spaced so the blue entry under "on a phone" sits at about y 1220 */
      const oneTop = 300
      const entryAt = 1220
      const gap = Math.max(1.04, (entryAt - oneTop - p * 1.06) / (a + b))
      const one: Row[] = [
        { text: "Keep your", top: oneTop, size: a },
        { text: "accounts", top: oneTop + a * gap, size: b },
        { text: "on a phone", top: oneTop + a * gap + b * gap, size: p },
      ]
      const F = fitW("Free.", measure, 330)
      const free: Row = { text: "Free.", top: 260, size: F }
      const bigTop = base(free.top, F) + F * 0.22
      const only: Row = { text: "Only", top: bigTop + 34, size: 72 }
      const N = fitW("100", inner, 380)
      const hundred: Row = { text: "100", top: only.top + 72 * 1.25, size: N }
      const S = fitW("seats", inner * 0.62, 160)
      const seatsRow: Row = { text: "seats", top: base(hundred.top, N) + N * 0.08, size: S }
      const bigBottom = base(seatsRow.top, S) + S * 0.3
      const name: Row = { text: "Books in Order", top: 330, size: 92 }
      const date = fitW("Saturday, 12 December · 10 am", measure, 66)
      const when_: Row = { text: "Saturday, 12 December · 10 am", top: 330 + 92 * 1.18, size: date }
      const R = fitW("Register", inner - 20, 210)
      const btnTop = when_.top + date * 1.0 + 70
      const btnPad = R * 0.36
      const reg1: Row = { text: "Register", top: btnTop + btnPad, size: R }
      const reg2: Row = { text: "today", top: btnTop + btnPad + R * 1.0, size: R }
      const btnBottom = reg2.top + R + btnPad * 0.75
      const below: Row = { text: "", top: btnBottom + 44, size: 54 }
      return { one, free, bigTop, bigBottom, only, hundred, seatsRow, name, when_, regs: [reg1, reg2], btnTop, btnBottom, below, radius: 40, label: { left: margin, top: 180, size: 28 }, pitch: 96, origin: "50% 40%" }
    }
    const a = fitW("Keep your accounts", measure, 200)
    const p = fitW("on a phone", measure, 270)
    const one: Row[] = [
      { text: "Keep your accounts", top: 190, size: a },
      { text: "on a phone", top: 190 + a * 1.04, size: p },
    ]
    const F = fitW("Free.", measure, 270)
    const free: Row = { text: "Free.", top: 150, size: F }
    const bigTop = base(free.top, F) + F * 0.2
    const only: Row = { text: "Only", top: bigTop + 30, size: 62 }
    const N = fitW("100 seats", inner, 300)
    const hundred: Row = { text: "100 seats", top: only.top + 62 * 1.2, size: N }
    const seatsRow: Row = { text: "", top: hundred.top, size: N }
    const bigBottom = Math.min(905, base(hundred.top, N) + N * 0.26)
    const name: Row = { text: "Books in Order", top: 226, size: 64 }
    const when_: Row = { text: "Saturday, 12 December · 10 am", top: 226, size: 64 }
    const btnTop = 350
    const R0 = fitW("Register today", inner, 280)
    const R = R0 * Math.min(1, (blockWidth - 220) / (wide("Register today", R0) + R0 * arrowSpan))
    const btnPad = R * 0.56
    const reg1: Row = { text: "Register today", top: btnTop + btnPad, size: R }
    const btnBottom = reg1.top + R + btnPad * 0.75
    const below: Row = { text: "", top: btnBottom + 30, size: 56 }
    return { one, free, bigTop, bigBottom, only, hundred, seatsRow, name, when_, regs: [reg1], btnTop, btnBottom, below, radius: 44, label: { left: margin, top: 100, size: 24 }, pitch: 84, origin: "50% 45%" }
  })()

  /* the block: s02's entry, under "on a phone", under "Free.", the deep block, the button */
  type Rect = { left: number; top: number; width: number; height: number }
  const lastOne = L.one[L.one.length - 1]
  const u1: Rect = { left: blockLeft, top: base(lastOne.top, lastOne.size) + lastOne.size * 0.2, width: wide(lastOne.text, lastOne.size) + 44, height: entry }
  const u2: Rect = { left: blockLeft, top: L.bigTop - entry * 0.2, width: wide("Free.", L.free.size) + 44, height: entry }
  const big: Rect = { left: blockLeft, top: L.bigTop, width: blockWidth, height: L.bigBottom - L.bigTop }
  const button: Rect = { left: blockLeft, top: L.btnTop, width: blockWidth, height: L.btnBottom - L.btnTop }
  const mixR = (a: Rect, b: Rect, p: number): Rect => ({ left: a.left + (b.left - a.left) * p, top: a.top + (b.top - a.top) * p, width: a.width + (b.width - a.width) * p, height: a.height + (b.height - a.height) * p })
  const p1 = tween(t, [0.15, 0.8], [0, 1], "inOut")
  const pF = tween(t, [free - 0.05, free + 0.5], [0, 1], "inOut")
  const pS = tween(t, [seats - 0.25, seats + 0.45], [0, 1], "inOut")
  const pR = tween(t, [reg - 0.15, reg + 0.65], [0, 1], "inOut")
  const before = mixR(mixR(mixR(s02End, u1, p1), u2, pF), big, pS)
  const block = morph(pR, { ...before, radius: 0, colour: c.accent }, { ...button, radius: L.radius, colour: c.accent })

  /* type: each line rises letter by letter from its rule and later sinks through it */
  const hero: React.CSSProperties = { position: "absolute", fontFamily: face, fontWeight: weight, letterSpacing: `${track}em`, lineHeight: 1, whiteSpace: "nowrap", color: c.text }
  const sink = (p: number) => ({ transform: `translate3d(0, ${((1 - p) * 118).toFixed(2)}%, 0)` })
  const line = (row: Row, at: number, out: number, colour: string, left = margin, key?: string, extra?: React.ReactNode, width?: number) => (
    <div key={key ?? row.text} style={{ ...hero, left, top: row.top, ...(width ? { width, textAlign: "center" as const } : {}), fontSize: row.size, color: colour, fontVariantNumeric: "tabular-nums", clipPath: `inset(-40% -5% ${-(0.12 * row.size).toFixed(1)}px -5%)` }}>
      <div style={sink(between(t, -1, out, 0.6, 0.3))}>
        <Letters t={t} at={at} gap={0.03}>{row.text}</Letters>
        {extra}
      </div>
    </div>
  )

  /* the ruled page: a strong rule under every line while it stands, faint ledger lines to the bottom edge */
  const rule = (y: number, from: number, to: number, key: string, colour = alpha(c.text, 0.28)) => {
    const grow = tween(t, [from, from + 0.7], [0, 1], "out")
    const go = tween(t, [to - 0.3, to], [0, 1], "in")
    return <div key={key} style={{ position: "absolute", left: 0, top: y, width: W, height: 3, background: colour, transform: `scaleX(${grow * (1 - go)})`, transformOrigin: go > 0 ? "100% 0" : "0 0" }} />
  }
  const ledger: number[] = []
  for (let y = base(lastOne.top, lastOne.size) + L.pitch; y < H + 40; y += L.pitch) ledger.push(y)
  const ledgerP = tween(t, [0.0, 1.0], [0, 1], "out")

  const oneOut = free + 0.15
  const freeOut = reg + 0.05
  const end = seconds + 5

  return (
    <>
      <Camera t={t} seconds={seconds} W={W} H={H} from={0} to={reg + 0.5} amount={0.035} origin={L.origin}>
        {ledger.map((y, n) => (
          <div key={y} style={{ position: "absolute", left: 0, top: y, width: W, height: 2, background: alpha(c.text, 0.12), transform: `scaleX(${tween(ledgerP, [n * 0.05, n * 0.05 + 0.6], [0, 1], "out")})`, transformOrigin: "0 0" }} />
        ))}
        <div style={{ position: "absolute", left: margin - 34, top: -60, width: 3, height: H + 120, background: alpha(c.accent, 0.35) }} />

        {/* shot 1: the benefit */}
        {L.one.map((row, n) => rule(base(row.top, row.size), 0.05 + n * 0.15, oneOut + 0.1, `r1${n}`))}
        {t < oneOut + 0.4 ? L.one.map((row, n) => line(row, 0.15 + n * 0.28, oneOut, n === L.one.length - 1 ? c.accent : c.text)) : null}

        {/* shot 2: "Free." and the seats */}
        {rule(base(L.free.top, L.free.size), free, freeOut + 0.1, "rF")}
        {t > free - 0.1 && t < freeOut + 0.4 ? line(L.free, free + 0.08, freeOut, c.accent) : null}

        {/* shot 3: the name and date held above the button */}
        {t > reg - 0.2
          ? tall
            ? [line(L.name, reg + 0.15, end, c.text, margin, "name"), <div key="date" style={{ ...hero, left: margin, top: L.when_.top, fontSize: L.when_.size, fontFamily: look.text, fontWeight: 500, letterSpacing: "-0.02em", color: c.text, fontVariantNumeric: "tabular-nums" }}><Rise p={tween(t, [reg + 0.35, reg + 0.95], [0, 1], "out")}>{L.when_.text}</Rise></div>]
            : <div style={{ ...hero, left: margin, top: L.name.top, fontSize: L.name.size, fontFamily: look.text, fontWeight: 500, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" }}>
                <Rise p={tween(t, [reg + 0.15, reg + 0.75], [0, 1], "out")}>
                  <span style={{ fontWeight: 700 }}>Books in Order</span>
                  <span style={{ color: c.muted }}>{"  ·  "}</span>
                  Saturday, 12 December · 10 am
                </Rise>
              </div>
          : null}
        {t > reg ? rule(L.btnTop - (tall ? 36 : 30), reg + 0.1, end, "rN") : null}

        {/* the motif */}
        <div style={block} />

        {/* inside the deep block, cream */}
        {t > seats - 0.1 && t < reg + 0.4 ? (
          <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, clipPath: `inset(${before.top.toFixed(1)}px ${(W - before.left - before.width).toFixed(1)}px ${(H - before.top - before.height).toFixed(1)}px ${before.left.toFixed(1)}px)` }}>
            <div style={{ ...hero, left: textLeft, top: L.only.top, fontSize: L.only.size, fontFamily: look.text, fontWeight: 500, letterSpacing: "-0.02em", color: cream }}>
              <Rise p={between(t, seats + 0.05, reg - 0.05, 0.6, 0.3)}>Only</Rise>
            </div>
            <div style={{ position: "absolute", left: textLeft, top: base(L.only.top, L.only.size) + L.only.size * 0.3, width: inner, height: 3, background: alpha(cream, 0.5), transform: `scaleX(${Math.min(tween(t, [seats, seats + 0.7], [0, 1], "out"), 1 - tween(t, [reg - 0.3, reg], [0, 1], "in"))})`, transformOrigin: "0 0" }} />
            {line(L.hundred, seats + 0.15, reg - 0.05, cream, textLeft, "hundred")}
            {tall ? line(L.seatsRow, seats + 0.4, reg - 0.05, cream, textLeft, "seatsword") : null}
          </div>
        ) : null}

        {/* the button's label */}
        {t > reg + 0.2
          ? L.regs.map((row, n) =>
              line(row, reg + 0.4 + n * 0.18, end, cream, tall ? textLeft : blockLeft, `reg${n}`, n === L.regs.length - 1 ? (
                <span style={{ display: "inline-block", marginLeft: row.size * arrowGap, verticalAlign: "baseline", transform: `translate3d(${((1 - tween(t, [reg + 0.9, reg + 1.4], [0, 1], "out")) * -30).toFixed(1)}px, ${(row.size * -0.06).toFixed(1)}px, 0)`, opacity: tween(t, [reg + 0.9, reg + 1.3], [0, 1], "out") }}>
                  <Arrow size={row.size} />
                </span>
              ) : undefined, tall ? undefined : blockWidth),
            )
          : null}

        {/* below the button: the offer, small */}
        {t > reg + 0.3 ? (
          <div style={{ ...hero, left: margin, top: L.below.top, fontSize: L.below.size, fontFamily: look.text, fontWeight: 500, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" }}>
            <Rise p={tween(t, [reg + 0.6, reg + 1.2], [0, 1], "out")}>
              <span style={{ color: c.accent }}>Free</span>
              <span style={{ color: c.muted }}>{"  ·  "}</span>
              Only 100 seats
            </Rise>
          </div>
        ) : null}
      </Camera>

      <div style={{ position: "absolute", left: L.label.left, top: L.label.top, opacity: tween(t, [0.2, 0.8], [0, 1]) }}>
        <div style={{ fontFamily: look.text, fontSize: L.label.size, fontWeight: 500, color: c.muted, whiteSpace: "nowrap" }}>Sample event</div>
      </div>
    </>
  )
}
