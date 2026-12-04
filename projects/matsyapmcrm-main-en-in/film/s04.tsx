import React from "react"
import { PiCalendarBlank, PiLockSimple } from "react-icons/pi"

import { alpha, appear, between, Camera, fitType, Label, mix, Rise, settle, tween, when, type SceneProps } from "../../src/kit"

/**
 * s04, "Team In Sync" (minimal look, 5.2 seconds): one workspace, taken apart and put together round the card.
 *
 * The motif is the task card with its accent box, taken up where s03 left it. On the rise the card glides to the
 * centre and a workspace opens round it ("Sales team", its roles). On "documents" three file sheets fan out from
 * behind the card to the left; on "decisions" a vote panel slides in at the right, its votes fill and it is decided.
 * On "one place" thick links draw from the card to each part and the camera leans in: one connected place. Then the
 * parts fold back behind the card, the workspace closes on it, and the card lifts forward alone with its assignee
 * field open and empty, for s05 to fill.
 */
type Rect = { x: number; y: number; w: number; h: number }
const mid = (a: number, b: number, p: number) => a + (b - a) * p
const lerp = (a: Rect, b: Rect, p: number): Rect => ({ x: mid(a.x, b.x, p), y: mid(a.y, b.y, p), w: mid(a.w, b.w, p), h: mid(a.h, b.h, p) })

