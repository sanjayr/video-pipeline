import React from "react"
import { PiMicrophoneLight } from "react-icons/pi"

import { appear, between, Camera, Label, mix, onBeat, Rise, settle, tween, when, type SceneProps } from "../../src/kit"

/* the spoken task, and Brew's skills: four of them are picked; what comes back on the screen beside it */
const TASK = "Find the launch video, read Asha's message, add the todo and mail the team"
const SKILLS = [
  { name: "Find the video", picked: true },
  { name: "Run payroll", picked: false },
  { name: "Read the message", picked: true },
  { name: "Check GST input credit", picked: false },
  { name: "Add the todo", picked: true },
  { name: "Send the mail", picked: true },
]
const RESULTS = ["Launch video found", "Asha's message read", "Todo added", "Mail sent to the team"]
const STAGES = [
  { mark: "01 Talk", title: "Talk to Brew" },
  { mark: "02 Skills", title: "Brew picks the skills" },
  { mark: "03 Result", title: "You get the result" },
]

type Sh = { x: number; y: number; w: number; h: number; r: number }

/**
 * s02, "Meet Brew" (minimal look, 10.5 seconds).
 *
 * The motif is the saffron block s01 left in the middle. Brew's screen is already open around it, with a second screen
 * beside it; the block widens straight into the voice bar, then on "describe a task" shrinks into a live waveform that
 * listens while the spoken words appear. When the voice stops it gathers into the microphone end, then hops down Brew's
 * skills, landing on the four it picks. On "sends you the result" it becomes the solid edge of the results on the
 * screen beside Brew; at the end both screens fold away and the block is left alone on the ground, for s03 to stretch.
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
  const talkFrom = describe + 0.7
  const talkTo = Math.max(talkFrom + 1.6, when(voice, "plain language", 3.7) + 0.6)
  const pick = Math.max(talkTo + 0.55, when(voice, "picks the right skills", 5.0))
  const send = pick - 0.35
  const picks = [0, 1, 2, 3].map((n) => pick + 0.25 + n * 0.45)
  const result = Math.max(picks[3] + 0.55, when(voice, "sends you the result", 7.6))
  const leave = seconds - 0.9
  const stageAt = [describe, pick, result]

  /* two type sizes: M for the headline and the stage names, S for everything else */
  const M = 72
  const S = 30

  /* one layout for each stage: Brew's screen, and the result screen beside it (below it, rising, on the tall stage) */
  const L = tall
    ? {
        start: { x: W / 2 - 90, y: H / 2 - 90, w: 180, h: 180, r: 43 },
        head: { left: 70, top: 250 },
        screen: { left: 70, top: 384, w: 940, h: 820 },
        pad: 40,
        header: 414,
        rule: 474,
        title: 504,
        bar: { left: 110, top: 616, w: 860, h: 190, pad: 34, send: 72 },
        skills: { label: 850, top: 912, row: 80, colW: 440, cols: 2, left: 110, box: 32 },
        res: { left: 70, w: 940, idle: 1330, top: 836, h: H - 836 + 60, label: 28, rule: 0, title: 72, rows: 186, step: 58, idleText: false },
        end: { x: W / 2 - 170, y: H / 2 - 100, w: 340, h: 200, r: 30 },
      }
    : {
        start: { x: W / 2 - 80, y: H / 2 - 80, w: 160, h: 160, r: 38 },
        head: { left: 110, top: 100 },
        screen: { left: 110, top: 216, w: 1080, h: 700 },
        pad: 56,
        header: 246,
        rule: 306,
        title: 334,
        bar: { left: 166, top: 446, w: 968, h: 140, pad: 40, send: 76 },
        skills: { label: 614, top: 676, row: 84, colW: 480, cols: 2, left: 166, box: 32 },
        res: { left: 1230, w: 580, idle: 216, top: 216, h: 700, label: 30, rule: 90, title: 118, rows: 262, step: 82, idleText: true },
        end: { x: W / 2 - 200, y: H / 2 - 120, w: 400, h: 240, r: 34 },
      }
  const B = L.bar
  const K = L.skills
  const C = L.screen
  const R = L.res

  /* the screens: already open, large, when the scene begins; they fold up at the end */
  const opened = Math.min(tween(t, [0.05, 0.75], [0, 1], "out"), tween(t, [leave, leave + 0.45], [1, 0], "in"))
  const visibleBottom = C.top + (H - C.top + 80) * opened

  /* the voice bar: the waveform listens while the words appear */
  const textLeft = B.left + B.pad
  const waveW = 118
  const waveH = 64
  const waveSh: Sh = { x: textLeft, y: B.top + (B.h - waveH) / 2, w: waveW, h: waveH, r: 10 }
  const wordsLeft = textLeft + waveW + 28
  const sendX = B.left + B.w - B.pad / 2 - B.send
  const sendY = B.top + (B.h - B.send) / 2
  const wordsW = sendX - 24 - wordsLeft
  const field = tween(t, [describe, describe + 0.45], [0, 1], "out")
  const words = TASK.split(" ")
  const wordIn = (n: number) => tween(t, [talkFrom + (n / words.length) * (talkTo - talkFrom), talkFrom + (n / words.length) * (talkTo - talkFrom) + 0.3], [0, 1], "out")
  const speaking = Math.min(tween(t, [talkFrom - 0.1, talkFrom + 0.15], [0, 1], "out"), tween(t, [talkTo, talkTo + 0.3], [1, 0], "in"))
  const listening = settle(t, describe + 0.05, 13) * (t < send ? 1 : 1 - tween(t, [send - 0.02, send + 0.18], [0, 1], "out"))
  const bars = Array.from({ length: 7 }, (_, n) => {
    const swing = Math.abs(Math.sin(t * 9.3 + n * 1.31)) * (0.55 + 0.45 * Math.abs(Math.sin(t * 3.7 + n * 0.83)))
    return 14 + (waveH - 14) * (0.12 + 0.88 * speaking * swing)
  })

  /* the skills */
  const cell = (n: number) => ({ x: K.left + (n % K.cols) * K.colW, y: K.top + Math.floor(n / K.cols) * K.row })
  const pickedRows = SKILLS.map((s, n) => (s.picked ? n : -1)).filter((n) => n >= 0)
  const skillIn = (n: number) => tween(t, [send + 0.15 + n * 0.07, send + 0.7 + n * 0.07], [0, 1], "out") * (tall ? tween(t, [result - 0.2, result + 0.15], [1, 0], "in") : 1)

  /* the result screen: beside Brew on the wide stage; rising from below on the tall one */
  const rise = settle(t, result - 0.15, 12)
  const resTop = lerp(R.idle, R.top, rise)
  const resIn = (n: number) => between(t, result + 0.3 + n * 0.14, leave + 0.3, 0.55, 0.25)
  const filled = tween(t, [result + 0.1, result + 0.65], [0, 1], "out")
  const resLeft = R.left + L.pad + 40

  /* the motif: block, voice bar, waveform, microphone end, the four picks, the results' edge, a block again */
  const barSh: Sh = { x: B.left, y: B.top, w: B.w, h: B.h, r: 22 }
  const endSh: Sh = { x: sendX, y: sendY, w: B.send, h: B.send, r: B.send * 0.24 }
  const markSh = (n: number): Sh => {
    const g = cell(pickedRows[n])
    const s = K.box + 12
    return { x: g.x - 6, y: g.y + (S * 1.25 - s) / 2, w: s, h: s, r: s * 0.24 }
  }
  const edgeSh: Sh = { x: R.left + L.pad, y: R.top + R.rows - 6, w: 18, h: R.step * 3 + 48, r: 9 }
  let m: Sh = L.start
  m = toward(m, barSh, settle(t, widen, 11))
  m = toward(m, waveSh, settle(t, describe + 0.05, 13))
  m = toward(m, endSh, settle(t, send, 14))
  picks.forEach((at, n) => (m = toward(m, markSh(n), settle(t, at - 0.12, 16))))
  m = toward(m, edgeSh, settle(t, result, 12))
  m = toward(m, L.end, settle(t, leave + 0.28, 15))
  const born = appear(t, 0, 0.3)
  const mic = tween(t, [send + 0.1, send + 0.3], [0, 1], "out") * tween(t, [picks[0] - 0.2, picks[0]], [1, 0], "in")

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
        {/* the two screens and everything on them, folding from their top edge */}
        {opened > 0 ? (
          <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, clipPath: `inset(0 0 ${Math.max(0, H - visibleBottom).toFixed(1)}px 0)` }}>
            <div style={{ position: "absolute", left: C.left, top: C.top, width: C.w, height: C.h, background: c.card, border: `2px solid ${c.line}`, borderRadius: 26 }} />

            {/* header: Brew's name, and the screen's three stages */}
            <div style={{ position: "absolute", left: C.left + L.pad, top: L.header, opacity: appear(t, 0.5, 0.5) }}>
              <Label c={c} size={S} colour={teal}>Brew · AI worker</Label>
            </div>
            <div style={{ position: "absolute", right: W - (C.left + C.w - L.pad), top: L.header, display: "flex", gap: tall ? 28 : 40 }}>
              {STAGES.map((s, n) => (
                <div key={s.mark} style={{ opacity: appear(t, 0.8 + n * 0.12, 0.5) }}>
                  <Label c={c} size={S} colour={stageNow === n ? teal : quiet}>{s.mark.slice(0, 2)}</Label>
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

            {/* the voice field: pale, left behind as the saffron shrinks into the waveform */}
            <div style={{ position: "absolute", left: B.left, top: B.top, width: B.w, height: B.h, borderRadius: 22, background: pale, border: `2px solid ${c.line}`, opacity: field }} />
            <div style={{ position: "absolute", left: wordsLeft, top: B.top, width: wordsW, height: B.h, display: "flex", alignItems: "center", opacity: field }}>
              {t < talkFrom + 0.2 ? (
                <span style={{ ...text, whiteSpace: "normal", color: quiet, opacity: 1 - tween(t, [talkFrom - 0.1, talkFrom + 0.2], [0, 1], "in") }}>Talk to Brew like a friend who does things</span>
              ) : (
                <span style={{ ...text, whiteSpace: "normal" }}>
                  {words.map((w, n) => {
                    const p = wordIn(n)
                    return (
                      <span key={n} style={{ display: "inline-block", marginRight: "0.28em", opacity: p, transform: `translate3d(0, ${((1 - p) * 12).toFixed(2)}px, 0)` }}>
                        {w}
                      </span>
                    )
                  })}
                </span>
              )}
            </div>
            {/* the waveform's trace, left quiet in the field once the voice has been heard */}
            <div style={{ position: "absolute", left: waveSh.x, top: waveSh.y, width: waveW, height: waveH, display: "flex", alignItems: "center", justifyContent: "space-between", opacity: tween(t, [send + 0.05, send + 0.4], [0, 1], "out") }}>
              {[20, 34, 50, 28, 44, 24, 16].map((h, n) => (
                <div key={n} style={{ width: 10, height: h, borderRadius: 5, background: mix(c.card, teal, 0.3) }} />
              ))}
            </div>
            {/* the microphone end: an outline until the block gathers onto it */}
            <div style={{ position: "absolute", left: sendX, top: sendY, width: B.send, height: B.send, boxSizing: "border-box", borderRadius: B.send * 0.24, border: `2px solid ${mix(c.card, teal, 0.35)}`, display: "grid", placeItems: "center", color: teal, fontSize: B.send * 0.5, opacity: field * tween(t, [send + 0.1, send + 0.3], [1, 0], "in") }}>
              <PiMicrophoneLight />
            </div>

            {/* Brew's skills */}
            <div style={{ position: "absolute", left: K.left, top: K.label, opacity: skillIn(0) }}>
              <Label c={c} size={S} colour={quiet}>Skills · 50+</Label>
            </div>
            {SKILLS.map((s, n) => {
              const g = cell(n)
              const p = skillIn(n + 1)
              const k = pickedRows.indexOf(n)
              const done = k >= 0 ? tween(t, [picks[k] + 0.35, picks[k] + 0.6], [0, 1], "out") : 0
              const dim = k < 0 ? tween(t, [picks[3], picks[3] + 0.4], [0, 1], "inOut") : 0
              return (
                <div key={s.name} style={{ position: "absolute", left: g.x, top: g.y, display: "flex", alignItems: "center", gap: 18, opacity: p, transform: `translate3d(0, ${((1 - p) * 16).toFixed(2)}px, 0)` }}>
                  <svg width={K.box} height={K.box} viewBox="0 0 30 30">
                    <rect x={1.5} y={1.5} width={27} height={27} rx={7} fill={done > 0 ? mix(c.card, teal, done) : "none"} stroke={mix(c.card, teal, 0.35 + 0.65 * done)} strokeWidth={2.5} />
                    <path d="M8 15.5 L13 20.5 L22 10" fill="none" stroke={c.card} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - done} opacity={done > 0 ? 1 : 0} />
                  </svg>
                  <span style={{ ...text, color: mix(teal, c.card, 0.6 * dim) }}>{s.name}</span>
                </div>
              )
            })}

            {/* the result screen beside Brew: quiet until the result comes back, then its rows tick in */}
            <div style={{ position: "absolute", left: R.left, top: resTop, width: R.w, height: R.h }}>
              <div style={{ position: "absolute", inset: 0, background: c.card, border: `2px solid ${c.line}`, borderRadius: 26 }} />
              {R.idleText || filled > 0 ? (
                <div style={{ position: "absolute", left: L.pad, top: R.label, opacity: tall ? filled : appear(t, 0.7, 0.5) }}>
                  <Label c={c} size={S} colour={filled > 0.5 ? teal : quiet}>Screen · result</Label>
                </div>
              ) : null}
              {R.rule ? <div style={{ position: "absolute", left: L.pad, top: R.rule, width: R.w - L.pad * 2, height: 2, background: c.line, transform: `scaleX(${tween(t, [0.7, 1.4], [0, 1], "out")})`, transformOrigin: "0 0" }} /> : null}
              {R.idleText ? (
                <div style={{ position: "absolute", left: L.pad, top: R.title + 22, ...text, color: quiet }}>
                  <Rise p={between(t, 1.1, result - 0.05, 0.6, 0.25)}>Waiting for your words</Rise>
                </div>
              ) : null}
              <div style={{ position: "absolute", left: L.pad, top: R.title, fontFamily: look.display, fontSize: M, fontWeight: 500, letterSpacing: look.tracking, lineHeight: 1.1, whiteSpace: "nowrap", color: teal }}>
                <Rise p={resIn(0)}>All done</Rise>
              </div>
            </div>
            {RESULTS.map((r, i) => {
              const p = resIn(1 + i)
              return (
                <div key={r} style={{ position: "absolute", left: resLeft, top: resTop + R.rows + i * R.step, display: "flex", alignItems: "center", gap: 18 }}>
                  <svg width={K.box} height={K.box} viewBox="0 0 30 30" style={{ opacity: p }}>
                    <circle cx={15} cy={15} r={13.5} fill={teal} />
                    <path d="M8.5 15.5 L13 20 L21.5 10.5" fill="none" stroke={c.card} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
                  </svg>
                  <div style={text}>
                    <Rise p={p}>{r}</Rise>
                  </div>
                </div>
              )
            })}
          </div>
        ) : null}

        {/* the motif: a block, or the waveform while Brew listens */}
        <div style={{ position: "absolute", left: m.x, top: m.y, width: m.w, height: m.h, transform: `scale(${born.toFixed(4)})` }}>
          <div style={{ position: "absolute", inset: 0, borderRadius: m.r, background: c.accent, opacity: 1 - listening }} />
          {listening > 0 ? (
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "space-between", opacity: listening }}>
              {bars.map((h, n) => (
                <div key={n} style={{ width: 10, height: h, borderRadius: 5, background: c.accent }} />
              ))}
            </div>
          ) : null}
          {mic > 0 ? (
            <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: ink, fontSize: B.send * 0.5, opacity: mic }}>
              <PiMicrophoneLight />
            </div>
          ) : null}
        </div>
      </Camera>
    </>
  )
}
