import React from "react"

import { between, Camera, Label, mix, onBeat, Rise, settle, tween, when, type SceneProps } from "../../src/kit"

/* the figures from the brief: fifty-plus skills, a five-day check cut to about two hours, 95% of the time saved */
const SKILLS = 50
const DAYS = 5
const SAVED = 95
/* the night the clock sweeps: 11 pm to 7 am, as angles clockwise from twelve on a twelve-hour dial */
const NIGHT = { from: 23, hours: 8 }

type Sh = { x: number; y: number; w: number; h: number; r: number }

/**
 * s05, "Works while you sleep" (minimal look, 11.2 seconds).
 *
 * The motif is the saffron block. The four blocks s04 gathered merge into one, which drops into the first of fifty
 * skill tiles; the tiles light one by one as "50+" counts. It then flies onto a large night clock and rides it from
 * 11 pm to 7 am, drawing the saffron arc of a night's work. The clock and tiles fold away and the block becomes the
 * "With Brew" bar beside a five-day "Before" bar: it stretches to the full five days, then shrinks to about two
 * hours while 95% counts up from the space it gave back. Everything runs back and the bar shrinks into one small
 * block in the middle, alone, for s06 to settle as the dot of the address.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look
  const lerp = (a: number, b: number, p: number) => a + (b - a) * p
  const toward = (a: Sh, b: Sh, p: number): Sh => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), w: lerp(a.w, b.w, p), h: lerp(a.h, b.h, p), r: lerp(a.r, b.r, p) })
  const teal = c.text
  const pale = mix(c.bg, c.text, 0.13)
  const faint = mix(c.bg, c.text, 0.06)

  /* the moments of the scene */
  const skills = when(voice, "fifty plus skills", on(0.8))
  const sleep = Math.max(skills + 1.1, when(voice, "works while you sleep", on(2.0)))
  const pharma = Math.max(sleep + 1.5, when(voice, "A pharma", on(3.8)))
  const out1 = pharma - 0.35
  const five = Math.max(pharma + 1.1, when(voice, "five day", on(5.3)))
  const two = Math.max(five + 1.0, when(voice, "two hours", on(6.7)))
  const pct = Math.max(two + 0.8, when(voice, "ninety five percent", on(7.9)))
  const leave = seconds - 0.8

  /* one layout for each stage */
  const L = tall
    ? {
        fig: { left: 64, top: 236, size: 200 },
        figLabel: { left: 70, top: 470 },
        grid: { left: 70, top: 530, tile: 72, gap: 12 },
        clock: { x: 540, y: 1240, r: 240, thick: 64, label: 1146, time: 1180, timeSize: 92, mark: 58 },
        eyebrow: { left: 70, top: 250, lines: ["Pharma and FMCG company", "500+ employees"] },
        head: { left: 70, top: 336, size: 72 },
        rows: [
          { label: { left: 70, top: 470 }, value: { left: 70, top: 506 }, bar: { x: 70, y: 580, w: 420, h: H - 580 } },
          { label: { left: 590, top: 470 }, value: { left: 590, top: 506 }, bar: { x: 590, y: 580, w: 420, h: H - 580 } },
        ],
        valueSize: 40,
        across: false,
        big: { left: 606, top: 740, size: 160 },
        saved: { left: 612, top: 920, size: 44, lines: ["of the time", "saved"] },
        dayLabels: 3,
        origin: "50% 45%",
      }
    : {
        fig: { left: 100, top: 120, size: 220 },
        figLabel: { left: 110, top: 370 },
        grid: { left: 110, top: 430, tile: 60, gap: 14 },
        clock: { x: 1440, y: 500, r: 296, thick: 76, label: 410, time: 448, timeSize: 104, mark: 70 },
        eyebrow: { left: 110, top: 104, lines: ["Pharma and FMCG company · 500+ employees"] },
        head: { left: 110, top: 140, size: 72 },
        rows: [
          { label: { left: 110, top: 268 }, value: { right: 110, top: 256 }, bar: { x: 110, y: 306, w: 1700, h: 150 } },
          { label: { left: 110, top: 494 }, value: { right: 110, top: 482 }, bar: { x: 110, y: 532, w: 1700, h: 150 } },
        ],
        valueSize: 40,
        across: true,
        big: { left: 98, top: 702, size: 196 },
        saved: { left: 570, top: 790, size: 72, lines: ["of the time saved"] },
        dayLabels: 5,
        origin: "40% 55%",
      }
  const G = L.grid
  const K = L.clock

  /* shot 1: fifty skill tiles */
  const tileAt = (i: number): Sh => ({ x: G.left + (i % 10) * (G.tile + G.gap), y: G.top + Math.floor(i / 10) * (G.tile + G.gap), w: G.tile, h: G.tile, r: G.tile * 0.24 })
  const litAt = (i: number) => skills + 0.15 + i * 0.024
  const count = Math.round(SKILLS * tween(t, [litAt(0), litAt(SKILLS - 1) + 0.15], [0, 1], "linear"))
  const tileOut = (i: number) => tween(t, [out1 + (i % 10) * 0.02, out1 + 0.3 + (i % 10) * 0.02], [1, 0], "in")

  /* shot 1: the night clock, its arc drawn by the block */
  const polar = (deg: number, r = K.r) => ({ x: K.x + r * Math.sin((deg * Math.PI) / 180), y: K.y - r * Math.cos((deg * Math.PI) / 180) })
  const startDeg = (NIGHT.from % 12) * 30
  const sweepDeg = NIGHT.hours * 30
  const ringIn = tween(t, [sleep - 0.6, sleep + 0.1], [0, 1], "out")
  const ringOut = tween(t, [out1, out1 + 0.35], [1, 0], "in")
  const sw = tween(t, [sleep, out1 - 0.05], [0, 1], "inOut")
  const circ = 2 * Math.PI * K.r
  const arcLen = (sweepDeg / 360) * circ * sw * ringOut
  const hour = NIGHT.from + NIGHT.hours * sw
  const hh = Math.floor(hour) % 24
  const mm = Math.floor(((hour % 1) * 60) / 5) * 5
  const clockTime = `${hh % 12 === 0 ? 12 : hh % 12}:${String(mm).padStart(2, "0")} ${hh >= 12 ? "pm" : "am"}`
  const tip = polar(startDeg + sweepDeg * sw)

  /* shot 2: two bars, five days against about two hours */
  const R1 = L.rows[0].bar
  const R2 = L.rows[1].bar
  const segs = (b: { x: number; y: number; w: number; h: number }) =>
    Array.from({ length: DAYS }, (_, d) => {
      const gap = 10
      if (L.across) {
        const w = (b.w - gap * (DAYS - 1)) / DAYS
        return { x: b.x + d * (w + gap), y: b.y, w, h: b.h }
      }
      const h = (b.h - gap * (DAYS - 1)) / DAYS
      return { x: b.x, y: b.y + d * (h + gap), w: b.w, h }
    })
  const grown = (d: number, start: number) => tween(t, [start + d * 0.09, start + 0.5 + d * 0.09], [0, 1], "out")
  const runBack = tween(t, [leave, leave + 0.35], [1, 0], "in")
  const stretch = tween(t, [five - 0.1, five + 0.8], [0, 1], "inOut")
  const shrink = tween(t, [two - 0.05, two + 1.2], [0, 1], "inOut")
  const saved = Math.round(SAVED * shrink)

  /* the motif: four blocks merging into one, then tile, clock hand, bar, and one block again */
  const centre = (s: number): Sh => ({ x: W / 2 - s / 2, y: H / 2 - s / 2, w: s, h: s, r: s * 0.24 })
  const cluster = (k: number): Sh => ({ x: W / 2 - 63 + (k % 2) * 70, y: H / 2 - 63 + Math.floor(k / 2) * 70, w: 56, h: 56, r: 14 })
  const head: Sh = { x: tip.x - K.thick / 2, y: tip.y - K.thick / 2, w: K.thick, h: K.thick, r: K.thick * 0.24 }
  const barStart: Sh = L.across ? { x: R2.x, y: R2.y, w: R2.h, h: R2.h, r: 24 } : { x: R2.x, y: R2.y, w: R2.w, h: 110, r: 24 }
  const barFull: Sh = { x: R2.x, y: R2.y, w: R2.w, h: R2.h, r: 24 }
  const barCut: Sh = L.across ? { ...barFull, w: barFull.w * (1 - SAVED / 100) } : { ...barFull, h: barFull.h * (1 - SAVED / 100) }
  let m = centre(140)
  m = toward(m, tileAt(0), settle(t, skills - 0.2, 13))
  m = toward(m, head, settle(t, sleep - 0.35, 12))
  m = toward(m, barStart, settle(t, out1, 11))
  m = toward(m, barFull, stretch)
  m = toward(m, barCut, shrink)
  m = toward(m, centre(100), settle(t, leave + 0.05, 12))
  const merge = settle(t, 0.05, 13)
  const pieces = [0, 1, 2, 3].map((k) => toward(cluster(k), m, merge))

  const text: React.CSSProperties = { fontFamily: look.display, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.05, whiteSpace: "nowrap", color: teal }
  const numeral: React.CSSProperties = { fontFamily: look.numeral, fontWeight: look.weight, letterSpacing: "-0.05em", lineHeight: 1, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", color: c.accent }
  const shot1 = t < out1 + 0.5
  const shot2 = t >= out1 - 0.1
  const s2 = (at: number) => between(t, at, leave + 0.05, 0.6, 0.3)

  return (
    <>
      {/* shot 1: the figure and its label, sinking away when the clock folds */}
      {shot1 ? (
        <>
          <div style={{ position: "absolute", left: L.fig.left, top: L.fig.top, ...numeral, fontSize: L.fig.size }}>
            <Rise p={between(t, skills, out1 + 0.05, 0.5, 0.3)}>
              {count}
              <span style={{ opacity: tween(t, [litAt(SKILLS - 1), litAt(SKILLS - 1) + 0.3], [0, 1], "out") }}>+</span>
            </Rise>
          </div>
          <div style={{ position: "absolute", ...L.figLabel, opacity: between(t, skills + 0.2, out1 + 0.05, 0.5, 0.3) }}>
            <Label c={c} size={tall ? 28 : 24} colour={teal}>Brew skills</Label>
          </div>
        </>
      ) : null}

      {/* shot 2: the case, named once */}
      {shot2 ? (
        <>
          {L.eyebrow.lines.map((line, n) => (
            <div key={line} style={{ position: "absolute", left: L.eyebrow.left, top: L.eyebrow.top + n * 40, opacity: s2(pharma + n * 0.1) }}>
              <Label c={c} size={tall ? 28 : 24} colour={c.muted}>{line}</Label>
            </div>
          ))}
          <div style={{ position: "absolute", left: L.head.left, top: L.head.top, ...text, fontSize: L.head.size }}>
            <Rise p={s2(pharma + 0.15)}>Monthly expense check</Rise>
          </div>
        </>
      ) : null}

      <Camera t={t} seconds={seconds} W={W} H={H} from={0.4} to={leave} amount={0.03} origin={L.origin}>
        {/* the fifty tiles */}
        {shot1
          ? Array.from({ length: SKILLS }, (_, i) => {
              const g = tileAt(i)
              const born = tween(t, [skills - 0.3 + (i % 10) * 0.02, skills + 0.2 + (i % 10) * 0.02], [0, 1], "out")
              const lit = tween(t, [litAt(i), litAt(i) + 0.2], [0, 1], "out")
              const s = born * tileOut(i)
              return s > 0.01 ? <div key={i} style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: g.r, background: mix(pale, teal, lit), transform: `scale(${s.toFixed(4)})` }} /> : null
            })
          : null}

        {/* the night clock */}
        {shot1 && ringIn * ringOut > 0 ? (
          <>
            <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
              <circle cx={K.x} cy={K.y} r={K.r} fill="none" stroke={pale} strokeWidth={K.thick} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - ringIn * ringOut} transform={`rotate(-90 ${K.x} ${K.y})`} />
              {Array.from({ length: 12 }, (_, h) => {
                if (h === 3 || h === 9) return null
                const a = polar(h * 30, K.r - K.thick / 2 - 26)
                const b = polar(h * 30, K.r - K.thick / 2 - (h % 3 === 0 ? 58 : 42))
                return <line key={h} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={teal} strokeWidth={h % 3 === 0 ? 6 : 3} strokeLinecap="round" opacity={ringIn * ringOut * (h % 3 === 0 ? 0.8 : 0.4)} />
              })}
              {arcLen > 0.5 ? (
                <circle cx={K.x} cy={K.y} r={K.r} fill="none" stroke={c.accent} strokeWidth={K.thick} strokeDasharray={`${arcLen.toFixed(2)} ${circ.toFixed(2)}`} transform={`rotate(${startDeg - 90} ${K.x} ${K.y})`} />
              ) : null}
            </svg>
            {[
              { deg: startDeg, text: "11 pm" },
              { deg: startDeg + sweepDeg, text: "7 am" },
            ].map((m) => {
              const p = polar(m.deg, K.r + K.thick / 2 + K.mark)
              return (
                <div key={m.text} style={{ position: "absolute", left: p.x - 100, top: p.y - 18, width: 200, textAlign: "center", opacity: ringIn * ringOut }}>
                  <Label c={c} size={tall ? 28 : 24} colour={teal}>{m.text}</Label>
                </div>
              )
            })}
            <div style={{ position: "absolute", left: K.x - 300, width: 600, top: K.label, textAlign: "center", opacity: ringIn * ringOut }}>
              <Label c={c} size={tall ? 28 : 24} colour={c.muted}>While you sleep</Label>
            </div>
            <div style={{ position: "absolute", left: K.x - 300, width: 600, top: K.time, textAlign: "center", ...text, fontFamily: look.numeral, fontVariantNumeric: "tabular-nums", fontSize: K.timeSize, opacity: ringIn * ringOut }}>
              {clockTime}
            </div>
          </>
        ) : null}

        {/* the two bars: five days before, and Brew's bar */}
        {shot2
          ? L.rows.map((row, n) => {
              const b = row.bar
              const start = pharma + 0.2 + n * 0.25
              return (
                <React.Fragment key={n}>
                  {segs(b).map((g, d) => {
                    const p = grown(d, start) * runBack
                    return p > 0 ? (
                      <React.Fragment key={d}>
                        <div style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, borderRadius: 18, background: n === 0 ? pale : faint, transform: L.across ? `scaleX(${p.toFixed(4)})` : `scaleY(${p.toFixed(4)})`, transformOrigin: "0 0" }} />
                        {n === 0 && d < L.dayLabels ? (
                          <div style={{ position: "absolute", left: g.x + 22, top: g.y + 18, opacity: p }}>
                            <Label c={c} size={tall ? 28 : 24} colour={teal}>{`Day ${d + 1}`}</Label>
                          </div>
                        ) : null}
                      </React.Fragment>
                    ) : null
                  })}
                  <div style={{ position: "absolute", ...row.label, opacity: s2(start) }}>
                    <Label c={c} size={tall ? 28 : 24} colour={teal}>{n === 0 ? "Before" : "With Brew"}</Label>
                  </div>
                  <div style={{ position: "absolute", ...row.value, ...text, fontFamily: look.text, fontWeight: 500, fontSize: L.valueSize, color: n === 0 ? teal : c.accent }}>
                    {n === 0 ? (
                      <Rise p={s2(start + 0.2)}>5 days</Rise>
                    ) : (
                      <span style={{ display: "inline-grid" }}>
                        <span style={{ gridArea: "1 / 1", justifySelf: L.across ? "end" : "start" }}>
                          <Rise p={between(t, five, two + 0.2, 0.5, 0.25)}>5 days</Rise>
                        </span>
                        <span style={{ gridArea: "1 / 1", justifySelf: L.across ? "end" : "start" }}>
                          <Rise p={s2(two + 0.45)}>about 2 hours</Rise>
                        </span>
                      </span>
                    )}
                  </div>
                </React.Fragment>
              )
            })
          : null}

        {/* the figure, read from the bar's shrink */}
        {shot2 ? (
          <>
            <div style={{ position: "absolute", left: L.big.left, top: L.big.top, ...numeral, fontSize: L.big.size }}>
              <Rise p={s2(two)}>{saved}%</Rise>
            </div>
            {L.saved.lines.map((line, n) => (
              <div key={line} style={{ position: "absolute", left: L.saved.left, top: L.saved.top + n * L.saved.size * 1.1, ...text, fontSize: L.saved.size }}>
                <Rise p={s2(pct + n * 0.12)}>{line}</Rise>
              </div>
            ))}
          </>
        ) : null}

        {/* the motif */}
        {pieces.map((p, k) => (
          <div key={k} style={{ position: "absolute", left: p.x, top: p.y, width: p.w, height: p.h, borderRadius: p.r, background: c.accent }} />
        ))}
      </Camera>
    </>
  )
}
