import React from "react"

import { appear, between, blurIn, Camera, Label, mix, alpha, onBeat, Rise, tween, type SceneProps } from "../../src/kit"

/** Population in millions at each of YEARS (rounded United Nations estimates). */
const YEARS = [1960, 1980, 2000, 2023]
const NATIONS = [
  { name: "China", people: [667, 981, 1264, 1426] },
  { name: "India", people: [445, 697, 1060, 1429] },
  { name: "United States", people: [181, 227, 282, 340] },
  { name: "Indonesia", people: [88, 148, 214, 278] },
  { name: "Pakistan", people: [45, 80, 154, 240] },
]
function peopleIn(nation: (typeof NATIONS)[number], year: number): number {
  const n = Math.max(0, Math.min(YEARS.length - 2, YEARS.findIndex((y, i) => year <= YEARS[i + 1] || i === YEARS.length - 2)))
  return nation.people[n] + ((nation.people[n + 1] - nation.people[n]) * (year - YEARS[n])) / (YEARS[n + 1] - YEARS[n])
}

/**
 * REFERENCE SCENE 6, "Who has the most people?" (editorial look, 10 seconds): a bar chart that races through time.
 *
 * The motif is one bar in the accent colour (India). Five bars grow to their 1960 lengths, the years run to 2023
 * with every bar and figure following, India's bar climbs past China's into first place, the others fall quiet,
 * and at the end every bar runs back and the accent bar is left as a short mark.
 *
 * What to take from it: one bar carries the accent, the rest are quiet; the year is a huge faint figure behind the
 * free corner of the chart; the bars change places by moving, never by being redrawn; values are in the audience's
 * units (crore); the source is said on screen in small capitals.
 */
export default function Scene({ t, seconds, tall, W, H, c, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look

  /* the moments of the scene */
  const run = on(2.4)
  const ran = 6.6
  const pass = on(6.6) + 0.1
  const quiet = on(7.8)
  const leave = 9.15

  /* one layout for each stage */
  const L = tall
    ? { head: { left: 70, top: 250, size: 88 }, heads: [["Who has the", "most people?"], ["2023: India", "is first."]], rows: { top: 590, pitch: 136, name: 0, bar: 50, height: 46, left: 70, full: 700, nameSize: 34 }, year: { right: 70, top: 1330, size: 250 }, foot: { left: 70, top: 500 }, origin: "20% 50%" }
    : { head: { left: 110, top: 104, size: 88 }, heads: [["Who has the most people?"], ["2023: India is first."]], rows: { top: 320, pitch: 112, name: 6, bar: 0, height: 60, left: 420, full: 1050, nameSize: 40 }, year: { right: 110, top: 650, size: 250 }, foot: { left: 110, top: 866 }, origin: "20% 55%" }
  const R = L.rows

  const year = 1960 + 63 * tween(t, [run, ran], [0, 1], "inOut")
  const swap = tween(t, [pass, pass + 0.7], [0, 1], "inOut")
  const gone = tween(t, [leave, leave + 0.4], [1, 0], "in")
  const rank = [swap, 1 - swap, 2, 3, 4]
  const accentWords = (text: string) => text.split(/(India)/).map((part, n) => (part === "India" ? <span key={n} style={{ color: c.accent }}>{part}</span> : part))

  return (
    <>
      <div style={{ position: "absolute", right: L.year.right, top: L.year.top, fontFamily: look.numeral, fontSize: L.year.size, fontWeight: look.weight, letterSpacing: "-0.04em", lineHeight: 1, fontVariantNumeric: "tabular-nums", color: alpha(c.text, 0.16), whiteSpace: "nowrap" }}>
        <Rise p={between(t, on(0.6), leave + 0.1)}>{Math.round(year)}</Rise>
      </div>

      {L.heads.map((lines, h) =>
        lines.map((text, n) => (
          <div key={`${h}-${n}`} style={{ position: "absolute", left: L.head.left, top: L.head.top + n * L.head.size * 1.12, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.1, whiteSpace: "nowrap", color: c.text }}>
            <Rise p={h === 0 ? between(t, 0.3 + n * 0.12, pass + 0.1) : between(t, pass + 0.3 + n * 0.12, leave + 0.1)}>{h ? accentWords(text) : text}</Rise>
          </div>
        )),
      )}

      <Camera t={t} seconds={seconds} W={W} H={H} from={pass} to={leave} amount={0.03} origin={L.origin}>
        {NATIONS.map((nation, n) => {
          const india = nation.name === "India"
          const grown = appear(t, on(1.2) + n * 0.1, 0.8)
          const length = (peopleIn(nation, year) / 1500) * R.full * grown * (india ? 1 : gone) + (india ? (1 - gone) * 0 : 0)
          const top = R.top + rank[n] * R.pitch
          const dim = india || n === 0 ? 1 : 1 - 0.5 * tween(t, [quiet, quiet + 0.5], [0, 1], "inOut")
          const shown = Math.min(appear(t, on(1.2) + n * 0.1, 0.4), india ? 1 : gone)
          return (
            <React.Fragment key={nation.name}>
              <div style={{ position: "absolute", left: L.head.left, top: top + R.name, fontSize: R.nameSize, fontWeight: india ? 600 : 400, color: c.text, whiteSpace: "nowrap", opacity: dim, ...blurIn(Math.min(shown, gone), 5) }}>{nation.name}</div>
              <div style={{ position: "absolute", left: R.left, top: top + R.bar, width: Math.max(india ? R.height * (1 - gone) + length * gone : 0, india ? length * gone + R.height * (1 - gone) : length), height: R.height, background: india ? c.accent : mix(c.bg, c.text, 0.3), opacity: dim }} />
              <div style={{ position: "absolute", left: R.left + length + 20, top: top + R.bar + (R.height - 40) / 2, fontFamily: look.numeral, fontSize: 34, lineHeight: "40px", fontVariantNumeric: "tabular-nums", color: india ? c.accent : c.text, whiteSpace: "nowrap", opacity: Math.min(shown, gone) * dim }}>
                {(peopleIn(nation, year) / 10).toFixed(1)} <span style={{ fontFamily: look.text, fontSize: 24, color: c.muted }}>crore</span>
              </div>
            </React.Fragment>
          )
        })}
      </Camera>

      <div style={{ position: "absolute", ...L.foot, opacity: Math.min(appear(t, 1.6, 0.5), gone) }}>
        <Label c={c} size={18}>Rounded United Nations estimates · 1 crore is 10 million</Label>
      </div>
    </>
  )
}
