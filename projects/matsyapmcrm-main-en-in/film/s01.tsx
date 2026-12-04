import React from "react"

import { alpha, appear, between, Camera, fitType, Label, Rise, settle, tween, when, type SceneProps } from "../../src/kit"

/**
 * s01, "The Stuck List" (minimal look, 3.2 seconds): the hook.
 *
 * The motif is the task card's checkbox: a large empty box with a thick edge on one huge white card. On the pop the
 * card slides up into place under the headline, already carrying its empty box; blank task rows stack behind it as
 * the list grows. On the impact ("any work") everything stops and the box's edge turns heavy and accent: it is still
 * not done. Then the rows fall away, the headline sinks through its mask, and the one card glides to the centre of
 * the bare ground with its empty box, where s02 picks it up.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const look = c.look

  /* the moments of the scene */
  const pop = 0.1
  const stack = tall ? 0.3 : Math.min(0.75, when(voice, "task list", 0.55))
  const impact = 1.6
  const fall = 2.2
  const sink = 2.45
  const centre = 2.4

  /* one layout for each stage */
  const L = tall
    ? {
        head: [{ text: "Your list", top: 250 }, { text: "isn't working", top: 0 }],
        measure: 940,
        most: 230,
        left: 70,
        card: { left: 70, top: 690, width: 940, height: 760 },
        box: { left: 64, top: 52, size: 360, edge: 30 },
        title: { left: 64, top: 440, size: 92, weight: 600, lines: ["Follow up", "with lead"] },
        status: { left: 66, top: 676 },
        rows: [0, 1, 2].map((n) => ({ left: 70, top: 1476 + n * 156, width: 940, height: 146 })),
        rowFrom: 140,
        endHeight: 830,
        origin: "30% 55%",
      }
    : {
        head: [{ text: "Your list isn't working", top: 96 }],
        measure: 1700,
        most: 172,
        left: 110,
        card: { left: 110, top: 470, width: 1700, height: 460 },
        box: { left: 80, top: 70, size: 320, edge: 28 },
        title: { left: 480, top: 146, size: 84, weight: 500, lines: ["Follow up with lead"] },
        status: { left: 484, top: 272 },
        rows: [0, 1, 2].map((n) => ({ left: 110 + (n + 1) * 46, top: 470 - (n + 1) * 55, width: 1700 - (n + 1) * 92, height: 460 })),
        rowFrom: -60,
        endHeight: 460,
        origin: "22% 62%",
      }

  /* the headline: each line fitted to the measure, set whole through its mask on the pop, then it sinks */
  const sizes = L.head.map((line) => fitType(line.text, L.measure, look.display, look.weight, L.most))
  const tops = L.head.map((line, n) => (n === 0 ? line.top : L.head[0].top + sizes.slice(0, n).reduce((s, v) => s + v * 1.02, 0)))
  const headOut = tween(t, [sink, sink + 0.4], [0, 1], "in")
  const headIn = (n: number) => tween(t, [pop + n * 0.06, pop + n * 0.06 + 0.32], [0, 1], "out")

  /* the card: slides up into place on the pop, then glides to the centre (growing on the tall stage) once the list has gone */
  const arrive = settle(t, pop - 0.05, 14)
  const glide = tween(t, [centre, centre + 0.7], [0, 1], "inOut")
  const cardH = L.card.height + (L.endHeight - L.card.height) * glide
  const k = cardH / L.card.height
  const endTop = (H - L.endHeight) / 2
  const cardTop = L.card.top + (1 - arrive) * 120 + (endTop - L.card.top) * glide
  const cardIn = appear(t, pop - 0.05, 0.25)

  /* the box: quiet ink edge, then on the impact a heavy accent edge with a firm set */
  const hit = tween(t, [impact, impact + 0.18], [0, 1], "out")
  const knock = tween(t, [impact, impact + 0.08], [0, 1], "out") * tween(t, [impact + 0.08, impact + 0.4], [1, 0], "inOut")
  const edge = L.box.edge * (0.55 + 0.45 * hit)
  const boxColour = hit > 0 ? c.accent : alpha(c.text, 0.28)

  /* the rows of the list: they stack in on "task list" and fall away before the end */
  const rowIn = (n: number) => (tall ? settle(t, n === 0 ? pop - 0.05 : stack + (n - 1) * 0.1, 22) : settle(t, stack + n * 0.13, 16))
  const rowOut = (n: number) => tween(t, [fall + (2 - n) * 0.06, fall + 0.3 + (2 - n) * 0.06], [0, 1], "in")

  const ink = c.cardText ?? c.text
  return (
    <>
      {L.head.map((line, n) => (
        <div key={line.text} style={{ position: "absolute", left: L.left - sizes[n] * 0.04, top: tops[n], fontFamily: look.display, fontSize: sizes[n], fontWeight: look.weight, letterSpacing: "-0.045em", lineHeight: 1, color: c.text, whiteSpace: "nowrap" }}>
          <Rise p={Math.min(headIn(n), 1 - headOut)}>{line.text}</Rise>
        </div>
      ))}

      <Camera t={t} seconds={seconds} W={W} H={H} from={0} to={seconds} amount={0.035} origin={L.origin}>
        {L.rows.map((row, n) => {
          const p = rowIn(n)
          const out = rowOut(n)
          if (p <= 0 || out >= 1) return null
          const y = row.top + (1 - p) * L.rowFrom + out * (tall ? 260 : 220)
          return (
            <div key={n} style={{ position: "absolute", left: row.left, top: y, width: row.width, height: row.height, background: c.card, border: `2px solid ${c.line}`, borderRadius: 30, opacity: Math.min(1, p * 2) * (1 - out), zIndex: 3 - n }}>
              {tall ? (
                <>
                  <div style={{ position: "absolute", left: 44, top: 40, width: 72, height: 72, borderRadius: 14, border: `10px solid ${alpha(c.text, 0.14)}`, boxSizing: "border-box" }} />
                  <div style={{ position: "absolute", left: 156, top: 52, width: 420 - n * 70, height: 26, borderRadius: 13, background: alpha(c.text, 0.1) }} />
                  <div style={{ position: "absolute", left: 156, top: 94, width: 220, height: 18, borderRadius: 9, background: alpha(c.text, 0.07) }} />
                </>
              ) : null}
            </div>
          )
        })}

        {cardIn > 0 ? (
          <div style={{ position: "absolute", left: L.card.left, top: cardTop, width: L.card.width, height: cardH, background: c.card, border: `2px solid ${c.line}`, borderRadius: 36, opacity: cardIn, boxShadow: `0 30px 60px ${alpha(c.text, 0.08)}, 0 6px 14px ${alpha(c.text, 0.05)}`, zIndex: 10 }}>
           <div style={{ position: "absolute", left: 0, top: 0, width: L.card.width, height: L.card.height, transform: `scale(${k.toFixed(4)})`, transformOrigin: "0 0" }}>
            <div style={{ position: "absolute", left: L.box.left, top: L.box.top, width: L.box.size, height: L.box.size, borderRadius: L.box.size * 0.17, border: `${edge.toFixed(1)}px solid ${boxColour}`, boxSizing: "border-box", transform: `scale(${(1 + 0.05 * knock).toFixed(4)})` }} />
            {L.title.lines.map((text, n) => (
              <div key={text} style={{ position: "absolute", left: L.title.left, top: L.title.top + n * L.title.size * 1.08, fontFamily: look.display, fontSize: L.title.size, fontWeight: L.title.weight, letterSpacing: "-0.03em", lineHeight: 1.05, color: ink, whiteSpace: "nowrap" }}>
                <Rise p={between(t, pop + 0.25 + n * 0.1, seconds + 1)}>{text}</Rise>
              </div>
            ))}
            <div style={{ position: "absolute", left: L.status.left, top: L.status.top, display: "flex", alignItems: "center", gap: 22 }}>
              <div style={{ width: tall ? 18 : 20, height: tall ? 18 : 20, borderRadius: 4, background: alpha(c.text, 0.35), transform: `scale(${appear(t, 0.5, 0.4).toFixed(3)})` }} />
              <div style={{ opacity: appear(t, 0.55, 0.4) }}>
                <Label c={c} size={tall ? 34 : 34} colour={c.cardMuted}>Not done</Label>
              </div>
            </div>
           </div>
          </div>
        ) : null}
      </Camera>
    </>
  )
}
