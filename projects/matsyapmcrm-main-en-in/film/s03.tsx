import React from "react"
import { PiCalendarBlank, PiPaperclip } from "react-icons/pi"

import { alpha, appear, between, Camera, Cursor, fitType, Label, mix, Rise, settle, tween, when, type SceneProps } from "../../src/kit"

/**
 * s03, "Tasks And Leads" (minimal look, 8.0 seconds): one card, four forms, one product screen.
 *
 * The motif is the task card with its accent box, taken up where s02 left it (BRU beside it steps back). On the
 * whoosh it settles into the Tasks view as a full task: due date, priority, file, progress, the other rows
 * re-ordering by priority under it. On the click the pointer opens Pipeline and the card shrinks into a deal that
 * rides from "First contact" to "Close", lighting each stage. On "calendar" it drops into its deadline day and turns
 * solid accent; on "timesheets" that day stretches into Friday's hour bar among the week's bars. At the end the
 * screen wipes away and the bar folds back into the small task card at the left of the picture, beside the four
 * feature names, for s04 to take up.
 */
type Rect = { x: number; y: number; w: number; h: number; r: number; s: number; b: number }
type Mark = { x: number; y: number; size: number; edge: number; o: number }
const mid = (a: number, b: number, p: number) => a + (b - a) * p
function blend<T extends Record<string, number>>(a: T, b: T, p: number): T {
  const out: Record<string, number> = {}
  for (const k of Object.keys(a)) out[k] = mid(a[k], b[k], p)
  return out as T
}