export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const look = c.look
  const ink = c.cardText ?? c.text

  /* the moments of the scene */
  const rise = 0.1
  const docs = Math.min(1.6, Math.max(1.0, when(voice, "documents", 1.2)))
  const dec = Math.min(2.4, Math.max(docs + 0.7, when(voice, "decisions", 2.0)))
  const one = Math.min(seconds - 1.75, Math.max(dec + 1.1, when(voice, "one place", 3.4)))
  const lift = seconds - 0.95

  /* one layout for each stage */
  const L = tall
    ? {
        head: { left: 70, top: 250, measure: 940, most: 140 },
        F: { x: 70, y: 420, w: 940, h: 1560 },
        start: { x: 106, y: 840, w: 620, h: 150 },
        card: { x: 100, y: 1060, w: 880, h: 160 },
        lifted: { x: 70, y: 990, w: 940, h: 262 },
        sheet: { left: 100, top: 600, step: 60, drop: 14, k: 0.8 },
        panel: { left: 600, top: 580, k: 380 / 460 },
        labels: { docs: { left: 100, top: 524 }, dec: { left: 600, top: 524 } },
        links: [
          { x1: 300, y1: 960, x2: 300, y2: 1060 },
          { x1: 790, y1: 975, x2: 790, y2: 1060 },
        ],
        rows: [1290, 1410, 1530, 1650, 1770],
        origin: "50% 55%",
      }
    : {
        head: { left: 110, top: 96, measure: 1100, most: 112 },
        F: { x: 110, y: 250, w: 1700, h: 660 },
        start: { x: 736, y: 520, w: 560, h: 150 },
        card: { x: 680, y: 545, w: 560, h: 170 },
        lifted: { x: 610, y: 470, w: 700, h: 262 },
        sheet: { left: 160, top: 436, step: 70, drop: 12, k: 1 },
        panel: { left: 1320, top: 400, k: 1 },
        labels: { docs: { left: 160, top: 346 }, dec: { left: 1320, top: 346 } },
        links: [
          { x1: 606, y1: 630, x2: 680, y2: 630 },
          { x1: 1320, y1: 630, x2: 1240, y2: 630 },
        ],
        rows: [] as number[],
        origin: "50% 58%",
      }
  const F = L.F

  /* the card: glides in, holds at the centre, lifts forward at the end */
  const glide = settle(t, rise, 14)
  const up = tween(t, [lift, lift + 0.6], [0, 1], "inOut")
  const R = up > 0 ? lerp(L.card, L.lifted, up) : lerp(L.start, L.card, glide)
  const cx = L.card.x + L.card.w / 2
  const cy = L.card.y + L.card.h / 2

  /* the workspace opens round the card, and closes back onto it */
  const open = tween(t, [rise + 0.15, rise + 0.85], [0, 1], "inOut")
  const close = tween(t, [lift, lift + 0.45], [0, 1], "in")
  const shut = Math.max(1 - open, close)
  const inset = {
    top: (L.card.y - F.y) * shut,
    left: (L.card.x - F.x) * shut,
    right: (F.x + F.w - (L.card.x + L.card.w)) * shut,
    bottom: (F.y + F.h - (L.card.y + L.card.h)) * shut,
  }
  const back = tween(t, [lift - 0.05, lift + 0.35], [0, 1], "in")

  /* the parts */
  const sheets = [
    { name: "Brief.pdf", kind: "PDF", lines: [0.9, 0.7, 0.85, 0.6] },
    { name: "Proposal.docx", kind: "DOC", lines: [0.8, 0.95, 0.5, 0.75] },
    { name: "Meeting notes", kind: "NOTE", lines: [0.92, 0.66, 0.84, 0.72, 0.9, 0.55] },
  ]
  const votes = [
    { word: "Yes", n: 5 },
    { word: "No", n: 1 },
  ]
  const voteAt = (row: number, k: number) => dec + 0.45 + (row === 0 ? k * 0.12 : 0.3 + k * 0.12)
  const tick = tween(t, [dec + 1.15, dec + 1.55], [0, 1], "out")
  const linkP = (n: number) => tween(t, [one + n * 0.12, one + 0.45 + n * 0.12], [0, 1], "out") * (1 - back)
  const headSize = fitType("One workspace", L.head.measure, look.display, look.weight, L.head.most)
  const muted = c.cardMuted ?? c.muted

  return (
    <>
      <div style={{ position: "absolute", left: L.head.left - headSize * 0.04, top: L.head.top, fontFamily: look.display, fontSize: headSize, fontWeight: look.weight, letterSpacing: "-0.045em", lineHeight: 1.04, color: c.text, whiteSpace: "nowrap" }}>
        <Rise p={between(t, 0.25, lift + 0.05)}>One workspace</Rise>
      </div>

      <Camera t={t} seconds={seconds} W={W} H={H} move="push" amount={0.04} from={0.4} to={lift} origin={L.origin}>
        {/* the workspace: a tinted ground with its team and roles */}
        {t > rise + 0.1 && close < 1 ? (
          <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, clipPath: `inset(${inset.top.toFixed(1)}px ${inset.right.toFixed(1)}px ${inset.bottom.toFixed(1)}px ${inset.left.toFixed(1)}px round 26px)` }}>
            <div style={{ position: "absolute", left: F.x, top: F.y, width: F.w, height: F.h, background: mix(c.bg, c.text, 0.055), borderRadius: 28 }} />
            <div style={{ position: "absolute", left: F.x, top: F.y, width: F.w, height: 80, borderBottom: `2px solid ${alpha(c.text, 0.1)}`, opacity: appear(t, 0.6, 0.4) }}>
              <div style={{ position: "absolute", left: 36, top: 20, fontFamily: look.display, fontSize: 34, fontWeight: 700, letterSpacing: "-0.03em", color: ink, whiteSpace: "nowrap" }}>Sales team</div>
              <div style={{ position: "absolute", right: 34, top: 25, display: "flex", alignItems: "center", gap: 14, fontFamily: look.text, fontSize: tall ? 24 : 28, color: muted, whiteSpace: "nowrap" }}>
                <PiLockSimple size={tall ? 26 : 30} />
                {["Owner", "Editor", "Viewer"].map((role, i) => (
                  <span key={role} style={{ opacity: appear(t, 0.75 + i * 0.1, 0.4), fontWeight: i === 0 ? 600 : 400, color: i === 0 ? ink : muted }}>
                    {role}
                  </span>
                ))}
              </div>
            </div>

            {/* the workspace's other tasks run down the tall stage */}
            {L.rows.map((top, i) => {
              const enter = settle(t, 0.7 + i * 0.08, 14)
              return (
                <div key={top} style={{ position: "absolute", left: L.card.x, top: top + (1 - enter) * 50, width: L.card.w, height: 100, background: c.card, border: `2px solid ${c.line}`, borderRadius: 18, boxSizing: "border-box", opacity: Math.min(1, enter * 1.6) * (1 - back) }}>
                  <div style={{ position: "absolute", left: 30, top: 24, width: 52, height: 52, borderRadius: 9, border: `7px solid ${alpha(c.text, 0.16)}`, boxSizing: "border-box" }} />
                  <div style={{ position: "absolute", left: 120, top: 40, width: 420 - i * 50, height: 20, borderRadius: 10, background: alpha(c.text, 0.1) }} />
                </div>
              )
            })}
          </div>
        ) : null}

        {/* the names of the parts */}
        {[
          { at: L.labels.docs, text: "Documents and files", from: docs },
          { at: L.labels.dec, text: "Decisions with votes", from: dec },
        ].map(({ at, text, from }) => (
          <div key={text} style={{ position: "absolute", left: at.left, top: at.top, fontFamily: look.display, fontSize: tall ? 30 : 34, fontWeight: 600, letterSpacing: "-0.02em", color: c.text, whiteSpace: "nowrap" }}>
            <Rise p={between(t, from + 0.15, lift - 0.1)}>{text}</Rise>
          </div>
        ))}

        {/* documents: three sheets fan out from behind the card */}
        {sheets.map((s, i) => {
          const out = settle(t, docs + i * 0.1, 13)
          if (out <= 0) return null
          const k = L.sheet.k
          const to = { x: L.sheet.left + i * L.sheet.step, y: L.sheet.top + i * L.sheet.drop }
          const from = { x: cx - 160 * k, y: cy - 200 * k }
          const p = out * (1 - back)
          const x = mid(from.x, to.x, p)
          const y = mid(from.y, to.y, p)
          const rot = (i - 2) * 2.5 * p
          const lines = appear(t, docs + 0.35 + i * 0.1, 0.5)
          return (
            <div key={s.name} style={{ position: "absolute", left: x, top: y, width: 320, height: 400, transform: `rotate(${rot.toFixed(2)}deg) scale(${(k * (0.55 + 0.45 * p)).toFixed(4)})`, transformOrigin: "0 0", background: c.card, border: `2px solid ${c.line}`, borderRadius: 16, boxSizing: "border-box", overflow: "hidden", opacity: Math.min(1, out * 2) * (1 - back) }}>
              <div style={{ position: "absolute", right: 0, top: 0, width: 64, height: 64, background: mix(c.card, c.text, 0.12), borderBottomLeftRadius: 16 }} />
              <div style={{ position: "absolute", left: 28, top: 26, fontFamily: look.text, fontSize: 22, fontWeight: 600, letterSpacing: "0.08em", color: i === 2 ? c.card : muted, background: i === 2 ? c.text : "transparent", padding: i === 2 ? "3px 10px" : "3px 0", borderRadius: 6 }}>{s.kind}</div>
              <div style={{ position: "absolute", left: 28, top: 74, fontFamily: look.display, fontSize: 32, fontWeight: 600, letterSpacing: "-0.02em", color: ink, whiteSpace: "nowrap" }}>{s.name}</div>
              {s.lines.map((w, n) => (
                <div key={n} style={{ position: "absolute", left: 28, top: 140 + n * 32, width: 264 * w, height: 14, borderRadius: 7, background: alpha(c.text, 0.13), transform: `scaleX(${lines.toFixed(3)})`, transformOrigin: "0 0" }} />
              ))}
              {i < 2 ? <div style={{ position: "absolute", left: 28, top: 290, width: 264, height: 80, borderRadius: 10, background: mix(c.card, c.text, 0.1), transform: `scaleY(${lines.toFixed(3)})`, transformOrigin: "0 100%" }} /> : null}
            </div>
          )
        })}

        {/* decisions: a vote panel slides in, its votes fill, it is decided */}
        {(() => {
          const inP = settle(t, dec, 12)
          if (inP <= 0) return null
          const k = L.panel.k
          const p = inP * (1 - back)
          const x = mid(cx - 230 * k, L.panel.left, p) + (tall ? 0 : (1 - inP) * 120)
          const y = mid(cy - 235 * k, L.panel.top, p)
          return (
            <div style={{ position: "absolute", left: x, top: y, width: 460, height: 470, transform: `scale(${(k * (0.6 + 0.4 * p)).toFixed(4)})`, transformOrigin: "0 0", background: c.card, border: `2px solid ${c.line}`, borderRadius: 20, boxSizing: "border-box", opacity: Math.min(1, inP * 2) * (1 - back) }}>
              <div style={{ position: "absolute", left: 32, top: 30 }}>
                <Label c={c} size={24} colour={muted}>Proposal</Label>
              </div>
              <div style={{ position: "absolute", left: 32, top: 72, width: 400, fontFamily: look.display, fontSize: 38, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.12, color: ink }}>Weekly follow-up call</div>
              {votes.map((v, row) => (
                <div key={v.word} style={{ position: "absolute", left: 32, top: 196 + row * 82, height: 52, display: "flex", alignItems: "center" }}>
                  <div style={{ width: 70, fontFamily: look.text, fontSize: 30, color: ink }}>{v.word}</div>
                  {Array.from({ length: 6 }, (_, n) => {
                    const on = n < v.n ? settle(t, voteAt(row, n), 14) : 0
                    return (
                      <div key={n} style={{ position: "relative", width: 44, height: 44, marginRight: 10, borderRadius: 9, background: alpha(c.text, 0.08) }}>
                        <div style={{ position: "absolute", inset: 0, borderRadius: 9, background: row === 0 ? c.text : mix(c.card, c.text, 0.45), transform: `scale(${on.toFixed(3)})` }} />
                      </div>
                    )
                  })}
                </div>
              ))}
              <div style={{ position: "absolute", left: 32, top: 370, display: "flex", alignItems: "center", gap: 18, opacity: appear(t, dec + 1.05, 0.35) }}>
                <svg width={60} height={60} viewBox="0 0 60 60">
                  <circle cx={30} cy={30} r={30} fill={c.text} />
                  <path d="M17 31 L26 40 L44 21" fill="none" stroke={c.card} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - tick} />
                </svg>
                <span style={{ fontFamily: look.display, fontSize: 34, fontWeight: 600, letterSpacing: "-0.02em", color: ink }}>Decided</span>
              </div>
            </div>
          )
        })()}

        {/* one place: thick links join the card to each part */}
        <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          {L.links.map((l, n) => {
            const p = linkP(n)
            if (p <= 0) return null
            const sw = tall ? 10 : 8
            return (
              <g key={n}>
                <line x1={l.x2} y1={l.y2} x2={mid(l.x2, l.x1, p)} y2={mid(l.y2, l.y1, p)} stroke={c.text} strokeWidth={sw} strokeLinecap="round" />
                <circle cx={l.x2} cy={l.y2} r={sw * 1.4 * Math.min(1, p * 3)} fill={c.text} />
                <circle cx={l.x1} cy={l.y1} r={sw * 1.4 * tween(p, [0.8, 1], [0, 1], "out")} fill={c.text} />
              </g>
            )
          })}
        </svg>

        {/* the motif: the task card with its empty box; its assignee field opens as it lifts */}
        <div style={{ position: "absolute", left: R.x, top: R.y, width: R.w, height: R.h, background: c.card, border: `4px solid ${c.accent}`, borderRadius: 22, boxSizing: "border-box", overflow: "hidden", boxShadow: `0 ${(24 + 18 * up).toFixed(1)}px ${(54 + 30 * up).toFixed(1)}px ${alpha(c.text, 0.09 + 0.04 * up)}, 0 6px 14px ${alpha(c.text, 0.05)}`, zIndex: 5 }}>
          <div style={{ position: "absolute", left: 30, top: 37, width: 76, height: 76, borderRadius: 13, border: `9px solid ${c.accent}`, boxSizing: "border-box", background: c.card }} />
          <div style={{ position: "absolute", left: 132, top: 32, fontFamily: look.display, fontSize: tall ? 40 : 34, fontWeight: 600, letterSpacing: "-0.02em", color: ink, whiteSpace: "nowrap" }}>Follow up with lead</div>
          <div style={{ position: "absolute", left: 132, top: tall ? 90 : 84, display: "flex", alignItems: "center", gap: 10, fontFamily: look.text, fontSize: tall ? 28 : 24, color: muted, whiteSpace: "nowrap" }}>
            <PiCalendarBlank size={tall ? 30 : 26} /> Due Fri
          </div>
          <div style={{ position: "absolute", left: 30, right: 30, top: 154, height: 2, background: c.line, transform: `scaleX(${up.toFixed(3)})`, transformOrigin: "0 0" }} />
          <div style={{ position: "absolute", left: 30, top: 180, display: "flex", alignItems: "center", gap: 20, opacity: tween(t, [lift + 0.25, lift + 0.6], [0, 1], "out") }}>
            <Label c={c} size={tall ? 28 : 24} colour={muted}>Assignee</Label>
            <div style={{ width: 56, height: 56, borderRadius: "50%", border: `4px dashed ${alpha(c.text, 0.35)}`, boxSizing: "border-box" }} />
            <span style={{ fontFamily: look.text, fontSize: tall ? 32 : 30, color: muted }}>Unassigned</span>
          </div>
        </div>
      </Camera>
    </>
  )
}
