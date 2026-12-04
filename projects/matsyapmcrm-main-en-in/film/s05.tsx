import React from "react"
import { PiCalendarBlank, PiChatCircle, PiCheck, PiEnvelopeSimple, PiTelegramLogo } from "react-icons/pi"

import { alpha, appear, along, between, Cursor, drawn, fitType, Label, link, mix, morph, onBeat, Rise, settle, stations, tween, type, when, type SceneProps } from "../../src/kit"

/**
 * s05, "BRU Does It" (minimal look, 10.8 seconds): the task card handed to BRU and returned done.
 *
 * The motif is the task card's accent box, taken up on the lifted card where s04 left it. The card grows only as far
 * as its brief; the camera pushes onto the assignee while the pointer picks BRU and the brief types. On "skills" the
 * card extends downward into a field of skill squares counting to "50+", four lighting with their names beside them,
 * and the camera leans down onto it. On "posts the result" the field folds into the result with real lines, and the
 * camera settles on it and the Approve button. The pointer presses Approve; the header box grows out of the card into
 * a large accent block over the result, the tick draws on the ding, DM, Email and Telegram follow. For the leave the
 * block shrinks back into the header, ticked, and the card folds to that header alone at the centre for s06.
 */
type Rect = { x: number; y: number; w: number; h: number }
type Cam = { s: number; dx: number; dy: number }
const mid = (a: number, b: number, p: number) => a + (b - a) * p
const lerp = (a: Rect, b: Rect, p: number): Rect => ({ x: mid(a.x, b.x, p), y: mid(a.y, b.y, p), w: mid(a.w, b.w, p), h: mid(a.h, b.h, p) })
const lerpCam = (a: Cam, b: Cam, p: number): Cam => ({ s: mid(a.s, b.s, p), dx: mid(a.dx, b.dx, p), dy: mid(a.dy, b.dy, p) })
/** a framing: card point F (stage) seen at screen point S, at scale s */
const frame = (s: number, F: [number, number], S: [number, number]): Cam => ({ s, dx: S[0] - F[0] * s, dy: S[1] - F[1] * s })

const BRIEF = "Research this lead and draft a follow-up email"
const STEPS = ["Assign", "Skills", "Result", "Approve"]
const SKILLS = ["Research", "Write", "Email", "Build"]

