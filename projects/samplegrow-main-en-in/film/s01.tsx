import React from "react"

import { alpha, appear, between, blurIn, Camera, countTo, Label, onBeat, Rise, tween, Words, type SceneProps } from "../../src/kit"

/** What ₹10,000 set aside at the start of every month is worth after `years`, growing 1% a month (in lakh). */
const worth = (years: number) => (10000 * ((Math.pow(1.01, 12 * years) - 1) / 0.01) * 1.01) / 100000
const putIn = (years: number) => 1.2 * years

/**
 * REFERENCE SCENE 3, "Time did the rest" (data look, 10 seconds).
 *
 * The motif is a dot on a line. It sits at the end of the rule under the opening figure; the rule drops and becomes
 * the chart's floor; the dot becomes the tip of the curve and draws twenty years; the gap it opens becomes the point
 * of the scene; then the curve runs back and the dot is left on its line.
 *
 * What to take from it: the chart is worked out from the real figures, not sketched; the running figure counts with
 * the curve; the three shots are three framings of one drawing (the figure, the chart being drawn, the gap); the
 * camera moves once, at the end, towards the thing that matters; an assumption is said on screen in small capitals.
 */
export default function Scene({ t, seconds, tall, W, H, c, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look

  /* the moments of the scene */
  const turn = 2.6
  const draw = on(3.2)
  const drawn = 6.9
  const point = on(7.0)
  const leave = 9.25

  /* the chart's frame on each stage, and what 20 years and 100 lakh are in pixels */
  const [X0, X1, Y0, Y1] = tall ? [150, 900, 1700, 760] : [200, 1380, 850, 380]
  const px = (years: number) => X0 + (years / 20) * (X1 - X0)
  const py = (lakh: number) => Y0 - (lakh / 100) * (Y0 - Y1)
  const top = py(worth(20))
  const base = py(putIn(20))

  /* one layout for each stage */
  const L = tall
    ? {
        first: { label: { left: 70, top: 600 }, figure: { left: 60, top: 650, size: 240 }, rule: { left: 70, top: 940, width: 800 }, body: { left: 70, top: 980 } },
        read: { label: { left: 70, top: 250 }, figure: { left: 64, top: 292 }, put: { left: 70, top: 466 } },
        title: { left: 70, top: 264 },
        foot: { left: 70, top: 660 },
        years: -44,
        bracket: 930,
        end: { became: { left: 180, top: Y1 + 40 }, growth: { left: 180, top: Y1 + 172 }, put: { left: 180, top: Y1 + 240 } },
        origin: "70% 60%",
      }
    : {
        first: { label: { left: 110, top: 316 }, figure: { left: 100, top: 366, size: 300 }, rule: { left: 110, top: 720, width: 900 }, body: { left: 110, top: 764 } },
        read: { label: { left: 110, top: 96 }, figure: { left: 104, top: 138 }, put: { left: 110, top: 312 } },
        title: { left: 110, top: 110 },
        foot: { left: 110, top: 946 },
        years: 18,
        bracket: 1424,
        end: { became: { left: 1456, top: top - 6 }, growth: { left: 1456, top: (top + base) / 2 - 12 }, put: { left: 1456, top: base - 62 } },
        origin: "72% 60%",
      }

  /* shot 1 to shot 2: the rule under the figure becomes the chart's floor */
  const m = tween(t, [turn, turn + 0.6], [0, 1], "inOut")
  const ruleIn = tween(t, [on(1.07), on(1.07) + 0.8], [0, 1], "out")
  const rule = L.first.rule
  const floor = { left: rule.left + (X0 - rule.left) * m, top: rule.top + (Y0 - rule.top) * m, width: (rule.width + (X1 - X0 - rule.width) * m) * ruleIn }
  const firstOut = tween(t, [turn - 0.35, turn - 0.05], [0, 1], "in")
  const first: React.CSSProperties = { opacity: 1 - firstOut, transform: `translate3d(${(-60 * firstOut).toFixed(2)}px, 0, 0)` }

  /* shot 2: twenty years drawn */
  const d = Math.min(tween(t, [draw, drawn], [0, 1], "inOut"), tween(t, [leave + 0.1, leave + 0.55], [1, 0], "in"))
  const years = 20 * d
  const steps = Math.max(1, Math.ceil(d * 80))
  const moments = Array.from({ length: steps + 1 }, (_, i) => (years * i) / steps)
  const curve = moments.map((yr) => `${px(yr).toFixed(1)},${py(worth(yr)).toFixed(1)}`)
  const straight = moments.map((yr) => `${px(yr).toFixed(1)},${py(putIn(yr)).toFixed(1)}`)
  const tip = { x: t < draw ? floor.left : px(years), y: t < draw ? floor.top + 1 : py(worth(years)) }
  const frame = Math.min(appear(t, turn + 0.3, 0.5), tween(t, [leave, leave + 0.3], [1, 0], "in"))

  /* shot 3: the gap */
  const gap = Math.min(tween(t, [point, point + 0.5], [0, 1], "out"), tween(t, [leave, leave + 0.25], [1, 0], "in"))
  const note = (at: number) => Math.min(appear(t, at, 0.5), tween(t, [leave, leave + 0.25], [1, 0], "in"))
  const mono: React.CSSProperties = { fontFamily: look.numeral, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.04em", whiteSpace: "nowrap", lineHeight: 1 }

  return (
    <>
      {/* shot 1: the monthly figure */}
      {t < turn ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, ...first }}>
          <div style={{ position: "absolute", ...L.first.label, ...blurIn(appear(t, 0.1, 0.4), 6) }}>
            <Label c={c} size={24} colour={c.accent}>Every month</Label>
          </div>
          <div style={{ position: "absolute", left: L.first.figure.left, top: L.first.figure.top, ...mono, fontSize: L.first.figure.size, fontWeight: look.weight, color: c.text }}>
            <Rise p={tween(t, [on(0.54), on(0.54) + 0.6], [0, 1], "out")}>₹{countTo(10000, tween(t, [on(0.54), on(0.54) + 0.9], [0, 1], "out"))}</Rise>
          </div>
          <div style={{ position: "absolute", ...L.first.body, fontSize: 40, fontWeight: 400, color: c.muted }}>
            <Words t={t} at={on(1.6)}>set aside, for twenty years.</Words>
          </div>
        </div>
      ) : null}

      <Camera t={t} seconds={seconds} W={W} H={H} from={point} to={leave} amount={0.04} origin={L.origin}>
        {/* the chart's levels and years */}
        {[25, 50, 75, 100].map((lakh, n) => (
          <React.Fragment key={lakh}>
            <div style={{ position: "absolute", left: X0, top: py(lakh), width: X1 - X0, height: 1.5, background: c.hair, opacity: frame, transform: `scaleX(${appear(t, turn + 0.3 + n * 0.08, 0.6)})`, transformOrigin: "0 0" }} />
            <div style={{ position: "absolute", left: X0 - 140, width: 122, top: py(lakh) - 12, textAlign: "right", fontFamily: look.mono, fontSize: 20, letterSpacing: "0.08em", color: c.muted, opacity: frame }}>₹{lakh}L</div>
          </React.Fragment>
        ))}
        {[5, 10, 15, 20].map((yr) => (
          <div key={yr} style={{ position: "absolute", left: px(yr) - 80, width: 160, top: Y0 + L.years, textAlign: "center", fontFamily: look.mono, fontSize: 20, letterSpacing: "0.14em", color: years >= yr - 0.05 ? c.text : c.muted, opacity: frame * (years >= yr - 0.05 ? 1 : 0.55) }}>
            YEAR {yr}
          </div>
        ))}

        {/* the rule that becomes the floor */}
        <div style={{ position: "absolute", left: floor.left, top: floor.top, width: floor.width, height: 2, background: alpha(c.text, 0.5) }} />

        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {d > 0 ? (
            <>
              <polygon points={[...curve, ...[...straight].reverse()].join(" ")} fill={alpha(c.accent, 0.2)} />
              <polyline points={straight.join(" ")} fill="none" stroke={alpha(c.text, 0.6)} strokeWidth={3} strokeDasharray="2 10" strokeLinecap="round" />
              <polyline points={curve.join(" ")} fill="none" stroke={c.accent} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
              <circle cx={px(years)} cy={py(putIn(years))} r={7} fill={c.text} />
            </>
          ) : null}
          <circle cx={tip.x} cy={tip.y} r={12 * appear(t, 0.9, 0.4)} fill={c.accent} />
        </svg>

        {/* shot 3: what was put in, what it became */}
        <div style={{ position: "absolute", left: L.bracket, top, width: 3, height: base - top, background: c.accent, transform: `scaleY(${gap})`, transformOrigin: "0 100%" }} />
        <div style={{ position: "absolute", ...L.end.became, ...blurIn(note(on(7.5)), 6) }}>
          <div style={{ ...mono, fontSize: 62, fontWeight: look.weight, color: c.accent }}>₹99.9 lakh</div>
          <Label c={c} size={20} style={{ marginTop: 14 }}>After 20 years</Label>
        </div>
        <div style={{ position: "absolute", ...L.end.growth, ...blurIn(note(on(8.57)), 6) }}>
          <Label c={c} size={20} colour={c.accent}>+ ₹75.9 lakh growth</Label>
        </div>
        <div style={{ position: "absolute", ...L.end.put, ...blurIn(note(on(8.04)), 6) }}>
          <div style={{ ...mono, fontSize: 44, fontWeight: look.weight, color: c.text }}>₹24 lakh</div>
          <Label c={c} size={20} style={{ marginTop: 12 }}>You put in</Label>
        </div>
      </Camera>

      {/* shot 2: the running figure */}
      <div style={{ position: "absolute", ...L.read.label, ...blurIn(between(t, turn + 0.3, point + 0.1, 0.4), 6) }}>
        <Label c={c} size={24} colour={c.accent}>Year {Math.floor(years + 0.001)}</Label>
      </div>
      <div style={{ position: "absolute", ...L.read.figure, ...mono, fontSize: 150, fontWeight: look.weight, color: c.text }}>
        <Rise p={between(t, turn + 0.35, point + 0.15)}>
          ₹{worth(years).toFixed(1)}
          <span style={{ fontFamily: look.text, fontSize: 64, letterSpacing: "-0.02em", marginLeft: 20, color: c.muted }}>lakh</span>
        </Rise>
      </div>
      <div style={{ position: "absolute", ...L.read.put, ...blurIn(between(t, turn + 0.6, point + 0.1, 0.4), 6) }}>
        <Label c={c} size={22}>Put in ₹{putIn(years).toFixed(1)} lakh</Label>
      </div>

      {/* shot 3: the line */}
      <div style={{ position: "absolute", ...L.title, fontFamily: look.display, fontSize: 104, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.1, whiteSpace: "nowrap", color: c.text }}>
        <Rise p={between(t, on(7.5), leave + 0.1)}>
          Time did <span style={{ color: c.accent }}>the rest</span>.
        </Rise>
      </div>

      <div style={{ position: "absolute", ...L.foot, opacity: frame }}>
        <Label c={c} size={18}>Illustration only · growth of 12% a year assumed</Label>
      </div>
    </>
  )
}