export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const look = c.look
  const ink = c.cardText ?? c.text

  /* the moments of the scene */
  const whoosh = 0.1
  const click = 2.4
  const cal = Math.min(5.0, Math.max(4.3, when(voice, "calendar", 4.6)))
  const ts = Math.min(6.5, Math.max(cal + 1.3, when(voice, "timesheets", 6.1)))
  const gather = seconds - 0.8

  /* one layout for each stage */
  const L = tall
    ? {
        head: { left: 70, top: 250, measure: 940, most: 112 },
        items: [
          { left: 70, top: 392 },
          { left: 560, top: 392 },
          { left: 70, top: 516 },
          { left: 560, top: 516 },
        ],
        name: 42,
        sub: 26,
        textDx: 28,
        bar: { w: 8, h: 92 },
        S: { left: 70, top: 680, width: 940, height: 1240 },
        tabs: { base: 210, off: [0, 106, 240, 384], wid: [74, 98, 110, 135], size: 26 },
        X0: 106,
        Y0: 790,
        CW: 868,
        aH: 260,
        aTitle: 44,
        rows: { top: 1074, h: 88, pitch: 100, extra: 2 },
        pipe: "bands" as const,
        colH: 244,
        bandPitch: 263,
        calCh: 117,
        bars: { floor: 1560, maxH: 700, bw: 120 },
        start: { x: 70, y: 617.5, w: 940, h: 145, r: 22, s: 0, b: 4.3 },
        startMark: { x: 32.5, y: 27, size: 91, edge: 12, o: 1 },
        startTitle: { x: 158, y: 19.5, size: 47.6 },
        notDone: { x: 160, y: 87, size: 30 },
        marker: { x: 864.9, y: 633.7, size: 112.6 },
        pointer: { x: 1027, y: 690 },
        E: { x: 106, y: 840, w: 620, h: 150, r: 22, s: 0, b: 4 },
        origin: "50% 60%",
      }
    : {
        head: { left: 110, top: 96, measure: 1000, most: 96 },
        items: [0, 1, 2, 3].map((n) => ({ left: 110, top: 292 + n * 170 })),
        name: 50,
        sub: 30,
        textDx: 36,
        bar: { w: 8, h: 104 },
        S: { left: 700, top: 230, width: 1110, height: 670 },
        tabs: { base: 240, off: [0, 113, 259, 417], wid: [74, 106, 118, 146], size: 28 },
        X0: 736,
        Y0: 340,
        CW: 1038,
        aH: 230,
        aTitle: 46,
        rows: { top: 594, h: 76, pitch: 88, extra: 0 },
        pipe: "cols" as const,
        colH: 524,
        bandPitch: 0,
        calCh: 88.8,
        bars: { floor: 820, maxH: 400, bw: 140 },
        start: { x: 110, y: 569.4, w: 1138.5, h: 221, r: 33, s: 0, b: 6.6 },
        startMark: { x: 49.5, y: 41, size: 139, edge: 18, o: 1 },
        startTitle: { x: 241, y: 36, size: 72.6 },
        notDone: { x: 244, y: 132, size: 40 },
        marker: { x: 1027.4, y: 594.2, size: 171.6 },
        pointer: { x: 1275, y: 680 },
        E: { x: 736, y: 520, w: 560, h: 150, r: 22, s: 0, b: 4 },
        origin: "60% 55%",
      }
  const { S, X0, Y0, CW } = L
  const tw = (at: number, len = 0.3) => tween(t, [at, at + len], [0, 1], "out")

  /* where things sit in each view */
  const stageBox = (n: number) =>
    L.pipe === "cols"
      ? { x: X0 + n * ((CW - 40) / 3 + 20), y: Y0, w: (CW - 40) / 3, h: L.colH }
      : { x: X0, y: Y0 + n * L.bandPitch, w: CW, h: L.colH }
  /* the deal's place in each stage, below the stage's name */
  const slot = (n: number) => {
    const g = stageBox(n)
    return L.pipe === "cols"
      ? { x: g.x + 14, y: g.y + 78, w: g.w - 28, h: 128 }
      : { x: g.x + 14, y: g.y + 70, w: 440, h: 128 }
  }
  const cw = (CW - 48) / 7
  const ch = L.calCh
  const cell = (i: number) => ({ x: X0 + (i % 7) * (cw + 8), y: Y0 + 48 + Math.floor(i / 7) * (ch + 8) })
  const B = L.bars
  const pitch = (CW - 40 - B.bw) / 4
  const bar = (i: number, f: number) => ({ x: X0 + i * pitch, y: B.floor - f * B.maxH, w: B.bw, h: f * B.maxH })

  /* the motif's seven forms and the six changes between them */
  const deadline = 11
  const A: Rect = { x: X0, y: Y0, w: CW, h: L.aH, r: 24, s: 0, b: 4 }
  const B0: Rect = { ...slot(0), r: 16, s: 0.14, b: 4 }
  const B2: Rect = { ...slot(2), r: 16, s: 0.14, b: 4 }
  const C: Rect = { ...cell(deadline), w: cw, h: ch, r: 12, s: 1, b: 0 }
  const D: Rect = { ...bar(4, 0.7), r: 10, s: 1, b: 0 }
  const rects: Rect[] = [L.start, A, B0, B2, C, D, L.E]
  const mA: Mark = { x: 32, y: 36, size: 76, edge: 9, o: 1 }
  const mB: Mark = { x: 18, y: 42, size: 44, edge: 6, o: 1 }
  const marks: Mark[] = [L.startMark, mA, mB, mB, { x: cw / 2 - 20, y: ch / 2 - 20, size: 40, edge: 6, o: 0 }, { x: B.bw / 2 - 20, y: 20, size: 40, edge: 6, o: 0 }, { x: 30, y: 37, size: 76, edge: 9, o: 1 }]
  const segs: [number, number][] = [
    [whoosh, whoosh + 0.85],
    [2.5, 3.2],
    [3.3, 4.3],
    [cal + 0.1, cal + 0.85],
    [ts + 0.1, ts + 0.85],
    [gather, gather + 0.7],
  ]
  let seg = -1
  segs.forEach(([a], n) => {
    if (t >= a) seg = n
  })
  const sp = seg < 0 ? 0 : tween(t, segs[seg], [0, 1], "inOut")
  const R = seg < 0 ? rects[0] : blend(rects[seg], rects[seg + 1], sp)
  const M0 = seg < 0 ? marks[0] : blend(marks[seg], marks[seg + 1], sp)
  /* on the way back to a card the box shows only once the bar has become a card again */
  const M = seg === 5 ? { ...M0, o: tween(sp, [0.6, 1], [0, 1], "out") } : M0
  const first = tween(t, segs[0], [0, 1], "inOut")

  /* the screen opens round the card, and wipes away at the end */
  const open = tween(t, [0.45, 1.15], [0, 1], "inOut")
  const shut = tween(t, [gather + 0.05, gather + 0.55], [0, 1], "inOut")
  const clip = {
    top: S.top + (A.y - S.top) * (1 - open),
    left: S.left + (A.x - S.left) * (1 - open),
    right: Math.max(W - (S.left + S.width) + (S.left + S.width - (A.x + A.w)) * (1 - open), W - (S.left + S.width) + S.width * shut),
    bottom: H - (S.top + S.height) + (S.top + S.height - (A.y + A.h)) * (1 - open),
  }

  /* which view the screen is on */
  const toPipe = tw(click)
  const toCal = tw(cal)
  const toTs = tw(ts)
  const lit = [1 - toPipe, toPipe - toCal, toCal - toTs, toTs]
  const tabX = (i: number) => S.left + L.tabs.base + L.tabs.off[i] + L.tabs.wid[i] / 2
  const tabY = S.top + 38

  /* the headline and the four feature names */
  const headSize = fitType("Run work and sales", L.head.measure, look.display, look.weight, L.head.most)
  const named = [0.35, click, cal, ts]
  const features = [
    ["Tasks", "assign, prioritise"],
    ["Leads", "contact to close"],
    ["Calendar", "synced with deadlines"],
    ["Timesheets", "hours and utilisation"],
  ]
  const along = toPipe + toCal + toTs
  const from = Math.min(3, Math.floor(along))
  const to = Math.min(3, from + 1)
  const frac = along - from
  const marker = { x: mid(L.items[from].left, L.items[to].left, frac), y: mid(L.items[from].top, L.items[to].top, frac) }
  const allOn = tween(t, [gather, gather + 0.4], [0, 1], "inOut")

  /* the task rows: they arrive, re-order by priority, and leave for the pipeline */
  const rows = [
    { name: "Plan sprint", prio: "Low", from: 0, to: 2 },
    { name: "Log hours", prio: "Medium", from: 1, to: 0 },
    { name: "Set due date", prio: "Medium", from: 2, to: 1 },
  ]
  const reorder = settle(t, 1.2, 14)

  /* each stage lights as the deal enters it: the first as it lands, the next two on its ride (3.3 to 4.3) */
  const stagesLit = [2.85, 3.3 + 0.3, 3.3 + 0.6]
  const shade = mix(c.bg, c.text, 0.04)
  const grey = mix(c.bg, c.text, 0.2)
  const titleOut = 1 - tween(t, [2.5, 2.62], [0, 1], "in")

  return (
    <>
      <div style={{ position: "absolute", left: L.head.left - headSize * 0.04, top: L.head.top, fontFamily: look.display, fontSize: headSize, fontWeight: look.weight, letterSpacing: "-0.045em", lineHeight: 1.04, color: c.text, whiteSpace: "nowrap" }}>
        <Rise p={between(t, 0.15, seconds + 1)}>Run work and sales</Rise>
      </div>

      {/* the four feature names, each named as it is spoken; the accent mark rides to the one in use */}
      {features.map(([name, sub], n) => {
        const on = tw(named[n]) - (n < 3 ? tw(named[n + 1]) : 0)
        const strong = Math.max(on, allOn)
        const it = L.items[n]
        return (
          <div key={name} style={{ position: "absolute", left: it.left + L.textDx, top: it.top }}>
            <div style={{ fontFamily: look.display, fontSize: L.name, fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1.1, color: c.text, whiteSpace: "nowrap", opacity: 0.4 + 0.6 * strong }}>
              <Rise p={between(t, 0.35 + n * 0.12, seconds + 1)}>{name}</Rise>
            </div>
            <div style={{ marginTop: 6, fontFamily: look.text, fontSize: L.sub, fontWeight: 400, lineHeight: 1.2, color: c.muted, whiteSpace: "nowrap" }}>
              <Rise p={between(t, 0.47 + n * 0.12, seconds + 1)}>{sub}</Rise>
            </div>
          </div>
        )
      })}
      <div style={{ position: "absolute", left: marker.x, top: marker.y + 6, width: L.bar.w, height: L.bar.h * appear(t, 0.35, 0.5) * (1 - allOn), borderRadius: 4, background: c.accent }} />

      <Camera t={t} seconds={seconds} W={W} H={H} move="right" amount={0.025} from={0} to={seconds} origin={L.origin}>
        {/* BRU steps back: s02's marker shrinks into its own centre */}
        {t < 0.5 ? (
          <div style={{ position: "absolute", left: L.marker.x, top: L.marker.y, width: L.marker.size, height: L.marker.size, borderRadius: "50%", background: c.accent, display: "grid", placeItems: "center", transform: `scale(${(1 - tween(t, [0.1, 0.45], [0, 1], "in")).toFixed(4)})` }}>
            <span style={{ fontFamily: look.text, fontSize: L.marker.size * 0.31, fontWeight: 700, letterSpacing: "0.02em", color: c.card }}>BRU</span>
          </div>
        ) : null}

        {/* the product screen, everything in it clipped by its opening and closing */}
        {t >= 0.45 ? (
          <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, clipPath: `inset(${clip.top.toFixed(1)}px ${clip.right.toFixed(1)}px ${clip.bottom.toFixed(1)}px ${clip.left.toFixed(1)}px round 26px)` }}>
            <div style={{ position: "absolute", left: S.left, top: S.top, width: S.width, height: S.height, background: c.card, border: `2px solid ${c.line}`, borderRadius: 28, boxSizing: "border-box" }} />
            <div style={{ position: "absolute", left: S.left, top: S.top, width: S.width, height: 76, borderBottom: `2px solid ${c.line}`, opacity: appear(t, 0.8, 0.4) }}>
              <div style={{ position: "absolute", left: 36, top: 18, fontFamily: look.display, fontSize: 34, fontWeight: 700, letterSpacing: "-0.03em", color: ink }}>Matsya</div>
              {["Tasks", "Pipeline", "Calendar", "Timesheets"].map((name, i) => (
                <div key={name} style={{ position: "absolute", left: L.tabs.base + L.tabs.off[i], top: 22, fontFamily: look.text, fontSize: L.tabs.size, fontWeight: lit[i] > 0.5 ? 600 : 400, color: mix(c.cardMuted, ink, lit[i]), whiteSpace: "nowrap" }}>
                  {name}
                  <div style={{ position: "absolute", left: 0, right: 0, top: 48, height: 4, borderRadius: 2, background: c.accent, transform: `scaleX(${Math.max(0, lit[i]).toFixed(3)})`, transformOrigin: "0 0" }} />
                </div>
              ))}
            </div>

            {/* Tasks: the other rows, re-ordered by priority */}
            {t < 2.9
              ? [...rows, ...Array.from({ length: L.rows.extra }, (_, i) => ({ name: "", prio: "", from: 3 + i, to: 3 + i }))].map((row, i) => {
                  const enter = settle(t, 0.75 + i * 0.1, 14)
                  const leave = tween(t, [2.45 + i * 0.04, 2.75 + i * 0.04], [0, 1], "in")
                  if (enter <= 0 || leave >= 1) return null
                  const rank = mid(row.from, row.to, reorder)
                  const lift = Math.sin(Math.PI * reorder) * (row.from > row.to ? 1 : 0)
                  return (
                    <div key={i} style={{ position: "absolute", left: X0, top: L.rows.top + rank * L.rows.pitch + (1 - enter) * 50 + leave * 90, width: CW, height: L.rows.h, background: c.card, border: `2px solid ${c.line}`, borderRadius: 16, boxSizing: "border-box", opacity: Math.min(1, enter * 1.6) * (1 - leave), boxShadow: lift > 0 ? `0 ${(12 * lift).toFixed(1)}px ${(28 * lift).toFixed(1)}px ${alpha(c.text, 0.08 * lift)}` : undefined, zIndex: lift > 0 ? 2 : 1 }}>
                      <div style={{ position: "absolute", left: 26, top: (L.rows.h - 44) / 2, width: 44, height: 44, borderRadius: 8, border: `6px solid ${alpha(c.text, 0.16)}`, boxSizing: "border-box" }} />
                      {row.name ? (
                        <>
                          <div style={{ position: "absolute", left: 100, top: (L.rows.h - 38) / 2, fontFamily: look.text, fontSize: 30, lineHeight: "38px", color: ink, whiteSpace: "nowrap" }}>{row.name}</div>
                          <div style={{ position: "absolute", right: 28, top: (L.rows.h - 30) / 2, display: "flex", alignItems: "center", gap: 10 }}>
                            {[0, 1, 2].map((k) => (
                              <div key={k} style={{ width: 8, height: 12 + k * 7, alignSelf: "flex-end", borderRadius: 2, background: k < (row.prio === "Low" ? 1 : 2) ? alpha(c.text, 0.55) : alpha(c.text, 0.14) }} />
                            ))}
                            <span style={{ marginLeft: 6, fontFamily: look.text, fontSize: 24, color: c.cardMuted }}>{row.prio}</span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div style={{ position: "absolute", left: 100, top: L.rows.h / 2 - 12, width: 300 - i * 40, height: 24, borderRadius: 12, background: alpha(c.text, 0.09) }} />
                        </>
                      )}
                    </div>
                  )
                })
              : null}

            {/* Pipeline: three stages, each lit as the deal passes */}
            {t > 2.45 && t < cal + 0.6
              ? [0, 1, 2].map((n) => {
                  const g = stageBox(n)
                  const ground = settle(t, 2.55 + n * 0.08, 12)
                  const gone = tween(t, [cal + n * 0.04, cal + 0.3 + n * 0.04], [0, 1], "in")
                  if (ground <= 0 || gone >= 1) return null
                  const dx = L.pipe === "cols" ? (1 - ground) * 160 : 0
                  const dy = (L.pipe === "cols" ? 0 : (1 - ground) * 160) + gone * 70
                  /* waiting, then active (accent) as the deal is in it, then done (accent soft) once it has moved on */
                  const on = tw(stagesLit[n])
                  const past = n < 2 ? tw(stagesLit[n + 1]) : 0
                  const active = Math.max(0, on - past)
                  const name = ["First contact", "Follow-up", "Close"][n]
                  const ny = L.pipe === "cols" ? 26 : 18
                  const nameStyle = { position: "absolute" as const, left: 18, top: ny, fontFamily: look.text, fontSize: 28, whiteSpace: "nowrap" as const }
                  return (
                    <div key={n} style={{ position: "absolute", left: g.x, top: g.y, width: g.w, height: g.h, transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`, opacity: Math.min(1, ground * 1.5) * (1 - gone) }}>
                      <div style={{ position: "absolute", left: 0, top: 0, width: g.w, height: g.h, background: mix(c.bg, c.text, 0.07), borderRadius: 18 }} />
                      <div style={{ position: "absolute", left: 0, top: 0, width: g.w, height: g.h, background: mix(c.card, c.accent, 0.22), borderRadius: 18, opacity: on }} />
                      <div style={{ position: "absolute", left: 0, top: 0, width: g.w, height: g.h, background: c.accent, borderRadius: 18, opacity: active }} />
                      <div style={{ ...nameStyle, fontWeight: on > 0.5 ? 600 : 400, color: mix(c.cardMuted, ink, on), opacity: 1 - active }}>{name}</div>
                      <div style={{ ...nameStyle, fontWeight: 600, color: c.card, opacity: active }}>{name}</div>
                    </div>
                  )
                })
              : null}

            {/* Calendar: the month draws in, cell by cell */}
            {t > cal && t < ts + 0.7 ? (
              <>
                {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                  <div key={i} style={{ position: "absolute", left: X0 + i * (cw + 8), top: Y0 + 4, width: cw, textAlign: "center", fontFamily: look.text, fontSize: 24, color: c.cardMuted, opacity: appear(t, cal + 0.15 + i * 0.03, 0.4) * (1 - tw(ts, 0.25)) }}>{d}</div>
                ))}
                {Array.from({ length: 35 }, (_, i) => {
                  const p = cell(i)
                  const row = Math.floor(i / 7)
                  const col = i % 7
                  const enter = settle(t, cal + 0.2 + (row + col) * 0.025, 14)
                  const gone = tween(t, [ts + 0.05 + (row + col) * 0.012, ts + 0.3 + (row + col) * 0.012], [0, 1], "in")
                  if (enter <= 0 || gone >= 1) return null
                  const day = i === 0 ? 30 : i > 31 ? i - 31 : i
                  const outside = i === 0 || i > 31
                  const event = [3, 9, 22, 24, 29].indexOf(i)
                  return (
                    <div key={i} style={{ position: "absolute", left: p.x, top: p.y, width: cw, height: ch, background: col > 4 ? mix(c.bg, c.text, 0.025) : shade, borderRadius: 12, opacity: Math.min(1, enter * 1.6) * (1 - gone), transform: `scale(${(0.86 + 0.14 * enter - 0.3 * gone).toFixed(4)})` }}>
                      <div style={{ position: "absolute", left: 12, top: 8, fontFamily: look.text, fontSize: 24, color: outside ? alpha(c.text, 0.28) : c.cardMuted, fontVariantNumeric: "tabular-nums" }}>{day}</div>
                      {event >= 0 ? <div style={{ position: "absolute", left: 12, right: 12, bottom: 12, height: 14, borderRadius: 7, background: alpha(c.text, 0.2), transform: `scaleX(${tween(t, [cal + 0.9 + event * 0.08, cal + 1.3 + event * 0.08], [0, 1], "out").toFixed(3)})`, transformOrigin: "0 0" }} /> : null}
                    </div>
                  )
                })}
                {(() => {
                  const a = cell(14)
                  const b = cell(18)
                  const on = tween(t, [cal + 1.0, cal + 1.5], [0, 1], "out") * (1 - tw(ts, 0.25))
                  return (
                    <div style={{ position: "absolute", left: a.x + 6, top: a.y + ch - 36, width: (b.x + cw - 6 - a.x - 6) * on, height: 26, borderRadius: 8, background: alpha(c.text, 0.14), overflow: "hidden", opacity: on > 0 ? 1 : 0 }}>
                      <span style={{ position: "absolute", left: 12, top: 1, fontFamily: look.text, fontSize: 19, color: ink, whiteSpace: "nowrap" }}>Sprint</span>
                    </div>
                  )
                })()}
              </>
            ) : null}

            {/* Timesheets: the week's hour bars grow from one floor */}
            {t > ts ? (
              <>
                <div style={{ position: "absolute", left: X0, top: Y0, opacity: appear(t, ts + 0.3, 0.4) }}>
                  <Label c={c} size={tall ? 26 : 24} colour={c.cardMuted}>This week · hours logged</Label>
                </div>
                <div style={{ position: "absolute", left: X0, top: B.floor, width: CW, height: 3, background: c.line, transform: `scaleX(${tw(ts + 0.2, 0.6).toFixed(3)})`, transformOrigin: "0 0" }} />
                {[0.55, 0.82, 0.62, 0.9].map((f, i) => {
                  const grow = settle(t, ts + 0.35 + i * 0.07, 14)
                  const back = 1 - tween(t, [gather + (3 - i) * 0.04, gather + 0.3 + (3 - i) * 0.04], [0, 1], "in")
                  const b = bar(i, f * grow * back)
                  return <div key={i} style={{ position: "absolute", left: b.x, top: b.y, width: b.w, height: b.h, borderRadius: "10px 10px 0 0", background: grey }} />
                })}
                {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d, i) => (
                  <div key={d} style={{ position: "absolute", left: X0 + i * pitch, top: tall ? B.floor - [0.55, 0.82, 0.62, 0.9, 0.7][i] * B.maxH - 46 : B.floor + 14, width: B.bw, textAlign: "center", fontFamily: look.text, fontSize: 26, fontWeight: i === 4 ? 600 : 400, color: i === 4 ? ink : c.cardMuted, opacity: appear(t, ts + 0.4 + i * 0.05, 0.4) }}>{d}</div>
                ))}
              </>
            ) : null}
          </div>
        ) : null}

        {/* the motif: the one card, in each of its forms */}
        <div style={{ position: "absolute", left: R.x, top: R.y, width: R.w, height: R.h, borderRadius: R.s > 0.5 && t > ts + 0.5 && t < gather ? `${R.r}px ${R.r}px 0 0` : R.r, background: mix(c.card, c.accent, R.s), border: R.b > 0.2 ? `${R.b.toFixed(2)}px solid ${c.accent}` : undefined, boxSizing: "border-box", overflow: "hidden", boxShadow: `0 ${(24 * (1 - R.s)).toFixed(1)}px ${(54 * (1 - R.s)).toFixed(1)}px ${alpha(c.text, 0.09 * (1 - R.s))}, 0 6px 14px ${alpha(c.text, 0.05 * (1 - R.s))}`, zIndex: 5 }}>
          {M.o > 0.05 ? <div style={{ position: "absolute", left: M.x, top: M.y, width: M.size, height: M.size, borderRadius: M.size * 0.17, border: `${M.edge.toFixed(1)}px solid ${c.accent}`, boxSizing: "border-box", background: c.card, opacity: M.o }} /> : null}

          {/* task view: title, due date, priority, file, progress */}
          {titleOut > 0 ? (
            <>
              <div style={{ position: "absolute", left: mid(L.startTitle.x, 136, first), top: mid(L.startTitle.y, 34, first), fontFamily: look.display, fontSize: mid(L.startTitle.size, L.aTitle, first), fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.1, color: ink, whiteSpace: "nowrap", opacity: titleOut }}>Follow up with lead</div>
              <div style={{ position: "absolute", left: L.notDone.x, top: L.notDone.y, opacity: 1 - tween(t, [0.1, 0.3], [0, 1], "in") }}>
                <Label c={c} size={L.notDone.size} colour={c.cardMuted}>Not done</Label>
              </div>
              <div style={{ position: "absolute", left: 136, top: tall ? 112 : 106, display: "flex", alignItems: "center", gap: 30, fontFamily: look.text, fontSize: 26, color: c.cardMuted, whiteSpace: "nowrap", opacity: titleOut }}>
                <span style={{ display: "flex", alignItems: "center", gap: 10, opacity: appear(t, 0.95, 0.45), transform: `translate3d(${((1 - appear(t, 0.95, 0.45)) * 20).toFixed(1)}px,0,0)` }}>
                  <PiCalendarBlank size={28} /> Due Fri
                </span>
                <span style={{ padding: "5px 14px", borderRadius: 8, background: c.text, color: c.card, fontSize: 24, fontWeight: 600, transform: `scale(${(0.7 + 0.3 * appear(t, 1.2, 0.35)).toFixed(3)})`, opacity: appear(t, 1.2, 0.35) }}>High priority</span>
                <span style={{ display: "flex", alignItems: "center", gap: 8, opacity: appear(t, 1.35, 0.45), transform: `translate3d(${((1 - appear(t, 1.35, 0.45)) * 20).toFixed(1)}px,0,0)` }}>
                  <PiPaperclip size={28} /> 1 file
                </span>
              </div>
              <div style={{ position: "absolute", left: 136, top: L.aH - 52, width: CW - 176, height: 10, borderRadius: 5, background: alpha(c.text, 0.1), opacity: appear(t, 1.1, 0.4) * titleOut }}>
                <div style={{ width: `${(38 * tween(t, [1.5, 2.25], [0, 1], "out")).toFixed(2)}%`, height: 10, borderRadius: 5, background: alpha(c.text, 0.6) }} />
              </div>
            </>
          ) : null}

          {/* deal view */}
          {t > 2.9 && t < cal + 0.4 ? (
            <div style={{ position: "absolute", left: 80, top: 24, fontFamily: look.text, fontSize: 28, fontWeight: 600, lineHeight: 1.15, color: ink, whiteSpace: "nowrap", opacity: tween(t, [3.0, 3.35], [0, 1], "out") * (1 - tween(t, [cal + 0.1, cal + 0.25], [0, 1], "in")) }}>
              Follow up
              <br />
              with lead
            </div>
          ) : null}

          {/* deadline day */}
          {t > cal + 0.5 && t < ts + 0.4 ? (
            <div style={{ position: "absolute", left: 0, top: 0, width: cw, height: ch, opacity: tween(t, [cal + 0.7, cal + 1.0], [0, 1], "out") * (1 - tween(t, [ts + 0.1, ts + 0.25], [0, 1], "in")) }}>
              <div style={{ position: "absolute", left: 12, top: 6, fontFamily: look.text, fontSize: 28, fontWeight: 700, color: c.card }}>{deadline}</div>
              <div style={{ position: "absolute", left: 12, bottom: 10, fontFamily: look.text, fontSize: 20, fontWeight: 600, color: c.card, whiteSpace: "nowrap" }}>Follow up</div>
            </div>
          ) : null}

          {/* back to the card, at the left of the picture */}
          {t > gather + 0.4 ? (
            <div style={{ position: "absolute", left: 128, top: 30, opacity: tween(t, [gather + 0.5, gather + 0.75], [0, 1], "out") }}>
              <div style={{ fontFamily: look.display, fontSize: 34, fontWeight: 600, letterSpacing: "-0.02em", color: ink, whiteSpace: "nowrap" }}>Follow up with lead</div>
              <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 10, fontFamily: look.text, fontSize: 24, color: c.cardMuted, whiteSpace: "nowrap" }}>
                <PiCalendarBlank size={26} /> Due Fri
              </div>
            </div>
          ) : null}
        </div>

        {/* the pointer drives the screen: Pipeline on the click, then Calendar, then Timesheets */}
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, zIndex: 9 }}>
          <Cursor
            t={t}
            size={40}
            stops={[
              { at: 0, x: L.pointer.x, y: L.pointer.y },
              { at: 1.6, x: L.pointer.x, y: L.pointer.y },
              { at: click, x: tabX(1), y: tabY, click: true },
              { at: cal - 0.65, x: tabX(1), y: tabY },
              { at: cal, x: tabX(2), y: tabY, click: true },
              { at: ts - 0.6, x: tabX(2), y: tabY },
              { at: ts, x: tabX(3), y: tabY, click: true },
              { at: gather, x: tabX(3), y: tabY },
              { at: gather + 0.6, x: W + 120, y: tabY + 400 },
            ]}
          />
        </div>
      </Camera>
    </>
  )
}
