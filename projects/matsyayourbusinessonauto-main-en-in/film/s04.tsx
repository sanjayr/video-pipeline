import React from "react"

import { between, Camera, countTo, Label, mix, onBeat, Rise, settle, tween, when, type SceneProps } from "../../src/kit"

/* sample data for the four product screens */
const MAP = [
  ["Sundry debtors", "Trade receivables"],
  ["Cash-in-hand", "Cash and cash equivalents"],
  ["Duties & taxes", "Other current liabilities"],
]
const PAY = [
  { name: "Gross pay", lakh: 18.4 },
  { name: "PF", lakh: 1.3 },
  { name: "ESI", lakh: 0.2 },
]
const PEOPLE = 42
const RETURNS = ["GSTR-1", "GSTR-3B"]
const STEPS = ["Prepared", "Validated", "Filed"]
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const POSTS = [
  { day: 1, name: "Reel" },
  { day: 3, name: "Post" },
  { day: 5, name: "Video" },
]
const PRODUCTS = [
  { name: "Audit", line: "Tally to Schedule III", word: "Audit maps", at: 0.3 },
  { name: "HRMS", line: "payroll, PF, ESI", word: "HRMS", at: 3.1 },
  { name: "GST filing", line: "GSTR-1 and 3B", word: "GST filing", at: 5.5 },
  { name: "Cream", line: "marketing studio", word: "Cream", at: 7.9 },
]

type Sh = { x: number; y: number; w: number; h: number; r: number }
type Rect = { x: number; y: number; w: number; h: number }

