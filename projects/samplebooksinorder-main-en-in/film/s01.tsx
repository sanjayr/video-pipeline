import React from "react"

import { alpha, between, Camera, fitType, Letters, Rise, textWidth, tween, when, type SceneProps } from "../../src/kit"

/**
 * s01, "The Loose Slips" (advert, 7.4 seconds).
 *
 * The motif is the blue ledger entry: a solid block on the type's baseline. Shot 1: "Accounts on loose slips?" lands
 * huge on a ruled page, every word at its own angle, the block a tilted slip under "slips?". Shot 2: on "Bring them
 * into order" every word drops level onto its rule and the block levels and slides under the whole line. Shot 3:
 * the question sinks through its rules, "Bring order," rises in its place with the block grown behind "order", and
 * "on your phone" lands in blue on the next rule. It ends with the type gone and the block alone, level, on its rule.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const look = c.look
  const face = look.display
  const weight = 700
  const track = -0.045

  /* the moments of the scene */
  const level = Math.max(2.6, when(voice, "bring them into order", 3.3))
  const sink = level + 0.75
  const promise = sink + 0.2
  const phone = Math.max(promise + 0.6, when(voice, "on your phone", 5.2))
  const leave = seconds - 0.7

  /* one layout for each stage: rows of type, each standing on its own rule */
  const margin = tall ? 70 : 110
  const measure = W - margin * 2
  const fit = (line: string, most: number) => Math.min(most, fitType(line, measure, face, weight, most * 2) * 1.06)
  const wide = (text: string, size: number) => textWidth(text, face, size, weight) + track * size * text.length

  type Row = { top: number; size: number }
  const entry = tall ? 40 : 34
  const L = tall
    ? (() => {
        const s1 = 112
        const s2 = fit("loose", 350)
        const s3 = fit("slips?", 350)
        const s4 = fit("on your phone", 170)
        const r3top = 1150 - s3 * 0.86
        const r2: Row = { top: r3top - s2 * 1.04, size: s2 }
        const r1: Row = { top: r2.top - s1 * 1.12, size: s1 }
        const r3: Row = { top: r3top, size: s3 }
        const r4: Row = { top: 1150 + s3 * 0.22 + 64 + 18, size: s4 }
        return { rows: [r1, r2, r3, r4], label: { left: margin, top: Math.min(190, r1.top - 70) }, origin: "30% 40%", pitch: 96 }
      })()
    : (() => {
        const s1 = 150
        const s2 = fit("loose slips?", 420)
        const s4 = s2 * 0.45
        const r1: Row = { top: 250, size: s1 }
        const r2: Row = { top: r1.top + s1 * 1.16, size: s2 }
        const r4: Row = { top: r2.top + s2 * 0.86 + s2 * 0.22 + entry, size: s4 }
        return { rows: [r1, r2, r2, r4], label: { left: margin, top: 150 }, origin: "25% 45%", pitch: 84 }
      })()
  const [r1, r2, r3, r4] = L.rows
  const base = (r: Row) => r.top + r.size * 0.86
  const under = (r: Row) => base(r) + r.size * 0.22
  const uniqueRows = tall ? [r1, r2, r3, r4] : [r1, r2, r4]

  /* the words of the question: each its own angle and offset until the page is put in order */
  const lev = tween(t, [level, level + 0.65], [0, 1], "inOut")
  type Word = { text: string; row: Row; x: number; at: number; tilt: number; dx: number; dy: number }
  const question: Word[] = tall
    ? [
        { text: "Accounts", row: r1, x: 0, at: 0.25, tilt: -3, dx: 10, dy: 8 },
        { text: "on", row: r1, x: wide("Accounts", r1.size) + r1.size * 0.3, at: 0.5, tilt: 5, dx: 40, dy: -14 },
        { text: "loose", row: r2, x: 0, at: 0.75, tilt: -4, dx: 30, dy: 10 },
        { text: "slips?", row: r3, x: 0, at: 1.15, tilt: 3, dx: 14, dy: -12 },
      ]
    : [
        { text: "Accounts", row: r1, x: 0, at: 0.25, tilt: -3, dx: 10, dy: 8 },
        { text: "on", row: r1, x: wide("Accounts", r1.size) + r1.size * 0.3, at: 0.5, tilt: 5, dx: 40, dy: -14 },
        { text: "loose", row: r2, x: 0, at: 0.75, tilt: -4, dx: 0, dy: 14 },
        { text: "slips?", row: r2, x: wide("loose", r2.size) + r2.size * 0.28, at: 1.15, tilt: 4.5, dx: 60, dy: -20 },
      ]
  const gone = tween(t, [sink, sink + 0.3], [0, 1], "in")

  /* the ledger entry: a tilted slip, then level under the line, then behind "order", then alone */
  const slipWord = question[3]
  const slipW = wide("slips?", slipWord.row.size)
  const orderRow = tall ? r3 : r2
  const orderX = tall ? 0 : wide("Bring ", r2.size) + r2.size * 0.04
  const orderW = wide("order,", orderRow.size)
  const deep = tall ? 64 : entry
  const slip = { left: margin + slipWord.x + slipWord.dx + slipW * 0.2, top: under(slipWord.row) + slipWord.dy + slipWord.row.size * 0.04, width: slipW * 0.6, height: entry, tilt: slipWord.tilt * 0.6 }
  const levelled = { left: margin, top: under(slipWord.row), width: tall ? measure : wide("loose slips?", r2.size), height: deep, tilt: 0 }
  const behind = { left: margin + orderX - 22, top: orderRow.top + orderRow.size * 0.12, width: orderW + 44, height: under(orderRow) + deep - (orderRow.top + orderRow.size * 0.12), tilt: 0 }
  const alone = { left: margin + orderX - 22, top: under(orderRow), width: orderW + 44, height: deep, tilt: 0 }
  const mix = (a: typeof slip, b: typeof slip, p: number) => ({ left: a.left + (b.left - a.left) * p, top: a.top + (b.top - a.top) * p, width: a.width + (b.width - a.width) * p, height: a.height + (b.height - a.height) * p, tilt: a.tilt + (b.tilt - a.tilt) * p })
  const born = 1
  const grow = tween(t, [sink + 0.05, sink + 0.7], [0, 1], "inOut")
  const shrink = tween(t, [leave, leave + 0.45], [0, 1], "inOut")
  const block = mix(mix(mix(slip, levelled, lev), behind, grow), alone, shrink)
  const covered = grow > 0.45 && shrink < 0.55

  /* the ruled page: the rules under each row draw themselves, faint ledger lines run to the bottom edge */
  const rule = (n: number) => tween(t, [0.05 + n * 0.18, 0.85 + n * 0.18], [0, 1], "out")
  const ledger: number[] = []
  for (let y = base(uniqueRows[uniqueRows.length - 1]) + L.pitch; y < H; y += L.pitch) ledger.push(y)
  const ledgerP = tween(t, [0.4, 1.6], [0, 1], "out")

  const hero: React.CSSProperties = { position: "absolute", left: margin, fontFamily: face, fontWeight: weight, letterSpacing: `${track}em`, lineHeight: 1, whiteSpace: "nowrap", color: c.text }
  const lineOut = (p: number) => ({ transform: `translate3d(0, ${(p * 115).toFixed(2)}%, 0)` })

  const promiseLines: { text: React.ReactNode; row: Row; at: number; colour: string }[] = tall
    ? [
        { text: "Bring", row: r2, at: promise, colour: c.text },
        { text: <span style={{ color: covered ? c.bg : c.text }}>order,</span>, row: r3, at: promise + 0.14, colour: c.text },
        { text: "on your phone", row: r4, at: phone, colour: c.accent },
      ]
    : [
        { text: <>Bring <span style={{ color: covered ? c.bg : c.text }}>order,</span></>, row: r2, at: promise, colour: c.text },
        { text: "on your phone", row: r4, at: phone, colour: c.accent },
      ]

  return (
    <>
      <div style={{ position: "absolute", ...L.label, opacity: tween(t, [0.2, 0.8], [0, 1]) * (1 - tween(t, [leave, leave + 0.3], [0, 1])) }}>
        <div style={{ fontFamily: look.text, fontSize: tall ? 28 : 24, fontWeight: 500, color: c.muted, whiteSpace: "nowrap" }}>Sample event · Free online workshop</div>
      </div>

      <Camera t={t} seconds={seconds} W={W} H={H} from={0} to={seconds} amount={0.035} origin={L.origin}>
        {ledger.map((y, n) => (
          <div key={y} style={{ position: "absolute", left: 0, top: y, width: W, height: 2, background: alpha(c.text, 0.12), transform: `scaleX(${tween(ledgerP, [n * 0.06, n * 0.06 + 0.6], [0, 1], "out")})`, transformOrigin: "0 0" }} />
        ))}
        {uniqueRows.map((row, n) => (
          <div key={n} style={{ position: "absolute", left: 0, top: base(row), width: W, height: 3, background: alpha(c.text, 0.28), transform: `scaleX(${rule(n)})`, transformOrigin: "0 0" }} />
        ))}
        <div style={{ position: "absolute", left: margin - 34, top: 0, width: 3, height: H, background: alpha(c.accent, 0.35), transform: `scaleY(${tween(t, [0.1, 1.2], [0, 1], "out")})`, transformOrigin: "0 0" }} />

        <div style={{ position: "absolute", left: block.left, top: block.top, width: block.width, height: block.height, background: c.accent, transform: `rotate(${block.tilt}deg) scaleX(${born})`, transformOrigin: "0 50%" }} />

        {t < sink + 0.35
          ? question.map((word) => (
              <div key={word.text} style={{ ...hero, left: margin + word.x, top: word.row.top, fontSize: word.row.size, clipPath: lev > 0.99 ? `inset(-40% -40% ${-(0.12 * word.row.size).toFixed(1)}px -40%)` : undefined }}>
                <div style={{ transform: `translate3d(${(word.dx * (1 - lev)).toFixed(2)}px, ${(word.dy * (1 - lev)).toFixed(2)}px, 0) rotate(${(word.tilt * (1 - lev)).toFixed(3)}deg)`, transformOrigin: "0 90%" }}>
                  <div style={lineOut(gone)}>
                    <Letters t={t} at={word.at} gap={0.035}>{word.text}</Letters>
                  </div>
                </div>
              </div>
            ))
          : null}

        {t >= promise - 0.05
          ? promiseLines.map((line, n) => (
              <div key={n} style={{ ...hero, top: line.row.top, fontSize: line.row.size, color: line.colour }}>
                <Rise p={between(t, line.at, leave + 0.35, 0.6, 0.35)}>{line.text}</Rise>
              </div>
            ))
          : null}
      </Camera>
    </>
  )
}
