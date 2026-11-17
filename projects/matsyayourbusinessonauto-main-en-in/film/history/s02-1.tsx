import React from "react"
import { PiArrowUpLight } from "react-icons/pi"

import { alpha, appear, between, Camera, Cursor, Label, mix, onBeat, Rise, settle, tween, when, type SceneProps } from "../../src/kit"

/* the plain-language task, and Brew's skills: three of them are picked */
const TASK = "Match expenses to bills, send me a summary"
const SKILLS = [
  { name: "Read bank statements", picked: true },
  { name: "Run payroll", picked: false },
  { name: "Match invoices to bills", picked: true },
  { name: "Check GST input credit", picked: false },
  { name: "Flag unusual spends", picked: false },
  { name: "Write the summary", picked: true },
]
const STAGES = [
  { mark: "01 Task", title: "Describe the task" },
  { mark: "02 Skills", title: "Brew picks the skills" },
  { mark: "03 Result", title: "You get the result" },
]

type Sh = { x: number; y: number; w: number; h: number; r: number }

/**
 * s02, "Meet Brew" (minimal look, 10.5 seconds).
 *
 * The motif is the saffron block s01 left in the middle. Brew's screen is already open around it, large; the block
 * widens straight into the screen's task bar, then on "describe a task" drains into the cursor-width caret that types
 * the task (in teal on the pale field). A pointer sends it: the block hops to the send end, then down Brew's skills,
 * landing on the three it picks. On "sends you the result" it becomes the solid mark on the result card's edge; at the
 * end the screen folds away and the mark closes into a plain block, alone on the ground, for s03 to stretch.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look
  const lerp = (a: number, b: number, p: number) => a + (b - a) * p
  const toward = (a: Sh, b: Sh, p: number): Sh => ({ x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p), w: lerp(a.w, b.w, p), h: lerp(a.h, b.h, p), r: lerp(a.r, b.r, p) })
  const ink = c.bg
  const teal = c.text
  const quiet = mix(c.card, c.text, 0.42)
  const pale = mix(c.bg, c.text, 0.06)

  /* the moments of the scene */
  const head = when(voice, "At its heart", on(0.25))
  const widen = on(0.6)
  const describe = when(voice, "Describe a task", on(2.6))
  const typeFrom = describe + 0.7
  const typeTo = Math.max(typeFrom + 1.4, when(voice, "plain language", 3.7) + 0.5)
  const pick = Math.max(typeTo + 0.55, when(voice, "picks the right skills", 5.0))
  const send = pick - 0.35
  const picks = [0, 1, 2].map((n) => pick + 0.25 + n * 0.5)
  const result = Math.max(picks[2] + 0.55, when(voice, "sends you the result", 7.6))
  const leave = seconds - 0.9
  const stageAt = [describe, pick, result]

  /* two type sizes: M for the headline and the stage names, S for everything else */
  const M = 72
  const S = 30

  /* one layout for each stage */
  const L = tall
    ? {
        start: { x: W / 2 - 90, y: H / 2 - 90, w: 180, h: 180, r: 43 },
        head: { left: 70, top: 250 },
        screen: { left: 70, top: 384, w: 940, h: H - 384 + 60 },
        pad: 40,
        header: 414,
        rule: 474,
        title: 504,
        bar: { left: 110, top: 616, w: 860, h: 140, pad: 34, send: 72 },
        skills: { label: 960, top: 1024, row: 80, colW: 440, cols: 2, left: 110, box: 32 },
        res: { x: 110, y: 940, w: 860, h: 320 },
        resRows: "column" as const,
        end: { x: W / 2 - 170, y: H / 2 - 100, w: 340, h: 200, r: 30 },
        cursor: 56,
      }
    : {
        start: { x: W / 2 - 80, y: H / 2 - 80, w: 160, h: 160, r: 38 },
        head: { left: 110, top: 100 },
        screen: { left: 110, top: 216, w: 1700, h: 700 },
        pad: 56,
        header: 246,
        rule: 306,
        title: 334,
        bar: { left: 166, top: 446, w: 1588, h: 120, pad: 40, send: 76 },
        skills: { label: 614, top: 676, row: 84, colW: 530, cols: 3, left: 166, box: 32 },
        res: { x: 166, y: 614, w: 1588, h: 266 },
        resRows: "row" as const,
        end: { x: W / 2 - 200, y: H / 2 - 120, w: 400, h: 240, r: 34 },
        cursor: 52,
      }
  const B = L.bar
  const K = L.skills
  const C = L.screen
  const R = L.res

  /* the screen: already open, large, when the scene begins; it folds up at the end */
  const opened = Math.min(tween(t, [0.05, 0.75], [0, 1], "out"), tween(t, [leave, leave + 0.45], [1, 0], "in"))
  const visibleBottom = C.top + Math.min(C.h, H - C.top) * opened

  /* the task bar and the typing */
  const typed = tween(t, [typeFrom, typeTo], [0, 1], "linear")
  const shown = TASK.slice(0, Math.round(TASK.length * typed))
  const textLeft = B.left + B.pad
  const caretW = 14
  const caretH = Math.round(S * 1.35)
  const caretY = B.top + (B.h - caretH) / 2
  const caretSh: Sh = { x: textLeft, y: caretY, w: caretW, h: caretH, r: 4 }
  const typedEnd: Sh = { ...caretSh, x: textLeft + TASK.length * S * 0.49 + 4 }
  const sendX = B.left + B.w - B.pad / 2 - B.send
  const sendY = B.top + (B.h - B.send) / 2
  const field = tween(t, [describe, describe + 0.45], [0, 1], "out")
  const inlineCaret = t >= typeFrom && t < send

  /* the skills */
  const cell = (n: number) => ({ x: K.left + (n % K.cols) * K.colW, y: K.top + Math.floor(n / K.cols) * K.row })
  const pickedRows = SKILLS.map((s, n) => (s.picked ? n : -1)).filter((n) => n >= 0)
  const skillIn = (n: number) => tween(t, [send + 0.15 + n * 0.07, send + 0.7 + n * 0.07], [0, 1], "out")
  const skillsOut = tween(t, [result - 0.05, result + 0.3], [1, 0], "in")

  /* the motif: block, task bar, caret, send end, the three picks, the result card's edge, a block again */
  const barSh: Sh = { x: B.left, y: B.top, w: B.w, h: B.h, r: 22 }
  const endSh: Sh = { x: sendX, y: sendY, w: B.send, h: B.send, r: B.send * 0.24 }
  const markSh = (n: number): Sh => {
    const g = cell(pickedRows[n])
    const s = K.box + 12
    return { x: g.x - 6, y: g.y + (S * 1.25 - s) / 2, w: s, h: s, r: s * 0.24 }
  }
  const edgeSh: Sh = { x: R.x, y: R.y, w: 18, h: R.h, r: 9 }
  let m: Sh = L.start
  m = toward(m, barSh, settle(t, widen, 11))
  m = toward(m, caretSh, settle(t, describe + 0.05, 13))
  if (t >= send - 0.02) m = toward(typedEnd, endSh, tween(t, [send - 0.02, send + 0.3], [0, 1], "inOut"))
  picks.forEach((at, n) => (m = toward(m, markSh(n), settle(t, at - 0.12, 16))))
  m = toward(m, edgeSh, settle(t, result, 12))
  m = toward(m, L.end, settle(t, leave + 0.28, 15))
  const born = appear(t, 0, 0.3)
  const press = tween(t, [send + 0.32, send + 0.4], [0, 1], "out") * tween(t, [send + 0.4, send + 0.6], [1, 0], "inOut")

  /* the result card */
  const card = tween(t, [result + 0.1, result + 0.65], [0, 1], "out")
  const resIn = (n: number) => between(t, result + 0.3 + n * 0.14, leave + 0.3, 0.55, 0.25)
  const stageNow = t >= result ? 2 : t >= pick ? 1 : t >= describe ? 0 : -1

  const text: React.CSSProperties = { fontFamily: look.text, fontSize: S, lineHeight: 1.25, color: teal, whiteSpace: "nowrap" }

  return (
    <>
      {/* the headline; Brew's name in small capitals */}
      <div style={{ position: "absolute", left: L.head.left, top: L.head.top, fontFamily: look.display, fontSize: M, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.1, whiteSpace: "nowrap", color: teal }}>
        <Rise p={between(t, head, leave + 0.25, 0.6, 0.3)}>
          <span style={{ fontVariantCaps: "all-small-caps", letterSpacing: "0.05em" }}>Brew</span>, your AI worker
        </Rise>
      </div>

      <Camera t={t} seconds={seconds} W={W} H={H} from={describe} to={leave} amount={0.022} origin={tall ? "50% 40%" : "50% 55%"}>
        {/* the Brew screen and everything on it, folding from its top edge */}
        {opened > 0 ? (
          <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, clipPath: `inset(0 0 ${Math.max(0, H - visibleBottom).toFixed(1)}px 0)` }}>
            <div style={{ position: "absolute", left: C.left, top: C.top, width: C.w, height: C.h, background: c.card, border: `2px solid ${c.line}`, borderRadius: 26 }} />

            {/* header: Brew's name, and the screen's three stages */}
            <div style={{ position: "absolute", left: C.left + L.pad, top: L.header, opacity: appear(t, 0.5, 0.5) }}>
              <Label c={c} size={S} colour={teal}>Brew · AI worker</Label>
            </div>
            <div style={{ position: "absolute", right: W - (C.left + C.w - L.pad), top: L.header, display: "flex", gap: tall ? 28 : 48 }}>
              {STAGES.map((s, n) => (
                <div key={s.mark} style={{ opacity: appear(t, 0.8 + n * 0.12, 0.5) }}>
                  <Label c={c} size={S} colour={stageNow === n ? teal : quiet}>{tall ? s.mark.slice(0, 2) : s.mark}</Label>
                </div>
              ))}
            </div>
            <div style={{ position: "absolute", left: C.left + L.pad, top: L.rule, width: C.w - L.pad * 2, height: 2, background: c.line, transform: `scaleX(${tween(t, [0.6, 1.3], [0, 1], "out")})`, transformOrigin: "0 0" }} />

            {/* the stage's name, replaced in place as Brew moves on */}
            {STAGES.map((s, n) => (
              <div key={s.title} style={{ position: "absolute", left: C.left + L.pad, top: L.title, fontFamily: look.display, fontSize: M, fontWeight: 500, letterSpacing: look.tracking, lineHeight: 1.1, whiteSpace: "nowrap", color: teal }}>
                <Rise p={between(t, stageAt[n] + 0.05, n < 2 ? stageAt[n + 1] - 0.1 : leave + 0.3, 0.6, 0.3)}>{s.title}</Rise>
              </div>
            ))}

            {/* the task field: pale, left behind as the saffron drains into the caret */}
            <div style={{ position: "absolute", left: B.left, top: B.top, width: B.w, height: B.h, borderRadius: 22, background: pale, border: `2px solid ${c.line}`, opacity: field }} />
            <div style={{ position: "absolute", left: textLeft, top: B.top, width: B.w - B.pad * 2 - B.send - 20, height: B.h, display: "flex", alignItems: "center", ...text, opacity: field }}>
              <span>
                {inlineCaret || t >= send ? shown : null}
                {inlineCaret ? <span style={{ display: "inline-block", width: caretW, height: caretH, marginLeft: shown.length ? 4 : 0, verticalAlign: "middle", borderRadius: 4, background: c.accent }} /> : null}
                {t < typeFrom ? <span style={{ marginLeft: caretW + 10, color: quiet }}>Describe a task…</span> : null}
              </span>
            </div>
            {/* the send end: an outline until the block lands on it */}
            <div style={{ position: "absolute", left: sendX, top: sendY, width: B.send, height: B.send, boxSizing: "border-box", borderRadius: B.send * 0.24, border: `2px solid ${alpha(teal, 0.35)}`, display: "grid", placeItems: "center", color: teal, fontSize: B.send * 0.5, opacity: field * tween(t, [send + 0.3, send + 0.6], [1, 0], "in") }}>
              <PiArrowUpLight />
            </div>

            {/* Brew's skills */}
            <div style={{ position: "absolute", left: K.left, top: K.label, opacity: skillIn(0) * skillsOut }}>
              <Label c={c} size={S} colour={quiet}>Skills · 50+</Label>
            </div>
            {SKILLS.map((s, n) => {
              const g = cell(n)
              const p = skillIn(n + 1) * skillsOut
              const k = pickedRows.indexOf(n)
              const done = k >= 0 ? tween(t, [picks[k] + 0.35, picks[k] + 0.6], [0, 1], "out") : 0
              const dim = k < 0 ? tween(t, [picks[2], picks[2] + 0.4], [0, 1], "inOut") : 0
              return (
                <div key={s.name} style={{ position: "absolute", left: g.x, top: g.y, display: "flex", alignItems: "center", gap: 18, opacity: p, transform: `translate3d(0, ${((1 - p) * 16).toFixed(2)}px, 0)` }}>
                  <svg width={K.box} height={K.box} viewBox="0 0 30 30">
                    <rect x={1.5} y={1.5} width={27} height={27} rx={7} fill={done > 0 ? alpha(teal, done) : "none"} stroke={alpha(teal, 0.35 + 0.65 * done)} strokeWidth={2.5} />
                    <path d="M8 15.5 L13 20.5 L22 10" fill="none" stroke={c.card} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - done} opacity={done > 0 ? 1 : 0} />
                  </svg>
                  <span style={{ ...text, color: mix(teal, c.card, 0.6 * dim) }}>{s.name}</span>
                </div>
              )
            })}

            {/* the result: a white card with teal words, its edge marked by the block */}
            {card > 0 ? <div style={{ position: "absolute", left: R.x, top: R.y, width: R.w, height: R.h, borderRadius: 18, background: c.card, border: `2px solid ${c.line}`, clipPath: `inset(0 ${((1 - card) * R.w).toFixed(1)}px 0 0 round 18px)` }} /> : null}
            <div style={{ position: "absolute", left: R.x + 64, top: R.y + (tall ? 44 : 46) }}>
              <div style={{ opacity: resIn(0) }}>
                <Label c={c} size={S} colour={teal}>Result · sent to you</Label>
              </div>
              <div style={{ marginTop: tall ? 34 : 56, display: "flex", flexDirection: L.resRows, gap: tall ? 26 : 70 }}>
                {pickedRows.map((n, i) => {
                  const p = resIn(1 + i)
                  return (
                    <div key={n} style={{ display: "flex", alignItems: "center", gap: 18 }}>
                      <svg width={K.box} height={K.box} viewBox="0 0 30 30" style={{ opacity: p }}>
                        <circle cx={15} cy={15} r={13.5} fill={teal} />
                        <path d="M8.5 15.5 L13 20 L21.5 10.5" fill="none" stroke={c.card} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
                      </svg>
                      <div style={text}>
                        <Rise p={p}>{SKILLS[n].name}</Rise>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        ) : null}

        {/* the motif (hidden while it is the caret inside the typed line) */}
        {!inlineCaret ? (
          <div style={{ position: "absolute", left: m.x, top: m.y, width: m.w, height: m.h, borderRadius: m.r, background: c.accent, transform: `scale(${(born * (1 - 0.04 * press)).toFixed(4)})` }}>
            {t >= send && t < send + 0.55 ? (
              <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: ink, fontSize: B.send * 0.5, opacity: tween(t, [send + 0.15, send + 0.3], [0, 1], "out") }}>
                <PiArrowUpLight />
              </div>
            ) : null}
          </div>
        ) : null}

        <Cursor
          t={t}
          size={L.cursor}
          stops={[
            { at: send - 0.75, x: sendX + B.send * 0.6 + 160, y: sendY + B.send * 0.6 + 260 },
            { at: send + 0.32, x: sendX + B.send * 0.6, y: sendY + B.send * 0.6, click: true },
            { at: send + 1.0, x: sendX + B.send * 0.6 + 260, y: H + 120 },
          ]}
        />
      </Camera>
    </>
  )
}
