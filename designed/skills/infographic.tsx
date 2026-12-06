import React from "react"
import { PiChartLineUp, PiClock, PiUsers } from "react-icons/pi"

import { alpha, appear, between, countTo, Figure, Label, Rule, tween, type SceneProps } from "../src/kit"

/** Sample figures, to be replaced from the brief's own numbers. Never invent figures for a real film. */
const FACTS = [
  { icon: PiClock, to: 12, suffix: " min", label: "Saved on every order" },
  { icon: PiUsers, to: 4, suffix: "x", label: "More people reached" },
  { icon: PiChartLineUp, to: 70, suffix: "%", label: "Fewer errors in the first month" },
]

/** When each fact arrives: its icon first, then its figure counts up, then its label, then the rule to the next. */
const ARRIVE = [1.6, 3.8, 6.0]

/**
 * TECHNIQUE SCENE "infographic" (10 seconds): a few key facts, each one a designed unit revealed in order.
 *
 * The motif is the rule that joins the facts. Each fact is an icon, a figure counting up to its real number, and a
 * label. The rule draws from one fact to the next as the next one is about to arrive. The layout is complete before
 * the first fact moves, and the whole page leaves together at the end.
 *
 * What to take from it: the layout is fixed first (one table, `L`, with each fact's place on each stage); reveal
 * order follows importance (icon, number, label, connector); only one figure counts at a time.
 */
export default function Scene({ t, seconds, tall, c }: SceneProps) {
  const L = tall
    ? { head: { left: 80, top: 260 }, title: 84, place: (n: number) => ({ left: 80, top: 560 + n * 420 }), width: 920, figure: 150, label: 34, icon: 88, rule: { vertical: true } }
    : { head: { left: 140, top: 150 }, title: 80, place: (n: number) => ({ left: 140 + n * 590, top: 400 }), width: 500, figure: 170, label: 30, icon: 96, rule: { vertical: false } }
  const leave = tween(t, [seconds - 0.8, seconds - 0.3], [1, 0], "in")

  return (
    <>
      <div style={{ position: "absolute", left: L.head.left, top: L.head.top, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: L.title, lineHeight: 1.1, color: c.text, whiteSpace: "nowrap", opacity: between(t, 0.3, seconds - 0.4) * leave }}>
        Three facts, <span style={{ color: c.accent }}>at a glance</span>
      </div>
      {FACTS.map((fact, n) => {
        const start = ARRIVE[n]
        const at = L.place(n)
        const Icon = fact.icon
        const arrive = appear(t, start, 0.5)
        const count = tween(t, [start + 0.4, start + 1.7], [0, 1], "out")
        const labelIn = appear(t, start + 1.6, 0.5)
        const join = n < FACTS.length - 1 ? tween(t, [start + 2.0, start + 2.5], [0, 1], "inOut") : 0
        return (
          <React.Fragment key={n}>
            <div style={{ position: "absolute", left: at.left, top: at.top, width: L.width, opacity: arrive * leave, transform: `translateY(${(1 - arrive) * 24}px)` }}>
              <Icon size={L.icon} color={c.accent} />
              <div style={{ marginTop: 28 }}>
                <Figure c={c} size={L.figure}>{countTo(fact.to, count) + fact.suffix}</Figure>
              </div>
              <div style={{ marginTop: 22, opacity: labelIn }}>
                <Label c={c} size={L.label} colour={alpha(c.text, 0.8)}>{fact.label}</Label>
              </div>
            </div>
            {n < FACTS.length - 1 ? (
              <div style={{ opacity: leave }}>
                {L.rule.vertical ? (
                  <Rule c={c} left={at.left + 24} top={at.top + 340} height={60} p={join} />
                ) : (
                  <Rule c={c} left={at.left + L.width + 20} top={at.top + L.icon * 0.5} width={50} p={join} />
                )}
              </div>
            ) : null}
          </React.Fragment>
        )
      })}
    </>
  )
}
