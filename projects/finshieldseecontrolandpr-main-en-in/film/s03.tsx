import React from "react"

import { appear, blurIn, Camera, countTo, Figure, Label, Rise, Rule, Shot, tween, type, when, type SceneProps } from "../../src/kit"

type Seg = { x: number; y: number; w: number }
const mixSeg = (a: Seg, b: Seg, p: number): Seg => ({ x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p, w: a.w + (b.w - a.w) * p })

export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const ty = type(tall)
  const m = tall ? 70 : 110
  const right = tall ? W - 70 : 1810

  const fourAt = when(voice, "four steps", 0.7)
  const b = Math.max(1.5, when(voice, "Pro is", 1.8) - 0.1)
  const priceAt = Math.max(b + 0.3, when(voice, "999", 2.4))
  const d = Math.max(priceAt + 1.6, when(voice, "Get Started", 4.8) - 0.05)
  const withAt = Math.max(d + 0.3, when(voice, "with FinShield", 5.4))
  const liveAt = Math.max(d + 1.0, when(voice, "be live", 6.6))
  const fiveAt = Math.max(liveAt + 0.2, when(voice, "5 minutes", 7.1))
  const minutesAt = Math.max(fiveAt + 0.2, when(voice, "minutes", 7.5))
  const noAt = Math.max(liveAt + 0.8, when(voice, "no bank login", 8.3))
  const out = seconds - 0.35

  /* ---------- the motif: four step rules that close into one line ---------- */
  const stepYs = tall ? [800, 1030, 1260, 1490] : [330, 470, 610, 750]
  const stepX = tall ? m : 820
  const stepW = right - stepX
  const stepAt = [0, 1, 2, 3].map((i) => 0.15 + i * Math.max(0.22, (fourAt + 0.5) / 4))

  // shot 2: the line under the price
  const priceTop = tall ? 560 : 250
  const priceSize = tall ? 420 : 330
  const priceLine: Seg = { x: m, y: priceTop + priceSize + 30, w: right - m }
  // shot 3: under "Get Started", then under "No bank login"
  const headSize = tall ? ty.hero : Math.round(ty.hero * 1.3)
  const headTop = tall ? 300 : 110
  const gsLine: Seg = { x: m, y: headTop + headSize * 1.04, w: tall ? 730 : 1065 }
  const subSize = ty.display
  const subTop = headTop + headSize * 1.16
  // the "Live in 5 minutes" hero and "No bank login" under it
  const liveLabelTop = tall ? 660 : 505
  const fiveTop = tall ? 700 : 540
  const fiveSize = tall ? 400 : 262
  const loginSize = tall ? ty.display : ty.title
  const loginTop = fiveTop + fiveSize * 0.95 + (tall ? 24 : 14)
  const loginLine: Seg = { x: m, y: loginTop + loginSize * 1.22, w: tall ? 590 : 375 }
  const heroOrigin = tall ? "20% 47%" : "12% 62%"

  const p12 = tween(t, [b - 0.05, b + 0.4], [0, 1], "inOut")
  const p23 = tween(t, [d, d + 0.65], [0, 1], "inOut")
  const p34 = tween(t, [noAt + 0.05, noAt + 0.65], [0, 1], "inOut")

  const motifLines = stepYs.map((y, i) => {
    const draw = tween(t, [stepAt[i], stepAt[i] + 0.55], [0, 1], "out")
    let s: Seg = { x: stepX, y, w: stepW * draw }
    s = mixSeg(s, priceLine, p12)
    s = mixSeg(s, gsLine, p23)
    s = mixSeg(s, loginLine, p34)
    return <div key={i} style={{ position: "absolute", left: s.x, top: s.y, width: s.w, height: 4, background: c.accent, opacity: i === 0 || p12 < 0.999 ? 1 : 0 }} />
  })
  // the same camera as shot 3, so the line stays under its words while the picture pushes in
  const shot3Camera = (children: React.ReactNode) => (
    <Camera t={t} seconds={seconds} W={W} H={H} from={d} to={noAt + 0.6} move="push" amount={0.03} origin={heroOrigin}>
      {children}
    </Camera>
  )
  const motif = shot3Camera(<>{motifLines}</>)

  /* ---------- shot 1: four steps ---------- */
  const stepsDone = stepAt.filter((s) => t >= s + 0.3).length
  const fig = appear(t, 0.05, 0.6)
  const shot1 = (
    <Shot t={t} from={0} to={b + 0.25} W={W} H={H} enter="cut">
      <Camera t={t} seconds={seconds} W={W} H={H} from={0} to={b + 0.25} move="push" amount={0.03} origin={tall ? "50% 45%" : "30% 50%"}>
        <div style={{ position: "absolute", left: m, top: tall ? 270 : 150, ...blurIn(appear(t, 0.05, 0.5)) }}>
          <Label c={c} size={ty.label}>Setup</Label>
        </div>
        <div style={{ position: "absolute", left: m - 14, top: tall ? 300 : 190, ...blurIn(fig) }}>
          <Figure c={c} size={tall ? 400 : 560} colour={c.text}>
            {Math.max(1, stepsDone)}
          </Figure>
        </div>
        <div style={{ position: "absolute", left: m, top: tall ? 700 : 760, ...blurIn(appear(t, fourAt, 0.5)) }}>
          <div style={{ fontFamily: c.look.text, fontSize: ty.body, color: c.muted, fontWeight: 400 }}>4 steps</div>
        </div>
        {stepYs.map((y, i) => (
          <Rule key={i} c={c} left={stepX} top={y + 1} width={stepW} p={appear(t, 0.05 + i * 0.08, 0.5)} />
        ))}
      </Camera>
    </Shot>
  )

  /* ---------- shot 2: Pro, ₹999 a month ---------- */
  const priceP = tween(t, [b + 0.3, priceAt + 0.6], [0, 1], "out")
  const months = 12
  const shot2 = (
    <Shot t={t} from={b + 0.25} to={d + 0.1} W={W} H={H}>
      <Camera t={t} seconds={seconds} W={W} H={H} from={b} to={d} move="push" amount={0.02} origin={tall ? "0% 40%" : "0% 40%"}>
        <div style={{ position: "absolute", left: m, top: priceTop - 50, ...blurIn(appear(t, b + 0.3, 0.5)) }}>
          <Label c={c} size={ty.label}>Pro</Label>
        </div>
        <div style={{ position: "absolute", left: m - 12, top: priceTop, display: "flex", alignItems: "baseline", gap: 24, ...blurIn(appear(t, b + 0.25, 0.5)) }}>
          <Figure c={c} size={priceSize}>
            <span style={{ color: c.accent }}>₹</span>
            {countTo(999, priceP)}
          </Figure>
        </div>
        <div
          style={{
            position: "absolute",
            ...(tall ? { right: W - right, top: priceTop - 62 } : { left: m + 1000, top: priceTop + priceSize * 0.52 }),
            fontFamily: c.look.text,
            fontSize: ty.body,
            color: c.muted,
            fontWeight: 400,
            whiteSpace: "nowrap",
            ...blurIn(appear(t, priceAt + 0.6, 0.5)),
          }}
        >
          a month
        </div>
        {/* a year of months along the line, ticked off one by one */}
        {Array.from({ length: months }, (_, i) => {
          const x = m + ((right - m) * (i + 0.5)) / months
          const lit = tween(t, [priceAt + 0.9 + i * 0.12, priceAt + 1.2 + i * 0.12], [0, 1], "out")
          return tall ? (
            <Rule key={i} c={c} left={x - 1} top={priceLine.y + 6} height={H - priceLine.y - 6} p={lit} colour={c.muted} />
          ) : (
            <div key={i} style={{ position: "absolute", left: x - 1, top: priceLine.y + 4, width: 2, height: 28 * lit, background: c.muted, opacity: 0.25 + 0.6 * lit }} />
          )
        })}
      </Camera>
    </Shot>
  )

  /* ---------- shot 3: Get Started with FinShield, live in 5 minutes ---------- */
  const leave = tween(t, [out, seconds - 0.05], [0, 1], "in")
  const sink = (p: number) => Math.max(0, p - leave)
  const fiveP = tween(t, [liveAt, fiveAt + 0.35], [0, 1], "out")
  const shot3 = (
    <Shot t={t} from={d + 0.1} to={seconds} W={W} H={H} enter="cut">
      {shot3Camera(
        <>
          <div style={{ position: "absolute", left: m, top: headTop, fontFamily: c.look.display, fontWeight: c.look.weight, fontSize: headSize, lineHeight: 1, letterSpacing: "-0.035em", color: c.text, whiteSpace: "nowrap" }}>
            <Rise p={sink(tween(t, [d + 0.1, d + 0.65], [0, 1], "out"))}>Get Started</Rise>
          </div>
          <div style={{ position: "absolute", left: m, top: subTop, fontFamily: c.look.display, fontWeight: c.look.weight, fontSize: subSize, lineHeight: 1, letterSpacing: "-0.03em", color: c.text, whiteSpace: "nowrap" }}>
            <Rise p={sink(tween(t, [withAt, withAt + 0.55], [0, 1], "out"))}>with FinShield</Rise>
          </div>
          <div style={{ position: "absolute", left: m, top: liveLabelTop, opacity: 1 - leave, ...blurIn(appear(t, liveAt, 0.5)) }}>
            <Label c={c} size={ty.label}>Live in</Label>
          </div>
          <div style={{ position: "absolute", left: m - 10, top: fiveTop, display: "flex", alignItems: "baseline", gap: tall ? 28 : 22, opacity: 1 - leave }}>
            <div style={{ ...blurIn(appear(t, liveAt, 0.5)) }}>
              <Figure c={c} size={fiveSize} colour={c.text}>
                {countTo(5, fiveP)}
              </Figure>
            </div>
            <div style={{ fontFamily: c.look.display, fontWeight: c.look.weight, fontSize: subSize, lineHeight: 1, letterSpacing: "-0.03em", color: c.text, whiteSpace: "nowrap" }}>
              <Rise p={tween(t, [minutesAt, minutesAt + 0.55], [0, 1], "out")}>minutes</Rise>
            </div>
          </div>
          <div style={{ position: "absolute", left: m, top: loginTop, fontFamily: c.look.text, fontSize: loginSize, lineHeight: 1.1, fontWeight: 400, letterSpacing: "-0.01em", color: c.accent, whiteSpace: "nowrap" }}>
            <Rise p={sink(tween(t, [noAt, noAt + 0.55], [0, 1], "out"))}>No bank login</Rise>
          </div>
        </>,
      )}
    </Shot>
  )

  return (
    <>
      {shot1}
      {shot2}
      {shot3}
      {motif}
    </>
  )
}