export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look
  const ink = c.cardText ?? c.text
  const muted = c.cardMuted ?? c.muted
  const T = type(tall)
  const UI = 34
  const LB = T.label

  /* the moments of the scene */
  const click = 0.1
  const pick = Math.min(1.5, Math.max(0.85, when(voice, "BRU", 1.1)))
  const typeFrom = pick + 0.35
  const typeTo = Math.max(typeFrom + 1.2, Math.min(3.1, when(voice, "plain words", 2.2) + 0.6))
  const skills = Math.min(4.1, Math.max(typeTo + 0.2, when(voice, "skills", 3.6) - 0.35))
  const work = Math.min(5.3, Math.max(skills + 0.9, when(voice, "does the work", 4.8) - 0.2))
  const result = Math.min(6.9, Math.max(work + 1.1, when(voice, "posts the result", 6.0)))
  const approve = 8.6
  const press = approve - 0.3
  const review = Math.min(press - 0.6, Math.max(result + 1.1, on(approve - 1.2)))
  const leave = seconds - 0.85

  /* one layout for each stage (card positions are local to the card) */
  const L = tall
    ? {
        head: { left: 70, top: 250, measure: 940, most: 80 },
        start: { x: 51, y: 987, w: 978, h: 272 },
        card: { x: 90, y: 560, w: 900 },
        h1: 428,
        h2: 1420,
        h3: 1420,
        endScreen: { x: 70, y: 880, w: 940 },
        steps: { frame: { left: 110, top: 372, width: 740, height: 0 }, way: "across" as const, label: (x: number, y: number) => ({ left: x - 24, top: y + 26 }), stroke: 10 },
        headerH: 124,
        box: { x: 28, y: 26, s: 72 },
        title: { left: 124, top: 20 },
        due: { left: 124, top: 76 },
        status: 40,
        assignee: { top: 154, seatTop: 140, seatX: 240, rule: 214 },
        brief: { label: 232, top: 270, h: 130 },
        fig: { left: 30, top: 440, size: 140 },
        figLabel: { left: 36, top: 600 },
        grid: { left: 30, top: 446, cols: 8, rows: 9, pitch: 105, sq: 80, figure: [3, 2], slots: 2 },
        lit: [[0, 3], [1, 5], [2, 0], [2, 4]] as [number, number][],
        foldGrid: false,
        panel: { left: 30, top: 440, w: 840, h: 304 },
        cols: [36, 446],
        colTop: 50,
        lines: [
          ["Read the activity log", "Stage: first contact"],
          ["Subject: Following up", "Ready to send"],
        ],
        lineTop: 100,
        lineGap: 36,
        button: { left: 36, top: 180, w: 260, h: 74 },
        notify: { left: 330, top: 198, label: false },
        block: { x: 270, y: 790, s: 360 },
        cams: [frame(1.15, [540, 774], [540, 920]), frame(1.15, [540, 560], [540, 452]), frame(1.18, [540, 560], [540, 446])],
      }
    : {
        head: { left: 110, top: 92, measure: 1440, most: 84 },
        start: { x: 596, y: 464, w: 728, h: 272 },
        card: { x: 620, y: 380, w: 1180 },
        h1: 344,
        h2: 600,
        h3: 622,
        endScreen: { x: 550, y: 462, w: 820 },
        steps: { frame: { left: 150, top: 380, width: 0, height: 450 }, way: "down" as const, label: (x: number, y: number) => ({ left: x + 50, top: y - 22 }), stroke: 12 },
        headerH: 112,
        box: { x: 28, y: 22, s: 68 },
        title: { left: 118, top: 14 },
        due: { left: 118, top: 66 },
        status: 36,
        assignee: { top: 140, seatTop: 128, seatX: 190, rule: 196 },
        brief: { label: 212, top: 248, h: 68 },
        fig: { left: 30, top: 360, size: 170 },
        figLabel: { left: 36, top: 534 },
        grid: { left: 330, top: 372, cols: 16, rows: 4, pitch: 50, sq: 38, figure: [0, 0], slots: 3 },
        lit: [[0, 2], [1, 9], [2, 5], [3, 12]] as [number, number][],
        foldGrid: true,
        panel: { left: 30, top: 352, w: 1120, h: 250 },
        cols: [40, 420],
        colTop: 54,
        lines: [
          ["Read the activity log", "Stage: first contact", "Next: send a follow-up"],
          ["Subject: Following up", "Hi, thanks for your time", "Ready to send"],
        ],
        lineTop: 100,
        lineGap: 32,
        button: { left: 820, top: 66, w: 260, h: 76 },
        notify: { left: 40, top: 206, label: true },
        block: { x: 844, y: 320, s: 280 },
        cams: [frame(1.15, [1800, 552], [1790, 548]), frame(1.16, [1800, 380], [1795, 200]), frame(1.2, [1590, 840], [1600, 742])],
      }
  const G = L.grid
  const P = L.panel
  const K = L.card

  /* the camera: three framings of one card, push only */
  const ident: Cam = { s: 1, dx: 0, dy: 0 }
  const c1 = tween(t, [0.4, skills], [0, 1], "inOut")
  const c2 = tween(t, [skills - 0.1, skills + 0.9], [0, 1], "inOut")
  const c3 = tween(t, [result - 0.1, result + 1.0], [0, 1], "inOut")
  const cam = lerpCam(lerpCam(lerpCam(ident, L.cams[0], c1), L.cams[1], c2), L.cams[2], c3)
  const last = L.cams[2]

  /* the card: grows from where s04 left it, only as far as its content, then folds to its header at the centre */
  const grow = settle(t, 0.25, 14)
  const height = L.h1 + (L.h2 - L.h1) * settle(t, skills, 11) + (L.h3 - L.h2) * settle(t, result, 12)
  const full: Rect = { x: K.x, y: K.y, w: K.w, h: height }
  const endH = L.headerH + 6
  const end: Rect = { x: (L.endScreen.x - last.dx) / last.s, y: (L.endScreen.y - last.dy) / last.s, w: L.endScreen.w / last.s, h: endH }
  const shrink = tween(t, [leave + 0.22, leave + 0.75], [0, 1], "inOut")
  const R = shrink > 0 ? lerp(full, end, shrink) : lerp(L.start, full, grow)

  /* the assignee field: a menu opens on the click, BRU is picked and docks */
  const A = L.assignee
  const menu = Math.min(tween(t, [click + 0.05, click + 0.4], [0, 1], "out"), tween(t, [pick + 0.15, pick + 0.35], [1, 0], "in"))
  const dock = settle(t, pick + 0.05, 13)
  const optCircle = { left: R.x + A.seatX + 2, top: R.y + A.seatTop + 90, width: 52, height: 52, radius: 26, colour: c.accent }
  const seat = { left: R.x + A.seatX, top: R.y + A.seatTop, width: 52, height: 52, radius: 26, colour: c.accent }
  const named = appear(t, pick + 0.3, 0.45)

  /* the brief types itself */
  const typed = BRIEF.slice(0, Math.round(BRIEF.length * tween(t, [typeFrom, typeTo], [0, 1], "linear")))
  const fieldIn = appear(t, pick + 0.15, 0.5)
  const caret = t >= typeFrom - 0.1 && t < typeTo + 0.4 ? 1 : 0

  /* the skill field: squares arrive, the figure counts them, four light with their names beside them */
  const taken = new Set<string>()
  for (let r = 0; r < G.figure[1]; r++) for (let k = 0; k < G.figure[0]; k++) taken.add(`${r}-${k}`)
  L.lit.forEach(([r, k]) => {
    for (let n = 1; n <= G.slots; n++) taken.add(`${r}-${k + n}`)
  })
  const cells: [number, number][] = []
  for (let r = 0; r < G.rows; r++) for (let k = 0; k < G.cols; k++) if (!taken.has(`${r}-${k}`)) cells.push([r, k])
  const born = (i: number) => tween(t, [skills + 0.15 + i * 0.011, skills + 0.45 + i * 0.011], [0, 1], "out")
  const count = cells.filter((_, i) => born(i) >= 1).length
  const figure = count >= 50 ? "50+" : String(count)
  const litAt = (k: number) => work - 0.45 + k * 0.24
  const litP = (k: number) => tween(t, [litAt(k), litAt(k) + 0.3], [0, 1], "out")
  const fold = tween(t, [result - 0.05, result + 0.3], [0, 1], "in")
  const skillArea = t >= skills ? 1 : 0

  /* the result unfolds on the card */
  const unfold = settle(t, result + 0.1, 13)
  const pushed = tween(t, [press, press + 0.08], [0, 1], "out") * tween(t, [press + 0.08, press + 0.3], [1, 0], "inOut")
  const done = tween(t, [approve, approve + 0.25], [0, 1], "out")
  const reviewed = tween(t, [review - 0.3, review + 0.5], [0, 1], "inOut")

  /* the approval: the header box grows out of the card into a large block, ticks on the ding, then returns */
  const out = settle(t, press, 14)
  const back = tween(t, [leave, leave + 0.35], [0, 1], "inOut")
  const blockP = out * (1 - back)
  const boxShape = { left: R.x + L.box.x, top: R.y + L.box.y, width: L.box.s, height: L.box.s, radius: 13, colour: c.accent }
  const blockShape = { left: R.x + L.block.x, top: R.y + L.block.y, width: L.block.s, height: L.block.s, radius: 34, colour: c.accent }
  const tick = tween(t, [approve, approve + 0.42], [0, 1], "out")
  const landed = back >= 1 ? 1 : 0

  /* the steps: one thick line, the motif riding it (outside the camera, on the left / across the top) */
  const places = stations(STEPS.length, L.steps.frame, L.steps.way)
  const path = link(places)
  const arrive = [pick, skills, result, approve]
  const share = arrive.reduce((s, at, n) => (n === 0 || t < at - 0.6 ? s : Math.max(s, tween(t, [at - 0.6, at], [(n - 1) / 3, n / 3], "inOut"))), 0)
  const rider = along(path, share)
  const stepsIn = appear(t, 0.2, 0.6)
  const stepsGone = tween(t, [leave - 0.1, leave + 0.4], [0, 1], "in")
  const now = arrive.reduce((lastN, at, n) => (t >= at - 0.05 ? n : lastN), 0)

  /* headlines, replaced in one place */
  const heads: [React.ReactNode, string, number, number][] = [
    [<>Assign it to <span style={{ color: c.accent }}>BRU</span></>, "Assign it to BRU", 0.25, skills + 0.1],
    [<><span style={{ color: c.accent }}>BRU</span> picks from 50+ skills</>, "BRU picks from 50+ skills", skills + 0.15, result + 0.1],
    [<>Result posted to the task</>, "Result posted to the task", result + 0.15, press - 0.25],
    [<>You review and <span style={{ color: c.accent }}>approve</span></>, "You review and approve", press - 0.2, seconds - 0.3],
  ]
  const headSize = Math.min(...heads.map(([, plain]) => fitType(plain, L.head.measure, look.display, look.weight, L.head.most)))

  const text = (size: number, colour: string, weight = 400): React.CSSProperties => ({ fontFamily: size === UI ? look.display : look.text, fontSize: size, fontWeight: weight, letterSpacing: size === UI ? "-0.02em" : "0", color: colour, whiteSpace: "nowrap" })

  return (
    <>
      {heads.map(([node, plain, from, to]) => (
        <div key={plain} style={{ position: "absolute", left: L.head.left - headSize * 0.04, top: L.head.top, fontFamily: look.display, fontSize: headSize, fontWeight: look.weight, letterSpacing: "-0.045em", lineHeight: 1.04, color: c.text, whiteSpace: "nowrap" }}>
          <Rise p={between(t, from, to, 0.5, 0.25)}>{node}</Rise>
        </div>
      ))}

      {/* the four steps, joined by one line the motif rides */}
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: 1 - stepsGone }}>
        <path d={path} fill="none" stroke={alpha(c.text, 0.12)} strokeWidth={L.steps.stroke * 0.6} strokeLinecap="round" opacity={stepsIn} />
        <path d={path} fill="none" stroke={c.accent} strokeWidth={L.steps.stroke} strokeLinecap="round" {...drawn(path, share)} opacity={share > 0.002 ? 1 : 0} />
        {places.map((pl, n) => {
          const fill = tween(t, [arrive[n] - 0.05, arrive[n] + 0.25], [0, 1], "out")
          return (
            <g key={n} opacity={appear(t, 0.25 + n * 0.08, 0.5)}>
              <circle cx={pl.x} cy={pl.y} r={20} fill={c.bg} stroke={fill > 0 ? c.accent : alpha(c.text, 0.3)} strokeWidth={6} />
              <circle cx={pl.x} cy={pl.y} r={11 * fill} fill={c.accent} />
            </g>
          )
        })}
        <rect x={rider.x - 19} y={rider.y - 19} width={38} height={38} rx={8} fill={c.accent} opacity={stepsIn} />
      </svg>
      {places.map((pl, n) => (
        <div key={n} style={{ position: "absolute", ...L.steps.label(pl.x, pl.y), opacity: appear(t, 0.35 + n * 0.08, 0.5) * (1 - stepsGone), fontFamily: look.display, fontSize: UI, fontWeight: n === now ? 650 : 450, letterSpacing: "-0.02em", color: n === now ? c.text : c.muted, whiteSpace: "nowrap" }}>
          {STEPS[n]}
        </div>
      ))}

      {/* the camera: one push in three framings */}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: `translate3d(${cam.dx.toFixed(2)}px, ${cam.dy.toFixed(2)}px, 0) scale(${cam.s.toFixed(5)})`, transformOrigin: "0 0" }}>
        {/* the task card */}
        <div style={{ position: "absolute", left: R.x, top: R.y, width: R.w, height: R.h, background: c.card, border: `4px solid ${c.accent}`, borderRadius: 22, boxSizing: "border-box", overflow: "hidden", boxShadow: `0 30px 70px ${alpha(c.text, 0.1)}, 0 6px 14px ${alpha(c.text, 0.05)}` }}>
          {/* header: the motif box, the task, its status */}
          <div style={{ position: "absolute", left: L.box.x - 4, top: L.box.y - 4, width: L.box.s, height: L.box.s, borderRadius: 13, border: `9px solid ${c.accent}`, boxSizing: "border-box", background: landed ? c.accent : c.card }} />
          {landed ? (
            <svg width={L.box.s} height={L.box.s} viewBox="0 0 100 100" style={{ position: "absolute", left: L.box.x - 4, top: L.box.y - 4 }}>
              <path d="M27 52 L44 68 L74 35" fill="none" stroke={c.card} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : null}
          <div style={{ position: "absolute", ...L.title, ...text(UI, ink, 600) }}>Follow up with lead</div>
          <div style={{ position: "absolute", ...L.due, display: "flex", alignItems: "center", gap: 10, ...text(LB, muted) }}>
            <PiCalendarBlank size={LB + 2} /> Due Fri
          </div>
          <div style={{ position: "absolute", right: 34, top: L.status, height: 40, overflow: "hidden", opacity: appear(t, 0.5, 0.4) }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, height: 40, transform: `translateY(${(-40 * done).toFixed(1)}px)` }}>
              <div style={{ width: 14, height: 14, borderRadius: 3, background: alpha(c.text, 0.35) }} />
              <Label c={c} size={LB} colour={muted}>Not done</Label>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, height: 40, transform: `translateY(${(-40 * done).toFixed(1)}px)`, ...text(LB, c.accent, 600) }}>
              <PiCheck size={LB} /> Done
            </div>
          </div>
          <div style={{ position: "absolute", left: 28, right: 28, top: L.headerH, height: 2, background: c.line, opacity: 1 - shrink }} />

          {/* assignee */}
          <div style={{ position: "absolute", left: 28, top: A.top }}>
            <Label c={c} size={LB} colour={muted}>Assignee</Label>
          </div>
          <div style={{ position: "absolute", left: A.seatX, top: A.seatTop, width: 52, height: 52, borderRadius: "50%", border: `4px dashed ${alpha(c.text, 0.35)}`, boxSizing: "border-box", opacity: 1 - dock }} />
          <div style={{ position: "absolute", left: A.seatX + 74, top: A.seatTop + 8, ...text(LB, muted), opacity: 1 - appear(t, pick, 0.25) }}>Unassigned</div>
          <div style={{ position: "absolute", left: A.seatX + 74, top: A.seatTop + 2, display: "flex", alignItems: "baseline", gap: 16, whiteSpace: "nowrap", opacity: named, transform: `translate3d(${((1 - named) * -20).toFixed(1)}px, 0, 0)` }}>
            <span style={{ ...text(UI, c.accent, 700), letterSpacing: "0.01em" }}>BRU</span>
            <span style={text(LB, muted)}>AI teammate</span>
          </div>
          <div style={{ position: "absolute", left: 28, right: 28, top: A.rule, height: 2, background: c.line, transform: `scaleX(${appear(t, pick + 0.1, 0.6).toFixed(3)})`, transformOrigin: "0 0" }} />

          {/* the brief, in plain words */}
          <div style={{ position: "absolute", left: 28, top: L.brief.label, opacity: fieldIn }}>
            <Label c={c} size={LB} colour={muted}>Tell it in plain language</Label>
          </div>
          <div style={{ position: "absolute", left: 28, right: 28, top: L.brief.top, height: L.brief.h, borderRadius: 14, border: `2px solid ${caret ? alpha(c.accent, 0.7) : c.line}`, boxSizing: "border-box", opacity: fieldIn, transform: `scaleX(${(0.96 + 0.04 * fieldIn).toFixed(4)})`, transformOrigin: "0 50%" }}>
            <div style={{ position: "absolute", left: 24, right: 24, top: tall ? 14 : 11, fontFamily: look.display, fontSize: UI, letterSpacing: "-0.01em", lineHeight: 1.4, color: ink }}>
              {typed}
              <span style={{ display: "inline-block", width: 3, height: UI * 1.05, marginLeft: 3, verticalAlign: "-0.18em", background: c.accent, opacity: caret }} />
            </div>
          </div>

          {/* the skill field */}
          {skillArea > 0 ? (
            <div style={{ position: "absolute", left: 0, top: 0, width: K.w, height: L.h2 + 40, clipPath: L.foldGrid ? `inset(0 0 ${(fold * (L.h2 + 40 - L.panel.top)).toFixed(1)}px 0)` : undefined }}>
              <div style={{ position: "absolute", left: L.fig.left, top: L.fig.top, fontFamily: look.numeral, fontSize: L.fig.size, fontWeight: look.weight, letterSpacing: "-0.05em", lineHeight: 1, color: ink, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                <Rise p={appear(t, skills, 0.5)}>{figure}</Rise>
              </div>
              <div style={{ position: "absolute", ...L.figLabel, opacity: appear(t, skills + 0.3, 0.4) }}>
                <Label c={c} size={LB} colour={muted}>Skills</Label>
              </div>
              <svg width={G.cols * G.pitch} height={G.rows * G.pitch} style={{ position: "absolute", left: G.left, top: G.top, overflow: "visible" }}>
                {cells.map(([r, k], i) => {
                  const b = born(i)
                  if (b <= 0) return null
                  const n = L.lit.findIndex(([lr, lk]) => lr === r && lk === k)
                  const lit = n >= 0 ? litP(n) : 0
                  const s = G.sq * b
                  const x = k * G.pitch + (G.sq - s) / 2
                  const y = r * G.pitch + (G.sq - s) / 2
                  const quiet = mix(c.card, c.text, 0.12 - (L.foldGrid ? 0 : 0.05 * unfold))
                  return <rect key={i} x={x} y={y} width={s} height={s} rx={tall ? 12 : 7} fill={lit > 0 ? mix(quiet, c.accent, lit) : quiet} />
                })}
              </svg>
              {SKILLS.map((word, n) => {
                const [r, k] = L.lit[n]
                const lit = litP(n)
                return (
                  <div key={word} style={{ position: "absolute", left: G.left + k * G.pitch + G.sq + 14, top: G.top + r * G.pitch + G.sq / 2 - LB * 0.62, ...text(LB, mix(muted, c.accent, lit), lit > 0.5 ? 600 : 500), opacity: appear(t, skills + 0.35 + n * 0.06, 0.4) }}>
                    {word}
                  </div>
                )
              })}
            </div>
          ) : null}

          {/* the result, posted on the task */}
          {unfold > 0 ? (
            <div style={{ position: "absolute", left: P.left, top: P.top, width: P.w, height: P.h, borderRadius: 16, background: mix(c.card, c.accent, 0.07), overflow: "hidden", clipPath: `inset(0 0 ${((1 - unfold) * P.h).toFixed(1)}px 0)` }}>
              <div style={{ position: "absolute", left: 0, top: 0, width: 8, height: P.h, background: c.accent }} />
              <div style={{ position: "absolute", left: L.cols[0], top: 16 }}>
                <Label c={c} size={LB} colour={c.accent}>Result from BRU</Label>
              </div>
              {["Lead research", "Draft follow-up email"].map((head, n) => {
                const p = appear(t, result + 0.3 + n * 0.15, 0.5)
                const hover = n === 0 ? reviewed * (1 - tween(t, [press - 0.2, press], [0, 1])) : 0
                return (
                  <div key={head} style={{ position: "absolute", left: L.cols[n], top: L.colTop }}>
                    <div style={{ ...text(UI, ink, 600), opacity: p, transform: `translate3d(${((1 - p) * 24).toFixed(1)}px, 0, 0)` }}>{head}</div>
                    {L.lines[n].map((words, k) => {
                      const q = appear(t, result + 0.5 + n * 0.15 + k * 0.1, 0.45)
                      return (
                        <div key={words} style={{ position: "absolute", left: 0, top: L.lineTop - L.colTop + k * L.lineGap, ...text(LB, k === L.lines[n].length - 1 ? ink : muted), clipPath: `inset(0 ${((1 - q) * 100).toFixed(1)}% 0 0)` }}>
                          {words}
                        </div>
                      )
                    })}
                    <div style={{ position: "absolute", left: -14, top: -10, width: tall ? 380 : 350, height: L.lineTop - L.colTop + L.lines[n].length * L.lineGap + 22, borderRadius: 12, border: `3px solid ${alpha(c.accent, 0.55)}`, opacity: hover }} />
                  </div>
                )
              })}
              <div style={{ position: "absolute", left: L.button.left, top: L.button.top, width: L.button.w, height: L.button.h, borderRadius: 14, background: c.accent, display: "grid", placeItems: "center", transform: `scale(${(appear(t, result + 0.7, 0.5) * (1 - 0.04 * pushed)).toFixed(4)})`, transformOrigin: "50% 50%" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, ...text(UI, c.card, 600) }}>
                  {done > 0.5 ? <PiCheck size={UI} /> : null}
                  {done > 0.5 ? "Approved" : "Approve"}
                </div>
              </div>
              <div style={{ position: "absolute", left: L.notify.left, top: L.notify.top, display: "flex", alignItems: "center", gap: tall ? 26 : 30, whiteSpace: "nowrap" }}>
                {L.notify.label ? (
                  <div style={{ opacity: appear(t, approve + 0.4, 0.4) }}>
                    <Label c={c} size={LB} colour={muted}>Notified</Label>
                  </div>
                ) : null}
                {(
                  [
                    [PiChatCircle, "DM"],
                    [PiEnvelopeSimple, "Email"],
                    [PiTelegramLogo, "Telegram"],
                  ] as const
                ).map(([Icon, word], k) => {
                  const p = settle(t, approve + 0.45 + k * 0.15, 14)
                  return (
                    <div key={word} style={{ display: "flex", alignItems: "center", gap: 8, ...text(LB, ink, 500), opacity: Math.min(1, p * 1.6), transform: `translate3d(${((1 - p) * -30).toFixed(1)}px, 0, 0)` }}>
                      <Icon size={LB + 4} color={c.accent} /> {word}
                    </div>
                  )
                })}
              </div>
            </div>
          ) : null}
        </div>

        {/* the motif grows out of the card into the approval block, ticks on the ding, and returns */}
        {blockP > 0.002 && !landed ? (
          <div style={{ ...morph(blockP, boxShape, blockShape), boxShadow: `0 24px 60px ${alpha(c.accent, 0.22 * blockP)}` }}>
            <svg width="100%" height="100%" viewBox="0 0 100 100" style={{ position: "absolute", left: 0, top: 0 }}>
              <path d="M27 52 L44 68 L74 35" fill="none" stroke={c.card} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - tick} opacity={tick > 0 ? 1 : 0} />
            </svg>
          </div>
        ) : null}

        {/* the assignee menu, and BRU's marker docking in the field */}
        {menu > 0 ? (
          <div style={{ position: "absolute", left: R.x + A.seatX - 20, top: R.y + A.seatTop + 70, width: 420, height: 92, background: c.card, borderRadius: 16, border: `2px solid ${c.line}`, boxShadow: `0 16px 40px ${alpha(c.text, 0.12)}`, clipPath: `inset(0 0 ${((1 - menu) * 92).toFixed(1)}px 0 round 16px)` }}>
            <div style={{ position: "absolute", left: 92, top: 22, display: "flex", alignItems: "baseline", gap: 14, whiteSpace: "nowrap" }}>
              <span style={text(UI, ink, 700)}>BRU</span>
              <span style={text(LB, muted)}>AI teammate</span>
            </div>
          </div>
        ) : null}
        {menu > 0 || dock > 0 ? <div style={{ ...morph(dock, optCircle, seat), opacity: (dock > 0 ? 1 : menu) * (1 - shrink) }} /> : null}

        {/* the pointer */}
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: 1 - tween(t, [approve + 0.6, approve + 0.9], [0, 1], "in") }}>
          <Cursor
            t={t}
            size={tall ? 44 : 40}
            stops={[
              { at: -0.45, x: L.start.x + 290, y: L.start.y + 300 },
              { at: click, x: L.start.x + A.seatX + 30, y: L.start.y + A.seatTop + 30, click: true },
              { at: pick, x: K.x + A.seatX + 34, y: K.y + A.seatTop + 120, click: true },
              { at: pick + 0.9, x: K.x + K.w - 120, y: K.y + L.brief.top + L.brief.h + 40 },
              { at: review, x: K.x + P.left + L.cols[0] + 240, y: K.y + P.top + L.lineTop + 20 },
              { at: press, x: K.x + P.left + L.button.left + L.button.w * 0.62, y: K.y + P.top + L.button.top + L.button.h * 0.62, click: true },
              { at: press + 0.8, x: K.x + P.left + L.button.left + L.button.w * 0.62 - 80, y: K.y + P.top + L.button.top + L.button.h + 110 },
            ]}
          />
        </div>
      </div>
    </>
  )
}
