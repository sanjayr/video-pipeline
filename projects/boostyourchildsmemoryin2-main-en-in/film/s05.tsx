import React from "react"

import { alpha, appear, between, Card, Label, mix, onBeat, settle, slide, tween, when, type SceneProps } from "../../src/kit"
import { Dot, lerp, Lines, R0, SKY, SUN } from "./shared"

/* December 2026 begins on a Tuesday; the week starts on Sunday */
const FIRST = 2
const DAYS = 31
const WEEK = ["S", "M", "T", "W", "T", "F", "S"]

/**
 * s05, "Date and bonus".
 *
 * The motif is the memory dot, at the centre where s04 left it. The December 2026 calendar page opens round it and
 * the dot settles on Sunday 6 as the solid circle that marks the day. Beside it the afternoon is drawn as a bar from
 * 4:00 to 6:30. On "register before midnight" the time slides away and a tablet rises with the Train Your Brain
 * ebook on its screen, marked free; on "recordings" the same screen turns into a recorded session. The page and the
 * tablet leave, and the circle on the 6 lifts off as the dot and returns to the centre alone.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look

  /* the moments of the scene */
  const page = 0.15
  const mark = when(voice, "sunday", 0.9)
  const time = when(voice, "4 to", 2.6)
  const bonus = when(voice, "register before", 4.3)
  const free = when(voice, "ebook free", 7.0)
  const recs = when(voice, "recordings", 8.3)
  const leave = seconds - 0.8
  const gone = seconds - 0.3

  /* one layout for each stage */
  const L = tall
    ? {
        head: { left: 70, top: 250, size: 96 },
        cal: { left: 70, top: 600, width: 940, height: 620 },
        timeText: { left: 70, top: 486, size: 64 },
        track: { left: 70, top: 1290, width: 940 } as null | { left: number; top: number; width: number },
        tab: { left: 170, top: 1280, width: 740, height: 900 },
        side: null as null | { left: number; top: number },
        swap: { left: 70, top: 486 },
        mr: 40,
      }
    : {
        head: { left: 1040, top: 96, size: 104 },
        cal: { left: 110, top: 150, width: 850, height: 750 },
        timeText: { left: 1040, top: 380, size: 72 },
        track: { left: 1040, top: 520, width: 770 },
        tab: { left: 1040, top: 360, width: 380, height: 540 },
        side: { left: 1470, top: 380 },
        swap: { left: 1040, top: 380 },
        mr: 46,
      }
  const C = L.cal
  const cw = (C.width - 60) / 7
  const rh = (C.height - 180) / 5
  const cell = (d: number) => {
    const i = d - 1 + FIRST
    return { x: C.left + 30 + (i % 7) * cw + cw / 2, y: C.top + 170 + Math.floor(i / 7) * rh + rh / 2 }
  }

  /* the page opens, the dot marks the 6 */
  const open = tween(t, [page, page + 0.7], [0, 1], "out")
  const close = tween(t, [leave, gone - 0.05], [0, 1], "in")
  const six = cell(6)
  const settleOn = settle(t, mark, 11)
  const end = tween(t, [leave + 0.1, gone], [0, 1], "inOut")
  const dx = lerp(lerp(W / 2, six.x, settleOn), W / 2, end)
  const dy = lerp(lerp(H / 2, six.y, settleOn), H / 2, end)
  const dr = lerp(lerp(R0, L.mr, settleOn), R0, end)

  /* the afternoon, then the tablet: ebook, then recording */
  const bar = tween(t, [time + 0.3, time + 1.1], [0, 1], "out")
  const timeOut = tween(t, [bonus, bonus + 0.35], [0, 1], "in")
  const tabIn = tween(t, [bonus + 0.25, bonus + 0.95], [0, 1], "out") * (1 - tween(t, [leave, gone - 0.05], [0, 1], "in"))
  const toRec = tween(t, [recs, recs + 0.6], [0, 1], "inOut")
  const T = L.tab

  const heads = tall
    ? [
        { lines: ["Sunday,", "6 Dec 2026"], p: (n: number) => between(t, 0.3 + n * 0.15, bonus) },
        { lines: [<><span key="f" style={{ color: c.accent }}>Free</span> ebook</>, "Train Your Brain"], p: (n: number) => between(t, bonus + 0.2 + n * 0.15, recs) },
        { lines: ["Session recordings", "provided"], p: (n: number) => between(t, recs + 0.2 + n * 0.15, leave + 0.2) },
      ]
    : [{ lines: ["Sunday,", "6 Dec 2026"], p: (n: number) => between(t, 0.3 + n * 0.15, leave + 0.2) }]

  return (
    <>
      {heads.map((h, i) => (
        <Lines key={i} c={c} left={L.head.left} top={L.head.top} size={L.head.size} p={h.p} lines={h.lines} />
      ))}

      <div style={{ position: "absolute", left: L.timeText.left, top: L.timeText.top, ...slide(appear(t, time, 0.5) * (1 - timeOut), "right", 40), fontFamily: look.numeral, fontSize: L.timeText.size, fontWeight: look.weight, letterSpacing: "-0.03em", color: c.text, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
        4:00 – 6:30 PM
      </div>
      {tall ? (
        <div style={{ position: "absolute", left: L.swap.left, top: L.swap.top + 14, display: "flex", gap: 28, alignItems: "baseline", opacity: between(t, free, recs, 0.5), whiteSpace: "nowrap" }}>
          <span style={{ fontFamily: look.text, fontSize: 40, color: c.muted }}>Worth</span>
          <span style={{ fontFamily: look.numeral, fontSize: 56, color: c.text, textDecoration: "line-through", textDecorationColor: c.accent, textDecorationThickness: 5 }}>₹299</span>
        </div>
      ) : null}

      {L.track ? (
        <div style={{ position: "absolute", left: L.track.left, top: L.track.top, width: L.track.width, opacity: 1 - timeOut, transform: `translate3d(${(-60 * timeOut).toFixed(1)}px, 0, 0)` }}>
          <div style={{ position: "absolute", left: 0, top: 0, width: L.track.width * appear(t, page + 0.8, 0.7), height: 96, borderRadius: 20, background: mix(c.bg, c.text, 0.1) }} />
          <div style={{ position: "absolute", left: (L.track.width * 1) / 5, top: 0, width: ((L.track.width * 2.5) / 5) * bar, height: 96, borderRadius: 20, background: SKY }} />
          {["3 PM", "4", "5", "6", "7", "8 PM"].map((h, i) => (
            <div key={h} style={{ position: "absolute", left: (L.track.width * i) / 5 - (i === 5 ? 90 : 0), top: 118, opacity: appear(t, time + 0.2 + i * 0.06, 0.4) }}>
              <Label c={c} size={24}>{h}</Label>
            </div>
          ))}
          <div style={{ position: "absolute", left: (L.track.width * 1) / 5, top: 132 - 16, width: 2, height: 0 }} />
        </div>
      ) : null}

      {/* the calendar page */}
      <div style={{ position: "absolute", left: C.left, top: C.top, width: C.width, height: C.height, clipPath: `inset(${((1 - open + close) * 100).toFixed(1)}% 0 0 0 round 18px)` }}>
        <Card c={c} left={0} top={0} width={C.width} height={C.height} radius={18}>
          <div style={{ position: "absolute", left: 30, right: 30, top: 0, height: 100, display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: `2px solid ${c.line}` }}>
            <div style={{ fontFamily: look.display, fontSize: tall ? 48 : 44, fontWeight: look.weight, color: c.cardText }}>December 2026</div>
            <div style={{ width: 26, height: 26, borderRadius: 13, background: SUN }} />
          </div>
          {WEEK.map((w, i) => (
            <div key={i} style={{ position: "absolute", left: 30 + i * cw, width: cw, top: 118, textAlign: "center", fontFamily: look.mono, fontSize: 24, color: i === 0 ? c.cardText : c.cardMuted }}>
              {w}
            </div>
          ))}
          {Array.from({ length: DAYS }, (_, k) => {
            const d = k + 1
            const p = cell(d)
            const a = appear(t, page + 0.35 + k * 0.02, 0.35)
            const marked = d === 6 && settleOn > 0.6 && end < 0.3
            return (
              <div key={d} style={{ position: "absolute", left: p.x - C.left - cw / 2, top: p.y - C.top - rh / 2, width: cw, height: rh, display: "grid", placeItems: "center", fontFamily: look.numeral, fontSize: tall ? 44 : 42, color: marked ? "transparent" : (d - 1 + FIRST) % 7 === 0 ? c.cardText : alpha(c.cardText, 0.7), opacity: a, fontVariantNumeric: "tabular-nums" }}>
                {d}
              </div>
            )
          })}
        </Card>
      </div>

      {/* the tablet: the ebook, then a recorded session */}
      <div style={{ position: "absolute", left: T.left, top: T.top, width: T.width, height: T.height, transform: `translate3d(0, ${((1 - tabIn) * (tall ? 640 : 120)).toFixed(1)}px, 0)`, opacity: tall ? 1 : Math.min(1, tabIn * 1.5), borderRadius: 40, background: c.text, display: tabIn > 0 ? "block" : "none" }}>
        <div style={{ position: "absolute", left: 22, top: 22, right: 22, bottom: 22, borderRadius: 22, overflow: "hidden", background: SUN }}>
          <div style={{ position: "absolute", inset: 0, opacity: 1 - toRec }}>
            <div style={{ position: "absolute", left: "12%", top: "9%", width: "76%" }}>
              <Label c={c} size={tall ? 26 : 20} colour={c.text}>Ebook</Label>
              <div style={{ marginTop: 18, fontFamily: look.display, fontSize: tall ? 92 : 50, fontWeight: look.weight, lineHeight: 1.02, letterSpacing: look.tracking, color: c.text }}>Train Your Brain</div>
            </div>
            <svg viewBox="0 0 200 200" style={{ position: "absolute", left: "22%", top: tall ? "44%" : "52%", width: "56%" }}>
              <circle cx={100} cy={100} r={92} fill={SKY} />
              <circle cx={100} cy={100} r={58} fill={c.bg} />
              <circle cx={100} cy={100} r={26} fill={c.text} />
            </svg>
          </div>
          <div style={{ position: "absolute", inset: 0, background: mix(c.text, c.bg, 0.12), clipPath: `inset(${((1 - toRec) * 100).toFixed(1)}% 0 0 0)` }}>
            <div style={{ position: "absolute", left: "10%", top: "8%" }}>
              <Label c={c} size={tall ? 26 : 20} colour={c.bg}>{tall ? "Recording · Session 1" : "Recording"}</Label>
            </div>
            <div style={{ position: "absolute", left: "10%", right: "10%", top: tall ? "18%" : "22%", height: tall ? "40%" : "38%", borderRadius: 18, background: SKY }} />
            <svg viewBox="0 0 40 40" style={{ position: "absolute", left: "50%", top: tall ? "38%" : "41%", width: tall ? 130 : 90, transform: "translate(-50%, -50%)" }}>
              <circle cx={20} cy={20} r={19} fill={c.text} />
              <path d="M 15 12 L 29 20 L 15 28 Z" fill={c.bg} />
            </svg>
            <div style={{ position: "absolute", left: "10%", right: "10%", top: tall ? "64%" : "68%", height: 12, borderRadius: 6, background: alpha(c.bg, 0.3) }}>
              <div style={{ width: `${(tween(t, [recs + 0.5, leave], [0, 0.6], "linear") * 100).toFixed(1)}%`, height: "100%", borderRadius: 6, background: c.bg }} />
            </div>
            <div style={{ position: "absolute", left: "10%", right: "10%", top: tall ? "70%" : "75%", display: "flex", justifyContent: "space-between" }}>
              <Label c={c} size={tall ? 24 : 20} colour={alpha(c.bg, 0.8)}>4:00 PM</Label>
              <Label c={c} size={tall ? 24 : 20} colour={alpha(c.bg, 0.8)}>6:30 PM</Label>
            </div>
          </div>
        </div>
      </div>

      {L.side ? (
        <>
          <Lines c={c} left={L.side.left} top={L.side.top} size={56} p={(n) => between(t, bonus + 0.5 + n * 0.15, recs)} lines={[<><span key="f" style={{ color: c.accent }}>Free</span> ebook</>]} />
          <div style={{ position: "absolute", left: L.side.left, top: L.side.top + 90, fontFamily: look.text, fontSize: 36, lineHeight: 1.3, color: c.text, ...slide(between(t, bonus + 0.8, recs, 0.5), "up", 20) }}>Train Your Brain</div>
          <div style={{ position: "absolute", left: L.side.left, top: L.side.top + 160, display: "flex", gap: 18, alignItems: "baseline", ...slide(between(t, free, recs, 0.5), "up", 20), whiteSpace: "nowrap" }}>
            <span style={{ fontFamily: look.text, fontSize: 32, color: c.muted }}>Worth</span>
            <span style={{ fontFamily: look.numeral, fontSize: 48, color: c.text, textDecoration: "line-through", textDecorationColor: c.accent, textDecorationThickness: 4 }}>₹299</span>
          </div>
          <Lines c={c} left={L.side.left} top={L.side.top} size={56} p={(n) => between(t, recs + 0.3 + n * 0.15, leave + 0.2)} lines={["Session", "recordings", "provided"]} />
        </>
      ) : null}

      <Dot x={dx} y={dy} r={dr * appear(t, 0, 0.3)} colour={c.accent}>
        <span style={{ fontFamily: look.numeral, fontSize: L.mr * 0.95, color: c.bg, opacity: settleOn * (1 - end), fontVariantNumeric: "tabular-nums" }}>6</span>
      </Dot>
    </>
  )
}