/**
 * s04, "Four more products" (minimal look, 10.9 seconds).
 *
 * The motif is the saffron block s03 left in the middle. It splits into four, the platform's tray opens around them
 * and a product screen grows out of each block. Each block is its screen's working part, set to work as the product
 * is named: in Audit it slides along three ledgers, drawing each Tally line into its Schedule III line; in HRMS it
 * stretches into the payroll run's bar while gross pay, PF and ESI count; in GST filing it hops Prepared, Validated,
 * Filed for GSTR-1 and 3B; in Cream it drops three posts into the week. The camera leans to each screen in turn (on
 * the tall stage three blocks wait beside the headline and the screens open one at a time down to the bottom edge, each
 * folding to its header as the next is named), then pulls back to all four lit: one platform. The screens fold,
 * the tray closes, and the four blocks gather in the middle, alone, for s05 to merge into one.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look
  const lerp = (a: number, b: number, p: number) => a + (b - a) * p
  const toward = (a: Sh, b: Sh, p: number): Sh => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), w: lerp(a.w, b.w, p), h: lerp(a.h, b.h, p), r: lerp(a.r, b.r, p) })
  const teal = c.text
  const pale = mix(c.bg, c.text, 0.07)
  const track = mix(c.card, c.text, 0.12)

  /* the moments of the scene: each product as it is named, its work just after */
  const a: number[] = []
  PRODUCTS.forEach((p, k) => a.push(Math.max(k ? a[k - 1] + 2.0 : 0, when(voice, p.word, k ? p.at : on(p.at)))))
  const go = [Math.max(a[0] + 0.45, 1.2), a[1] + 0.35, a[2] + 0.4, a[3] + 0.3]
  const rowAt = MAP.map((_, i) => go[0] + i * 0.62)
  const payEnd = go[1] + 1.4
  const stopAt = [0, 1, 2, 3, 4, 5].map((j) => go[2] + j * 0.32)
  const dropAt = POSTS.map((_, i) => go[3] + i * 0.38)
  const fin = Math.min(Math.max(dropAt[2] + 0.4, on(9.2)), seconds - 1.3)
  const leave = seconds - 0.8

  /* three sizes: M headline, F figures, S everything small */
  const M = 72
  const S = tall ? 28 : 24
  const F = tall ? 60 : 52
  const bs = tall ? 32 : 28

  /* one layout for each stage: a 2 x 2 grid on a tray (wide); four screens stacked, one open at a time (tall) */
  const L = tall
    ? {
        eyebrow: { left: 70, top: 250 },
        sample: { right: 70, top: 250 },
        head: { left: 70, top: 292 },
        lines: PRODUCTS.map((p) => [p.name, p.line]).concat([["One platform"]]),
        tray: { x: 46, y: 476, w: 988, h: H - 476 + 40 },
        grid: { x: 70, y: 500, w: 940, bottom: 1262, gap: 14, closed: 104 },
      }
    : {
        eyebrow: { left: 110, top: 96 },
        sample: { right: 310, top: 96 },
        head: { left: 110, top: 134 },
        lines: PRODUCTS.map((p) => [`${p.name}: ${p.line}`]).concat([["One platform"]]),
        tray: { x: 86, y: 236, w: 1748, h: H - 236 + 40 },
        grid: { x: 110, y: 260, w: 1700, bottom: 916, gap: 24, closed: 0 },
      }
  const G = L.grid

  /* tall: one screen open at a time, running to the bottom edge; when the next is named it folds to its header */
  const openAt = [0.5, a[1] - 0.15, a[2] - 0.15, a[3] - 0.15]
  const folded = [0, 1, 2, 3].map((k) => (tall && k < 3 ? settle(t, openAt[k + 1], 14) : 0))
  const topOf = (k: number) => G.y + k * (G.closed + G.gap)

  const panel = (k: number): Rect => {
    if (!tall) {
      const w = (G.w - G.gap) / 2
      const h = (G.bottom - G.y - G.gap) / 2
      return { x: G.x + (k % 2) * (w + G.gap), y: G.y + Math.floor(k / 2) * (h + G.gap), w, h }
    }
    const y = topOf(k)
    return { x: G.x, y, w: G.w, h: lerp(H + 40 - y, G.closed, folded[k]) }
  }
  const P = [0, 1, 2, 3].map(panel)
  const headMid = tall ? 52 : 41
  const contentOf = (k: number): Rect => (tall ? { x: P[k].x + 40, y: topOf(k) + G.closed + 16, w: P[k].w - 80, h: G.bottom - (topOf(k) + G.closed + 16) } : { x: P[k].x + 40, y: P[k].y + 96, w: P[k].w - 80, h: P[k].h - 96 - 28 })
  /* tall: the blocks not yet at work wait in a column beside the headline */
  const park = (k: number): Sh => ({ x: G.x + G.w - bs, y: 306 + (k - 1) * (bs + 22), w: bs, h: bs, r: bs * 0.26 })
  const C = [0, 1, 2, 3].map(contentOf)
  const marker = (k: number): Sh => ({ x: P[k].x + 40, y: P[k].y + headMid - bs / 2, w: bs, h: bs, r: bs * 0.26 })

  /* Audit: three ledger lines mapped across */
  /* wide: ledger, link, line on one row; tall: ledger above a full-width link, the Schedule III line below it, right */
  const rowMid = (i: number) => (tall ? C[0].y + i * (C[0].h / 3) + 76 : C[0].y + (i + 0.5) * (C[0].h / 3))
  const conn = tall ? [C[0].x, C[0].x + C[0].w] : [C[0].x + C[0].w * 0.29, C[0].x + C[0].w * 0.465]
  const rowQ = rowAt.map((s) => tween(t, [s, s + 0.48], [0, 1], "inOut"))
  const mapped = rowQ.filter((q) => q > 0.97).length

  /* HRMS: the payroll run */
  const fill = tween(t, [go[1] + 0.1, payEnd], [0, 1], "inOut")
  const barH = tall ? 48 : 28
  const barY = tall ? C[1].y + 250 : C[1].y + C[1].h - barH
  const paid = Math.round(PEOPLE * fill)

  /* GST filing: two returns, three steps each */
  const stepX = (s: number) => C[2].x + C[2].w * [0.36, 0.62, 0.88][s]
  const retMid = (r: number) => C[2].y + C[2].h * (r ? 0.8 : 0.44)
  const ss = bs + 8
  const visited = stopAt.map((s) => tween(t, [s + 0.12, s + 0.3], [0, 1], "out"))
  const filed = [visited[2], visited[5]].filter((v) => v > 0.5).length

  /* Cream: the week, and three posts dropped into it */
  const dayGap = 12
  const cellW = (C[3].w - 6 * dayGap) / 7
  const cellTop = C[3].y + S * 1.6
  const cell = (d: number): Sh => ({ x: C[3].x + d * (cellW + dayGap), y: cellTop, w: cellW, h: C[3].y + C[3].h - cellTop, r: 12 })
  const landed = dropAt.map((s) => tween(t, [s + 0.18, s + 0.42], [0, 1], "out"))
  const queued = landed.filter((v) => v > 0.5).length

  /* the four blocks: one, split, flown to the screens, set to work, gathered again */
  const whole: Sh = { x: W / 2 - 70, y: H / 2 - 70, w: 140, h: 140, r: 32 }
  const quarter = (k: number): Sh => ({ x: W / 2 - 70 + (k % 2) * 76, y: H / 2 - 70 + Math.floor(k / 2) * 76, w: 64, h: 64, r: 16 })
  const cluster = (k: number): Sh => ({ x: W / 2 - 63 + (k % 2) * 70, y: H / 2 - 63 + Math.floor(k / 2) * 70, w: 56, h: 56, r: 14 })
  const work = (k: number): [Sh, number][] => {
    if (k === 0)
      return rowQ.map((q, i) => [{ x: lerp(conn[0], conn[1] - bs, q), y: rowMid(i) - bs / 2, w: bs, h: bs, r: bs * 0.26 }, settle(t, rowAt[i] - 0.22, 16)])
    if (k === 1) return [[{ x: C[1].x, y: barY, w: Math.max(bs, C[1].w * fill), h: barH, r: barH * 0.3 }, settle(t, go[1] - 0.25, 15)]]
    if (k === 2) return stopAt.map((s, j) => [{ x: stepX(j % 3) - ss / 2, y: retMid(Math.floor(j / 3)) - ss / 2, w: ss, h: ss, r: ss * 0.26 }, settle(t, s - 0.16, 16)])
    return dropAt.map((s, i) => [cell(POSTS[i].day), settle(t, s - 0.1, 14)])
  }
  const block = (k: number): Sh => {
    let m = whole
    m = toward(m, quarter(k), settle(t, 0.04, 16))
    if (tall && k > 0) {
      m = toward(m, park(k), settle(t, 0.38 + k * 0.06, 13))
      m = toward(m, marker(k), settle(t, openAt[k] - 0.05, 14))
    } else m = toward(m, marker(k), settle(t, 0.38 + k * 0.06, 13))
    work(k).forEach(([to, p]) => (m = toward(m, to, p)))
    if (tall && k < 3) m = toward(m, marker(k), settle(t, openAt[k + 1] - 0.1, 14))
    return toward(m, cluster(k), settle(t, leave + 0.12, 14))
  }
  const B = [0, 1, 2, 3].map(block)

  /* the screens grow out of their blocks, and fold back at the end */
  const grow = [0, 1, 2, 3].map((k) => settle(t, tall ? openAt[k] + 0.05 : 0.5 + k * 0.07, 14))
  const fold = tween(t, [leave, leave + 0.35], [0, 1], "in")
  const trayP = Math.min(tween(t, [0.12, 0.7], [0, 1], "out"), 1 - tween(t, [leave + 0.2, leave + 0.55], [0, 1], "in"))
  const T = L.tray
  const cx = W / 2
  const cy = H / 2
  const lit = (k: number) => (tall ? 1 : 0.34 + 0.66 * tween(t, [a[k] - 0.1, a[k] + 0.35], [0, 1], "out"))
  const active = (k: number) => (k === 3 ? between(t, a[3] - 0.1, fin, 0.35, 0.3) : between(t, a[k] - 0.1, a[k + 1] - 0.1, 0.35, 0.3))

  /* wide: the camera leans to the screen being named, then pulls back to all four */
  const gridMid = { x: G.x + G.w / 2, y: (G.y + G.bottom) / 2 }
  let fx = gridMid.x
  let fy = gridMid.y
  let zoom = 0
  a.forEach((s, k) => {
    const p = settle(t, s - 0.1, 10)
    fx = lerp(fx, P[k].x + P[k].w / 2, p)
    fy = lerp(fy, P[k].y + P[k].h / 2, p)
    zoom = lerp(zoom, 1, p)
  })
  const back = settle(t, fin - 0.05, 10)
  fx = lerp(fx, gridMid.x, back)
  fy = lerp(fy, gridMid.y, back)
  zoom = lerp(zoom, 0, back)
  const lean = tall ? 0 : 0.035 * zoom

  const text: React.CSSProperties = { fontFamily: look.text, fontSize: tall ? 32 : S, lineHeight: 1.25, color: teal, whiteSpace: "nowrap" }
  const mono: React.CSSProperties = { fontFamily: look.numeral, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.04em", whiteSpace: "nowrap", lineHeight: 1 }
  const status = [`Mapped ${mapped} of ${MAP.length}`, `${paid} of ${PEOPLE} paid`, `${filed} of ${RETURNS.length} filed`, `${queued} of ${POSTS.length} queued`]
  const doneOf = [mapped === MAP.length, paid === PEOPLE, filed === RETURNS.length, queued === POSTS.length]
  const headIn = between(t, 0.15, leave + 0.05, 0.5, 0.3)

  /* what is drawn inside each screen, in stage pixels */
  const inside = (k: number) => {
    if (k === 0)
      return MAP.map(([from, to], i) => {
        const q = rowQ[i]
        const y = rowMid(i)
        const tip = lerp(conn[0], conn[1] - bs, q) + bs / 2
        return (
          <React.Fragment key={from}>
            <div style={{ position: "absolute", left: C[0].x, top: tall ? y - 70 : y - S * 0.625, ...text }}>{from}</div>
            <div style={{ position: "absolute", left: conn[0], top: y - 3, width: conn[1] - conn[0], height: 6, borderRadius: 3, background: track }} />
            {q > 0 ? <div style={{ position: "absolute", left: conn[0], top: y - 3, width: tip - conn[0], height: 6, borderRadius: 3, background: teal }} /> : null}
            <div style={{ position: "absolute", ...(tall ? { right: W - C[0].x - C[0].w, top: y + 30 } : { left: C[0].x + C[0].w * 0.5, top: y - S * 0.625 }), ...text, color: mix(c.muted, teal, tween(q, [0.85, 1], [0, 1], "out")) }}>{to}</div>
          </React.Fragment>
        )
      })
    if (k === 1)
      return (
        <>
          {PAY.map((p, j) => (
            <React.Fragment key={p.name}>
              <div style={{ position: "absolute", left: C[1].x + (j * C[1].w) / 3, top: C[1].y }}>
                <Label c={c} size={S} colour={c.muted}>{p.name}</Label>
              </div>
              <div style={{ position: "absolute", left: C[1].x + (j * C[1].w) / 3 - 3, top: C[1].y + S * 1.55, ...mono, fontSize: F, fontWeight: look.weight, color: c.accent }}>
                ₹{countTo(p.lakh, tween(t, [go[1] + 0.2 + j * 0.15, payEnd - 0.2 + j * 0.1], [0, 1], "out"), 1)}L
              </div>
            </React.Fragment>
          ))}
          <div style={{ position: "absolute", left: C[1].x, top: barY, width: C[1].w, height: barH, borderRadius: barH * 0.3, background: track }} />
        </>
      )
    if (k === 2)
      return (
        <>
          {STEPS.map((s, i) => (
            <div key={s} style={{ position: "absolute", left: stepX(i) - 100, width: 200, top: C[2].y, textAlign: "center" }}>
              <Label c={c} size={S} colour={c.muted}>{s}</Label>
            </div>
          ))}
          {RETURNS.map((r, n) => {
            const y = retMid(n)
            const reach = n === 0 ? tween(t, [stopAt[0], stopAt[2] + 0.2], [0, 1], "inOut") : tween(t, [stopAt[3], stopAt[5] + 0.2], [0, 1], "inOut")
            return (
              <React.Fragment key={r}>
                <div style={{ position: "absolute", left: C[2].x, top: y - S * 0.7, ...text, fontSize: S * 1.12, fontWeight: 500 }}>{r}</div>
                <div style={{ position: "absolute", left: stepX(0), top: y - 3, width: stepX(2) - stepX(0), height: 6, borderRadius: 3, background: track }} />
                {reach > 0 ? <div style={{ position: "absolute", left: stepX(0), top: y - 3, width: (stepX(2) - stepX(0)) * reach, height: 6, borderRadius: 3, background: teal }} /> : null}
                {STEPS.map((s, i) => {
                  const v = visited[n * 3 + i]
                  return <div key={s} style={{ position: "absolute", left: stepX(i) - ss / 2, top: y - ss / 2, width: ss, height: ss, boxSizing: "border-box", borderRadius: ss * 0.26, background: v > 0 ? mix(c.card, teal, v) : c.card, border: `3px solid ${mix(c.card, teal, 0.4 + 0.6 * v)}` }} />
                })}
              </React.Fragment>
            )
          })}
        </>
      )
    return (
      <>
        {DAYS.map((d, i) => {
          const g = cell(i)
          const n = POSTS.findIndex((p) => p.day === i)
          const left = n >= 0 && n < 2 ? tween(t, [dropAt[n + 1] - 0.1, dropAt[n + 1] + 0.1], [0, 1], "out") : 0
          return (
            <React.Fragment key={d}>
              <div style={{ position: "absolute", left: g.x, width: g.w, top: C[3].y, textAlign: "center" }}>
                <Label c={c} size={S} colour={n >= 0 && landed[n] > 0.5 ? teal : c.muted}>{d}</Label>
              </div>
              <div style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r, background: left > 0 ? mix(track, teal, left) : track }} />
            </React.Fragment>
          )
        })}
      </>
    )
  }

  return (
    <>
      {/* the scene's name, and the product's line replaced in place as each is named */}
      <div style={{ position: "absolute", ...L.eyebrow, opacity: headIn }}>
        <Label c={c} size={S} colour={teal}>Four more products</Label>
      </div>
      <div style={{ position: "absolute", ...L.sample, opacity: headIn * tween(t, [0.6, 1.1], [0, 1], "out") }}>
        <Label c={c} size={S} colour={c.muted}>Sample data</Label>
      </div>
      {L.lines.map((lines, k) =>
        lines.map((line, n) => (
          <div key={`${k}-${n}`} style={{ position: "absolute", left: L.head.left, top: L.head.top + n * M * 1.08, fontFamily: look.display, fontSize: M, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.08, whiteSpace: "nowrap", color: teal }}>
            <Rise p={k < 4 ? between(t, a[k] + 0.05 + n * 0.12, (k < 3 ? a[k + 1] : fin) - 0.1, 0.6, 0.3) : between(t, fin + 0.05, leave + 0.1, 0.6, 0.3)}>{line}</Rise>
          </div>
        )),
      )}

      <Camera t={t} seconds={seconds} W={W} H={H} from={a[0]} to={leave} amount={tall ? 0.02 : 0} origin="50% 55%">
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: `scale(${(1 + lean).toFixed(5)})`, transformOrigin: `${fx.toFixed(1)}px ${fy.toFixed(1)}px` }}>
          {/* the platform: a tray that opens from the middle and closes back into it */}
          {trayP > 0 ? (
            <div style={{ position: "absolute", left: T.x, top: T.y, width: T.w, height: T.h, borderRadius: 34, background: pale, clipPath: `inset(${((cy - T.y) * (1 - trayP)).toFixed(1)}px ${((T.x + T.w - cx) * (1 - trayP)).toFixed(1)}px ${((T.y + T.h - cy) * (1 - trayP)).toFixed(1)}px ${((cx - T.x) * (1 - trayP)).toFixed(1)}px round 34px)` }} />
          ) : null}

          {/* the four screens */}
          {PRODUCTS.map((p, k) => {
            const R = P[k]
            const mk = marker(k)
            const g = 1 - grow[k]
            if (grow[k] <= 0 || fold >= 1) return null
            const clip = `inset(${((mk.y - R.y) * g).toFixed(1)}px ${((R.x + R.w - mk.x - mk.w) * g).toFixed(1)}px ${Math.max((R.y + R.h - mk.y - mk.h) * g, R.h * fold).toFixed(1)}px ${((mk.x - R.x) * g).toFixed(1)}px round 22px)`
            const on = active(k)
            const body = 1 - folded[k]
            return (
              <div key={p.name} style={{ position: "absolute", left: 0, top: 0, width: W, height: H, clipPath: clip }}>
                <div style={{ position: "absolute", left: R.x, top: R.y, width: R.w, height: R.h, boxSizing: "border-box", background: c.card, border: `2px solid ${mix(c.line, teal, 0.55 * on)}`, borderRadius: 22 }} />
                <div style={{ position: "absolute", left: R.x, top: R.y, width: R.w, height: R.h, overflow: "hidden" }}>
                  <div style={{ position: "absolute", left: -R.x, top: -R.y, width: W, height: H }}>
                    <div style={{ position: "absolute", left: R.x + 40 + bs + 18, top: R.y + headMid - S * 0.62 }}>
                      <Label c={c} size={S} colour={teal}>{p.name}</Label>
                    </div>
                    <div style={{ position: "absolute", right: W - (R.x + R.w - 40), top: R.y + headMid - S * 0.62, opacity: tween(t, [a[k] - 0.1, a[k] + 0.4], [0.5, 1], "out") }}>
                      <Label c={c} size={S} colour={doneOf[k] ? teal : c.muted}>{status[k]}</Label>
                    </div>
                    {!tall ? <div style={{ position: "absolute", left: R.x + 40, top: R.y + 76, width: R.w - 80, height: 2, background: c.line }} /> : null}
                    {tall ? <div style={{ position: "absolute", left: R.x + 40, top: R.y + G.closed - 2, width: R.w - 80, height: 2, background: c.line, opacity: body }} /> : null}
                    <div style={{ position: "absolute", left: mk.x, top: R.y + headMid - bs / 2, width: bs, height: bs, borderRadius: bs * 0.26, background: track }} />
                    {body > 0.01 ? <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: lit(k) * (tall ? tween(body, [0.35, 1], [0, 1], "linear") : 1) }}>{inside(k)}</div> : null}
                  </div>
                </div>
              </div>
            )
          })}

          {/* the motif: four blocks, each its screen's moving part */}
          {B.map((m, k) => (
            <div key={k} style={{ position: "absolute", left: m.x, top: m.y, width: m.w, height: m.h, borderRadius: m.r, background: c.accent }} />
          ))}

          {/* the posts' names, set on the blocks that dropped them */}
          {fold < 1
            ? POSTS.map((p, i) => {
                const g = cell(p.day)
                const show = landed[i] * (1 - tween(t, [leave - 0.1, leave + 0.1], [0, 1], "in"))
                return show > 0.01 ? (
                  <div key={p.name} style={{ position: "absolute", left: g.x, width: g.w, top: g.y + g.h - S * 1.25 - 16, textAlign: "center", ...text, color: c.bg, opacity: show }}>
                    {p.name}
                  </div>
                ) : null
              })
            : null}
        </div>
      </Camera>
    </>
  )
}
