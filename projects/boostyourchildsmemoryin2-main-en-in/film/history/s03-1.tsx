import React from "react"
import { PiBookOpen, PiMusicNotes, PiSoccerBall } from "react-icons/pi"

import { appear, between, Camera, Label, mix, onBeat, settle, tween, when, type SceneProps } from "../../src/kit"
import { Dot, lerp, Lines, R0, SKY, SUN } from "./shared"

/* the day, block by block: study, play, study, activities, study, play */
const KINDS = ["study", "play", "study", "acts", "study", "play"] as const

/**
 * s03, "Study and play".
 *
 * The motif is the memory dot, at the centre where s02 closed. It rolls to one end of a thick day track and the
 * track draws out behind it from a book: at first it is all study, three long sky-blue blocks. As the voice says
 * "balance study and play" the study blocks give up room and sunny play blocks and an activities block grow in
 * between them. The dot rolls the whole day, turns into a football at the far end and drops into the goal. The
 * track rolls up, and the ball, a dot again, comes back to the centre alone.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look

  /* the moments of the scene */
  const go = 0.2
  const draw = 0.6
  const roll = 1.2
  const fun = when(voice, "make learning fun", 3.0)
  const balance = when(voice, "balance study", 5.0)
  const play = when(voice, "and play", 5.8)
  const acts = when(voice, "extracurricular", 7.4)
  const ball = on(8.1)
  const shoot = on(8.75)
  const leave = seconds - 0.8
  const gone = seconds - 0.3

  /* one layout for each stage: the track runs across the wide stage and down the tall one */
  const L = tall
    ? { m0: 720, m1: 1600, c0: 220, c1: 1010, r: 58, rail: 140, gap: 16, book: { x: 615, y: 640 }, goal: { left: 220, top: 1650, width: 790, height: 280 }, head: { left: 70, top: 320, size: 80 }, label: { left: 70, top: 260 }, lines: [["Use memory techniques", "in studies"], ["Make learning fun"], [<>Balance study, <span key="p" style={{ color: c.accent }}>play</span></>, "and activities"]] }
    : { m0: 330, m1: 1530, c0: 470, c1: 820, r: 62, rail: 470 - 62 - 8, gap: 18, book: { x: 220, y: 645 }, goal: { left: 1580, top: 430, width: 230, height: 440 }, head: { left: 110, top: 150, size: 88 }, label: { left: 110, top: 96 }, lines: [["Use memory techniques in studies"], ["Make learning fun"], [<>Balance study, <span key="p" style={{ color: c.accent }}>play</span> and activities</>]] }
  const along = (m: number) => (tall ? { x: L.rail, y: m } : { x: m, y: L.rail })

  /* the blocks, sized from their weights, so the day re-divides itself */
  const weight = (k: (typeof KINDS)[number]) =>
    k === "study" ? 1 - 0.38 * tween(t, [play, play + 0.9], [0, 1], "inOut") : k === "play" ? settle(t, play, 9) * 0.75 : settle(t, acts, 9) * 1.0
  const ws = KINDS.map(weight)
  const total = ws.reduce((a, b) => a + b, 0)
  const span = L.m1 - L.m0
  const shown = ws.filter((w) => w > 0.02).length
  const room = span - L.gap * (shown - 1)
  let cursor = L.m0
  const blocks = KINDS.map((k, i) => {
    const len = (ws[i] / total) * room
    const at = cursor
    cursor += len + (ws[i] > 0.02 ? L.gap : 0)
    return { k, at, len }
  })
  const reveal = tween(t, [draw, draw + 1.0], [0, 1], "out") * (1 - tween(t, [leave, gone - 0.05], [0, 1], "in"))

  /* the dot: to the start, along the day, into the goal, back to the centre */
  const start = along(L.m0 - (tall ? 0 : 0))
  const getThere = settle(t, go, 10)
  const u = tween(t, [roll, fun + 0.4], [0, 0.42], "inOut") + tween(t, [balance, ball + 0.3], [0, 0.58], "inOut")
  const onTrack = along(L.m0 + u * span)
  const goalAt = { x: L.goal.left + L.goal.width / 2, y: L.goal.top + L.goal.height / 2 }
  const kick = tween(t, [shoot, shoot + 0.6], [0, 1], "inOut")
  const lift = Math.sin(kick * Math.PI) * 120
  const end = tween(t, [leave, gone], [0, 1], "inOut")
  const px = lerp(lerp(lerp(W / 2, start.x, getThere), onTrack.x, t > roll ? 1 : 0), goalAt.x, kick)
  const py = lerp(lerp(lerp(H / 2, start.y, getThere), onTrack.y, t > roll ? 1 : 0), goalAt.y, kick) - (tall ? 0 : lift)
  const pxT = tall ? px + lift * 0.6 : px
  /* the centre of the stage as seen through the camera at its last position, so the dot lands exactly there */
  const home = tall ? { x: W / 2, y: H * 0.6 + (H / 2 - H * 0.6) / 1.04, k: 1.04 } : { x: W / 2 + 0.009 * W, y: H / 2, k: 1.018 }
  const x = lerp(pxT, home.x, end)
  const y = lerp(py, home.y, end)
  const r = lerp(L.r, R0 / home.k, end) * appear(t, 0, 0.3)
  const patches = tween(t, [ball, ball + 0.5], [0, 1], "out") * (1 - end)
  const turn = ((u * span) / L.r) * (180 / Math.PI) + kick * 300

  const fill = { study: SKY, play: SUN, acts: mix(c.text, c.bg, 0.2) }
  const ink = { study: c.text, play: c.text, acts: c.bg }
  const names = { study: "Study", play: "Play", acts: "Activities" }
  const icons = { study: PiBookOpen, play: PiSoccerBall, acts: PiMusicNotes }
  const head = [between(t, 0.4, fun), between(t, fun + 0.1, balance), between(t, balance + 0.1, leave + 0.2)]

  return (
    <>
      <div style={{ position: "absolute", ...L.label, opacity: between(t, 0.3, balance, 0.5) }}>
        <Label c={c} size={tall ? 28 : 24}>Learn how to</Label>
      </div>
      {L.lines.map((lines, h) => (
        <Lines key={h} c={c} left={L.head.left} top={L.head.top} size={L.head.size} p={(n) => Math.min(head[h], tween(t, [[0.4, fun + 0.1, balance + 0.1][h] + n * 0.15, [0.4, fun + 0.1, balance + 0.1][h] + n * 0.15 + 0.6], [0, 1], "out"))} lines={lines} />
      ))}

      <Camera t={t} seconds={seconds} W={W} H={H} move={tall ? "push" : "left"} amount={tall ? 0.04 : 0.018} from={draw} to={leave} origin="50% 60%">
        {blocks.map((b, i) => {
          if (b.len < 2) return null
          const cut = Math.max(0, Math.min(b.len, L.m0 + reveal * span - b.at))
          if (cut <= 0) return null
          const Icon = icons[b.k]
          const box = tall ? { left: L.c0, top: b.at, width: L.c1 - L.c0, height: cut } : { left: b.at, top: L.c0, width: cut, height: L.c1 - L.c0 }
          const roomy = tall ? b.len > 110 : b.len > names[b.k].length * 19 + 56
          return (
            <div key={i} style={{ position: "absolute", ...box, borderRadius: 26, background: fill[b.k], overflow: "hidden" }}>
              <div style={{ position: "absolute", left: tall ? 44 : 26, top: tall ? Math.max(0, b.len / 2 - 28) : 28, display: "flex", flexDirection: tall ? "row" : "column", alignItems: tall ? "center" : "flex-start", gap: 14, color: ink[b.k], opacity: roomy ? appear(t, draw + 0.6 + i * 0.1, 0.4) : 0, whiteSpace: "nowrap" }}>
                <Icon size={tall ? 44 : 40} />
                <span style={{ fontFamily: look.text, fontSize: tall ? 40 : 36, fontWeight: 500 }}>{names[b.k]}</span>
              </div>
            </div>
          )
        })}

        <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {(() => {
            const p = tween(t, [draw, draw + 0.6], [0, 1], "out") * (1 - tween(t, [leave, gone - 0.1], [0, 1], "in"))
            const b = L.book
            return (
              <g transform={`translate(${b.x} ${b.y}) scale(${p})`}>
                <path d="M 0 -40 Q -50 -70 -104 -56 L -104 70 Q -50 56 0 84 Z" fill={SKY} stroke={c.text} strokeWidth={8} strokeLinejoin="round" />
                <path d="M 0 -40 Q 50 -70 104 -56 L 104 70 Q 50 56 0 84 Z" fill={SUN} stroke={c.text} strokeWidth={8} strokeLinejoin="round" />
              </g>
            )
          })()}
          {(() => {
            const p = tween(t, [draw + 0.7, draw + 1.5], [0, 1], "out") * (1 - tween(t, [leave, gone - 0.1], [0, 1], "in"))
            const g = L.goal
            const frame = tall ? `M ${g.left} ${g.top + g.height} L ${g.left} ${g.top} L ${g.left + g.width} ${g.top} L ${g.left + g.width} ${g.top + g.height}` : `M ${g.left} ${g.top} L ${g.left + g.width} ${g.top} L ${g.left + g.width} ${g.top + g.height} L ${g.left} ${g.top + g.height}`
            const net = Array.from({ length: 7 }, (_, i) => i + 1)
            return (
              <g opacity={p > 0 ? 1 : 0}>
                {net.map((i) => {
                  const f = i / 8
                  return tall ? (
                    <g key={i}>
                      <line x1={g.left + g.width * f} y1={g.top} x2={g.left + g.width * f} y2={g.top + g.height * p} stroke={c.text} strokeOpacity={0.3} strokeWidth={4} />
                      {i < 4 ? <line x1={g.left} y1={g.top + g.height * (i / 4)} x2={g.left + g.width * p} y2={g.top + g.height * (i / 4)} stroke={c.text} strokeOpacity={0.3} strokeWidth={4} /> : null}
                    </g>
                  ) : (
                    <g key={i}>
                      <line x1={g.left} y1={g.top + g.height * f} x2={g.left + g.width * p} y2={g.top + g.height * f} stroke={c.text} strokeOpacity={0.3} strokeWidth={4} />
                      {i < 4 ? <line x1={g.left + g.width * (i / 4)} y1={g.top} x2={g.left + g.width * (i / 4)} y2={g.top + g.height * p} stroke={c.text} strokeOpacity={0.3} strokeWidth={4} /> : null}
                    </g>
                  )
                })}
                <path d={frame} fill="none" stroke={c.text} strokeWidth={16} strokeLinejoin="round" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
              </g>
            )
          })()}
        </svg>

        <Dot x={x} y={y} r={r} colour={c.accent}>
          <svg width={2 * r} height={2 * r} viewBox="-50 -50 100 100" style={{ position: "absolute", left: 0, top: 0, transform: `rotate(${turn.toFixed(1)}deg)`, opacity: patches }}>
            <path d="M 0 -17 L 16 -5 L 10 14 L -10 14 L -16 -5 Z" fill={c.text} />
            {[0, 72, 144, 216, 288].map((a) => (
              <g key={a} transform={`rotate(${a})`}>
                <path d="M -9 -50 L 9 -50 L 13 -38 L 0 -30 L -13 -38 Z" fill={c.text} />
                <line x1={0} y1={-17} x2={0} y2={-30} stroke={c.text} strokeWidth={3} />
              </g>
            ))}
          </svg>
          <div style={{ position: "absolute", left: r * 0.45, top: r * 0.3, width: r * 0.32, height: r * 0.32, borderRadius: r, background: c.bg, opacity: 0.9 * (1 - patches) * (t > roll ? 1 : 0), transform: `rotate(${turn.toFixed(1)}deg)`, transformOrigin: `${(r * 0.55).toFixed(1)}px ${(r * 0.7).toFixed(1)}px` }} />
        </Dot>
      </Camera>
    </>
  )
}
