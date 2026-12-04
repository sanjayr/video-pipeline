import React from "react"

import { alpha, appear, between, Camera, Cursor, fitType, Label, mix, morph, onBeat, Rise, settle, tween, when, type SceneProps } from "../../src/kit"

/**
 * s02, "Meet PM CRM" (minimal look, 6.7 seconds): the whole product after the close view.
 *
 * The motif is the task card's empty accent box, picked up exactly where s01 left it on the huge centred card.
 * Shot 1 (whoosh): the card shrinks into the first row of a task list and the product screen opens round it as the
 * name "Matsya PM + CRM" rises. Shot 2 ("projects and sales pipeline"): a pointer presses "Pipeline" in the top bar,
 * the task rows narrow to a column and a staged pipeline of leads slides in beside them. Shot 3 (chime, "BRU"): the
 * empty box fills with a centred accent square that slides out to the right and rounds into BRU's marker at the
 * card's right, while the camera leans in and travels along the card and the rest of the screen dims. It ends on
 * the highlighted card with BRU beside it and the pointer at its edge, for s03 to take up.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look
  const ink = c.cardText ?? c.text

  /* the moments of the scene */
  const whoosh = 0.1
  const named = Math.max(0.35, when(voice, "Matsya", 0.45))
  const open = 0.7
  const split = Math.max(1.9, when(voice, "projects and sales", 2.1))
  const bru = 3.4
  const lift = on(4.6)
  const sink = seconds - 0.45

  /* one layout for each stage */
  const L = tall
    ? {
        head: { left: 70, top: 250, measure: 940, most: 150 },
        sub: { left: 72, size: 44, width: 920 },
        screen: { left: 70, top: 510, width: 940, height: 1410 },
        rows: { left: 36, top: 140, pitch: 114, height: 100, n: 3, wide: 868, narrow: 868 },
        tasksHead: { left: 36, top: 92 },
        tabs: 220,
        pipe: { left: 36, top: 590, width: 868, height: 860, from: 700, head: 542, card: 50, pitch: 62, first: 70, counts: [2, 2, 1] },
        groundsEarly: true,
        lean: { scale: 940 / 868, at: 118, left: 70, y: 690 },
        start: { card: { left: 70, top: 545, width: 940, height: 830 }, k: 830 / 760, box: { left: 64, top: 52, size: 360, edge: 30 }, origin: [324, 1056] },
        origin: [400, 900],
      }
    : {
        head: { left: 110, top: 96, measure: 1100, most: 124 },
        sub: { left: 112, size: 40, width: 1500 },
        screen: { left: 110, top: 318, width: 1700, height: 650 },
        rows: { left: 36, top: 150, pitch: 110, height: 96, n: 4, wide: 1628, narrow: 690 },
        tasksHead: { left: 36, top: 104 },
        tabs: 240,
        pipe: { left: 770, top: 150, width: 894, height: 466, from: 1100, head: 104, card: 76, pitch: 90, first: 82, counts: [3, 2, 1] },
        groundsEarly: false,
        lean: { scale: 1.65, at: 330, left: 110, y: 680 },
        start: { card: { left: 110, top: 310, width: 1700, height: 460 }, k: 1, box: { left: 80, top: 70, size: 320, edge: 28 }, origin: [422.4, 669.6] },
        origin: [520, 560],
      }
  const S = L.screen
  const R = L.rows

  /* where s01 left the card: its own layout, under its camera's last scale, then under this scene's first scale */
  const camAmount = 0.05
  const view = (x: number, y: number, size: number) => {
    const s1 = 1.035
    const [ox, oy] = L.start.origin
    const x1 = ox + (x - ox) * s1
    const y1 = oy + (y - oy) * s1
    const s2 = 1 / (1 + camAmount)
    const [cx, cy] = L.origin
    return { x: cx + (x1 - cx) * s2, y: cy + (y1 - cy) * s2, size: size * s1 * s2 }
  }
  const k0 = L.start.k
  const C0 = L.start.card
  const cA = view(C0.left, C0.top, C0.width)
  const cardFrom = { left: cA.x, top: cA.y, width: cA.size, height: C0.height * (cA.size / C0.width), radius: 36 * (cA.size / C0.width) }
  const bA = view(C0.left + L.start.box.left * k0, C0.top + L.start.box.top * k0, L.start.box.size * k0)
  const boxFrom = { left: bA.x, top: bA.y, size: bA.size, edge: L.start.box.edge * k0 * (bA.size / (L.start.box.size * k0)) }

  /* the split, on the pointer's press: rows narrow to a column (wide stage), the pipeline arrives */
  const sp = tween(t, [split, split + 0.8], [0, 1], "inOut")
  const rowW = R.wide + (R.narrow - R.wide) * sp
  const hero = 134
  const row = (n: number) => (n === 0 ? { left: S.left + R.left, top: S.top + R.top, width: rowW, height: hero } : { left: S.left + R.left, top: S.top + R.top + hero + 14 + (n - 1) * R.pitch, width: rowW, height: R.height })

  /* shot 1: the card shrinks into the first row */
  const mp = tween(t, [whoosh, whoosh + 0.85], [0, 1], "inOut")
  const r0 = row(0)
  const cardTo = { left: r0.left, top: r0.top, width: r0.width, height: r0.height, radius: 20 }
  const card = { ...morph(mp, cardFrom, cardTo) }
  const lifted = tween(t, [lift, lift + 0.5], [0, 1], "out")

  const boxTo = { left: r0.left + 30, top: r0.top + (hero - 84) / 2, size: 84, edge: 11 }
  const bx = boxFrom.left + (boxTo.left - boxFrom.left) * mp
  const by = boxFrom.top + (boxTo.top - boxFrom.top) * mp
  const bs = boxFrom.size + (boxTo.size - boxFrom.size) * mp
  const be = boxFrom.edge + (boxTo.edge - boxFrom.edge) * mp

  /* the screen opens round the row */
  const sp1 = tween(t, [open, open + 0.7], [0, 1], "inOut")
  const inset = {
    top: (r0.top - S.top) * (1 - sp1),
    left: (r0.left - S.left) * (1 - sp1),
    right: (S.left + S.width - (r0.left + R.wide)) * (1 - sp1),
    bottom: (S.top + S.height - (r0.top + hero)) * (1 - sp1),
  }
  const inScreen = appear(t, open, 0.2)

  /* the old card's words go before the shrink is a third done; the row's words rise once it has landed */
  const oldWords = 1 - tween(mp, [0, 0.28], [0, 1], "in")
  const rowWords = between(t, whoosh + 0.7, seconds + 1)

  /* shot 3: the box fills from its centre, holds, then the fill slides out to the right and rounds into BRU */
  const fill = tween(t, [bru - 0.35, bru], [0, 1], "out")
  const out = settle(t, bru + 0.15, 11)
  const markerSize = 104
  const marker = { left: r0.left + rowW - 30 - markerSize, top: r0.top + (hero - markerSize) / 2, width: markerSize, height: markerSize, radius: markerSize / 2, colour: c.accent }
  const inner = boxTo.size - 2 * boxTo.edge + 2
  const sq = inner * fill
  const square = { left: boxTo.left + boxTo.size / 2 - sq / 2, top: boxTo.top + boxTo.size / 2 - sq / 2, width: sq, height: sq, radius: 5, colour: c.accent }
  const bruWord = tween(out, [0.75, 1], [0, 1], "out")

  /* the camera leans in on the card's box, then travels left to right along the card to BRU; the rest dims */
  const zoom = tween(t, [bru - 0.15, bru + 0.5], [0, 1], "inOut")
  const travel = tween(t, [bru + 0.25, bru + 1.5], [0, 1], "inOut")
  const lean = 1 + (L.lean.scale - 1) * zoom
  const cy = r0.top + hero / 2
  const leanLeft = r0.left + (L.lean.at - r0.left) * zoom + (L.lean.left - L.lean.at) * travel
  const leanY = cy + (L.lean.y - cy) * zoom
  const leanX = leanLeft - r0.left * lean
  const leanTy = leanY - cy * lean
  const veil = tween(t, [bru, bru + 0.7], [0, 1], "inOut")

  /* the headline and the line under it */
  const headSize = fitType("Matsya PM + CRM", L.head.measure, look.display, look.weight, L.head.most)
  const subTop = L.head.top + headSize * 1.08 + (tall ? 18 : 14)

  const sample = ["Plan sprint", "Log hours", "Set due date"]
  const stages = ["First contact", "Follow-up", "Close"].map((name, n) => ({ name, cards: L.pipe.counts[n] }))
  const P = L.pipe
  const gap = 16
  const stageW = (P.width - gap * (stages.length - 1)) / stages.length
  const press = split
  const pipeIn = L.groundsEarly ? appear(t, open + 0.5, 0.5) : settle(t, press + 0.05, 9)
  const shade = mix(c.bg, c.text, 0.05)

  /* the top bar's tabs, and where the pointer presses */
  const tabs: [string, number][] = [
    ["Tasks", 0],
    ["Pipeline", 118],
    ["Calendar", 270],
  ]
  const pipeTab = { x: S.left + L.tabs + 118, y: S.top + 22 }
  const tabOn = tween(t, [press, press + 0.3], [0, 1], "out")

  return (
    <>
      <div style={{ position: "absolute", left: L.head.left - headSize * 0.04, top: L.head.top, fontFamily: look.display, fontSize: headSize, fontWeight: look.weight, letterSpacing: "-0.045em", lineHeight: 1.04, color: c.text, whiteSpace: "nowrap" }}>
        <Rise p={between(t, named, sink + 0.4)}>Matsya PM + CRM</Rise>
      </div>
      <div style={{ position: "absolute", left: L.sub.left, top: subTop, width: L.sub.width, fontFamily: look.text, fontSize: L.sub.size, fontWeight: 400, lineHeight: 1.2, color: c.muted }}>
        <Rise p={between(t, split + 0.25, sink + 0.4)}>Projects &amp; Pipeline, with an AI teammate</Rise>
      </div>

      <Camera t={t} seconds={seconds} W={W} H={H} move="pull" amount={camAmount} from={0} to={bru} origin={`${L.origin[0]}px ${L.origin[1]}px`}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: `translate3d(${leanX.toFixed(2)}px, ${leanTy.toFixed(2)}px, 0) scale(${lean.toFixed(5)})`, transformOrigin: "0 0" }}>
          {/* the product screen */}
          {inScreen > 0 ? (
            <div style={{ position: "absolute", left: S.left, top: S.top, width: S.width, height: S.height, background: c.card, border: `2px solid ${c.line}`, borderRadius: 28, opacity: inScreen, clipPath: `inset(${inset.top.toFixed(1)}px ${inset.right.toFixed(1)}px ${inset.bottom.toFixed(1)}px ${inset.left.toFixed(1)}px round 24px)`, overflow: "hidden" }}>
              <div style={{ position: "absolute", left: 0, top: 0, width: S.width, height: 76, borderBottom: `2px solid ${c.line}`, opacity: appear(t, open + 0.4, 0.4) }}>
                <div style={{ position: "absolute", left: 36, top: 18, fontFamily: look.display, fontSize: 34, fontWeight: 700, letterSpacing: "-0.03em", color: ink }}>Matsya</div>
                {tabs.map(([name, dx]) => {
                  const lit = name === "Tasks" ? 1 - tabOn : name === "Pipeline" ? tabOn : 0
                  return (
                    <div key={name} style={{ position: "absolute", left: L.tabs + dx, top: 22, fontFamily: look.text, fontSize: 28, color: mix(c.cardMuted, ink, lit), whiteSpace: "nowrap" }}>
                      {name}
                      <div style={{ position: "absolute", left: 0, right: 0, top: 48, height: 4, borderRadius: 2, background: ink, transform: `scaleX(${lit.toFixed(3)})`, transformOrigin: "0 0" }} />
                    </div>
                  )
                })}
              </div>
              <div style={{ position: "absolute", left: L.tasksHead.left, top: L.tasksHead.top, opacity: appear(t, open + 0.5, 0.4) }}>
                <Label c={c} size={tall ? 28 : 24} colour={c.cardMuted}>Tasks</Label>
              </div>

              {/* the pipeline */}
              <div style={{ position: "absolute", left: P.left, top: P.head, opacity: Math.min(1, pipeIn * 1.5), transform: `translate3d(${tall ? 0 : ((1 - pipeIn) * 120).toFixed(1)}px, 0, 0)` }}>
                <Label c={c} size={tall ? 28 : 24} colour={c.cardMuted}>Sales pipeline</Label>
              </div>
              {stages.map((stage, n) => {
                const ground = L.groundsEarly ? tween(t, [open + 0.2 + n * 0.05, open + 0.8 + n * 0.05], [0, 1], "out") : settle(t, press + 0.05 + n * 0.09, 10)
                if (ground <= 0) return null
                const x = P.left + n * (stageW + gap)
                const dx = tall ? 0 : (1 - ground) * P.from
                const dy = tall ? (1 - ground) * P.from : 0
                const active = n === 0
                const titled = appear(t, (L.groundsEarly ? open + 0.6 : press + 0.15) + n * 0.08, 0.45)
                const bar = active ? tween(t, [press + 0.9, press + 1.4], [0, 1], "out") : appear(t, press + 0.6 + n * 0.08, 0.5)
                return (
                  <div key={stage.name} style={{ position: "absolute", left: x, top: P.top, width: stageW, height: P.height, background: shade, borderRadius: 18, transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`, overflow: "hidden" }}>
                    <div style={{ position: "absolute", left: 0, top: 0, height: 8, width: stageW, background: active ? c.accent : alpha(c.text, 0.16), transform: `scaleX(${bar.toFixed(3)})`, transformOrigin: "0 0" }} />
                    <div style={{ position: "absolute", left: 18, top: 26, fontFamily: look.text, fontSize: 28, fontWeight: active ? 600 : 400, color: active ? ink : c.cardMuted, whiteSpace: "nowrap", opacity: titled, transform: `translate3d(${((1 - titled) * 24).toFixed(1)}px, 0, 0)` }}>{stage.name}</div>
                    {Array.from({ length: stage.cards }, (_, i) => {
                      const drop = settle(t, press + 0.45 + n * 0.1 + i * 0.12, 14)
                      const lead = active && i === 0
                      const box = tall ? 24 : 28
                      return (
                        <div key={i} style={{ position: "absolute", left: 12, top: P.first + i * P.pitch, width: stageW - 24, height: P.card, background: lead ? mix(c.card, c.accent, 0.3) : c.card, border: `2px solid ${lead ? mix(c.line, c.accent, 0.6) : c.line}`, borderRadius: 14, opacity: Math.min(1, drop * 2), transform: `translate3d(0, ${((1 - drop) * -40).toFixed(1)}px, 0)` }}>
                          <div style={{ position: "absolute", left: 16, top: (P.card - 4 - box) / 2, width: box, height: box, borderRadius: 7, boxSizing: "border-box", background: c.card, border: `4px solid ${lead ? c.accent : alpha(c.text, 0.2)}` }} />
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          ) : null}

          {/* the other task rows, sliding up into the column */}
          {sample.slice(0, R.n - 1).map((text, i) => {
            const n = i + 1
            const enter = settle(t, open + 0.35 + i * 0.12, 12)
            if (enter <= 0) return null
            const r = row(n)
            return (
              <div key={text} style={{ position: "absolute", left: r.left, top: r.top + (1 - enter) * 60, width: r.width, height: r.height, background: c.card, border: `2px solid ${c.line}`, borderRadius: 20, opacity: Math.min(1, enter * 1.6), overflow: "hidden" }}>
                <div style={{ position: "absolute", left: 28, top: (R.height - 60) / 2, width: 60, height: 60, borderRadius: 10, border: `7px solid ${alpha(c.text, 0.16)}`, boxSizing: "border-box" }} />
                <div style={{ position: "absolute", left: 146, top: (R.height - 40) / 2, fontFamily: look.text, fontSize: 32, color: c.cardMuted, whiteSpace: "nowrap" }}>{text}</div>
              </div>
            )
          })}

          {/* everything but the card falls quiet */}
          {veil > 0 ? <div style={{ position: "absolute", left: S.left - 4, top: S.top - 4, width: S.width + 8, height: S.height + 8, borderRadius: 30, background: c.bg, opacity: 0.72 * veil }} /> : null}

          {/* the task card */}
          <div style={{ ...card, background: c.card, border: `${2 + 2 * lifted}px solid ${lifted > 0 ? mix(c.line, c.accent, lifted) : c.line}`, boxShadow: `0 ${20 + 10 * lifted}px ${50 + 20 * lifted}px ${alpha(c.text, 0.08 + 0.03 * lifted)}, 0 6px 14px ${alpha(c.text, 0.05)}` }}>
            {oldWords > 0 ? (
              <div style={{ position: "absolute", left: 0, top: 0, width: C0.width, height: C0.height, transform: `scale(${((parseFloat(String(card.width)) / C0.width) * (tall ? k0 : 1)).toFixed(4)})`, transformOrigin: "0 0", opacity: oldWords }}>
                {(tall ? ["Follow up", "with lead"] : ["Follow up with lead"]).map((text, n) => (
                  <div key={text} style={{ position: "absolute", left: tall ? 64 : 480, top: (tall ? 440 : 146) + n * (tall ? 92 : 84) * 1.08, fontFamily: look.display, fontSize: tall ? 92 : 84, fontWeight: tall ? 600 : 500, letterSpacing: "-0.03em", lineHeight: 1.05, color: ink, whiteSpace: "nowrap" }}>{text}</div>
                ))}
                <div style={{ position: "absolute", left: tall ? 66 : 484, top: tall ? 676 : 272, display: "flex", alignItems: "center", gap: 22 }}>
                  <div style={{ width: 20, height: 20, borderRadius: 4, background: alpha(c.text, 0.35) }} />
                  <Label c={c} size={34} colour={c.cardMuted}>Not done</Label>
                </div>
              </div>
            ) : null}
            <div style={{ position: "absolute", left: 146, top: tall ? 18 : 22, fontFamily: look.display, fontSize: tall ? 44 : 40, fontWeight: 600, letterSpacing: "-0.02em", color: ink, whiteSpace: "nowrap" }}>
              <Rise p={rowWords}>Follow up with lead</Rise>
            </div>
            <div style={{ position: "absolute", left: 148, top: 80, display: "flex", alignItems: "center", gap: 12, opacity: appear(t, whoosh + 0.9, 0.4) }}>
              <div style={{ width: 14, height: 14, borderRadius: 3, background: alpha(c.text, 0.35) }} />
              <Label c={c} size={tall ? 28 : 24} colour={c.cardMuted}>Not done</Label>
            </div>
          </div>

          {/* the motif: the empty box, riding the card down into its row */}
          <div style={{ position: "absolute", left: bx, top: by, width: bs, height: bs, borderRadius: bs * 0.17, border: `${be.toFixed(1)}px solid ${c.accent}`, boxSizing: "border-box" }} />

          {/* the fill: grows from the box's centre, then slides out and becomes BRU */}
          {fill > 0 ? (
            <div style={{ ...morph(out, square, marker), display: "grid", placeItems: "center" }}>
              <span style={{ opacity: bruWord, fontFamily: look.text, fontSize: 32, fontWeight: 700, letterSpacing: "0.02em", color: c.card, whiteSpace: "nowrap" }}>BRU</span>
            </div>
          ) : null}

          {/* the pointer: presses Pipeline, then settles at the card's right edge as BRU arrives */}
          <Cursor
            t={t}
            size={40}
            stops={[
              { at: split - 0.55, x: pipeTab.x + 200, y: pipeTab.y + 300 },
              { at: press, x: pipeTab.x + 40, y: pipeTab.y + 14, click: true },
              { at: bru + 0.95, x: r0.left + rowW + 16, y: r0.top + hero * 0.5 },
            ]}
          />
        </div>
      </Camera>
    </>
  )
}
