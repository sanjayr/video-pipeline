import React from "react"

import { alpha, appear, between, Camera, Card, Cursor, Iris, Label, mix, onBeat, settle, tween, when, type SceneProps } from "../../src/kit"
import { Dot, lerp, Lines, R0, SKY, SUN } from "./shared"

/**
 * s02, "Meet the webinar".
 *
 * The motif is the memory dot, waiting at the centre where s01 left it. It is caught: it swells into the play button
 * of a live class, and the laptop opens out of it as a growing circle. A pointer presses play; the triangle gives
 * way to "2.5 h" and a thick ring fills round the button as the hours count. On "memorize anything" the button
 * floods the frame with coral: "1x" stands beside one block, and the blocks stamp out to ten as the figure counts
 * to "10x". The flood closes back into the dot at the centre, alone.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look
  const ink = c.bg

  /* the moments of the scene */
  const catchIt = 0.25
  const openUp = 0.55
  const press = on(2.3)
  const hours = when(voice, "2.5 hours", 2.4)
  const live = when(voice, "live online", 3.3)
  const flood = when(voice, "learn how", 4.6)
  const tenX = when(voice, "10x speed", 6.6)
  const close = seconds - 0.85
  const shut = seconds - 0.3

  /* one layout for each stage */
  const L = tall
    ? {
        screen: { left: 70, top: 600, width: 940, height: 640 },
        base: { top: 1240, height: 56, over: 50 },
        table: { top: 1296 },
        btn: 96,
        ring: 150,
        ringW: 30,
        head: { left: 70, top: 470, size: 28 },
        fig: { left: 58, top: 250, size: 400 },
        sub: { left: 70, top: 700, size: 64 },
        block: (i: number) => ({ left: 70 + (i % 2) * 480, top: 920 + Math.floor(i / 2) * 196, width: 460, height: 176 }),
      }
    : {
        screen: { left: 400, top: 130, width: 1120, height: 650 },
        base: { top: 780, height: 48, over: 90 },
        table: { top: 828 },
        btn: 92,
        ring: 146,
        ringW: 28,
        head: { left: 110, top: 860, size: 36 },
        fig: { left: 96, top: 110, size: 420 },
        sub: { left: 110, top: 560, size: 64 },
        block: (i: number) => ({ left: 110 + i * 172, top: 690, width: 152, height: 190 }),
      }
  const S = L.screen
  const video = { left: S.left + 34, top: S.top + 86, width: S.width - 68, height: S.height - 170 }
  const bx = video.left + video.width / 2
  const by = video.top + video.height / 2

  /* the dot is caught and swells into the button */
  const grow = settle(t, catchIt, 9)
  const dx = lerp(W / 2, bx, grow)
  const dy = lerp(H / 2, by, grow)
  const dr = lerp(R0, L.btn, grow)
  const iris = tween(t, [openUp, openUp + 0.9], [0, 1], "out")
  const row = (n: number) => appear(t, openUp + 0.6 + n * 0.12, 0.45)
  const pressed = tween(t, [press, press + 0.09], [0, 1], "out") * tween(t, [press + 0.09, press + 0.3], [1, 0], "inOut")
  const swap = tween(t, [press + 0.05, press + 0.35], [0, 1], "out")
  const fill = tween(t, [press + 0.2, flood - 0.2], [0, 1], "inOut")
  const around = 2 * Math.PI * L.ring

  /* the flood, and the ten blocks of speed */
  const flooding = tween(t, [flood, flood + 0.65], [0, 1], "inOut")
  const closing = tween(t, [close, shut], [0, 1], "inOut")
  const whole = Math.hypot(W, H)
  const fr = t >= close ? lerp(whole, R0, closing) : whole * flooding
  const fc = t >= close ? { x: lerp(bx, W / 2, Math.min(1, closing * 3)), y: lerp(by, H / 2, Math.min(1, closing * 3)) } : { x: bx, y: by }
  const stamp = (i: number) => (i === 0 ? tween(t, [flood + 0.5, flood + 1.0], [0, 1], "out") : tween(t, [tenX + (i - 1) * 0.1, tenX + 0.35 + (i - 1) * 0.1], [0, 1], "out"))
  const count = 1 + Array.from({ length: 9 }, (_, i) => (stamp(i + 1) > 0.5 ? 1 : 0)).reduce((a: number, b: number) => a + b, 0)

  const fmt = ["Live online", "2.5 hours", "Simple English"]
  const fmtAt = [live, hours, live + 0.6]

  return (
    <>
      {t < flood + 0.7 ? (
        <>
          {tall ? <Lines c={c} left={70} top={250} size={88} p={(n) => between(t, 0.5 + n * 0.15, flood + 0.1)} lines={["Boost Your Child's", "Memory"]} /> : null}
          <div style={{ position: "absolute", left: L.head.left, top: L.head.top, display: "flex", gap: tall ? 34 : 44, whiteSpace: "nowrap" }}>
            {fmt.map((w, n) => (
              <Label key={w} c={c} size={tall ? 28 : 26} colour={n === 1 ? c.accent : c.text} style={{ opacity: between(t, fmtAt[n], flood + 0.1, 0.5), transform: `translate3d(0, ${((1 - appear(t, fmtAt[n], 0.5)) * 16).toFixed(1)}px, 0)` }}>
                {w}
              </Label>
            ))}
          </div>

          <Camera t={t} seconds={seconds} W={W} H={H} from={openUp} to={flood + 0.6} amount={0.05} origin={`${((bx / W) * 100).toFixed(1)}% ${((by / H) * 100).toFixed(1)}%`}>
            <Iris p={iris} x={bx} y={by} W={W} H={H}>
              <div style={{ position: "absolute", left: 0, top: L.table.top, width: W, height: H - L.table.top, background: mix(c.bg, c.text, 0.1) }} />
              <div style={{ position: "absolute", left: S.left - L.base.over, top: L.base.top, width: S.width + 2 * L.base.over, height: L.base.height, background: mix(c.text, c.bg, 0.25), borderRadius: `6px 6px ${L.base.height}px ${L.base.height}px` }} />
              <div style={{ position: "absolute", left: S.left + S.width / 2 - 110, top: L.base.top, width: 220, height: 14, background: c.text, borderRadius: "0 0 14px 14px" }} />
              <div style={{ position: "absolute", left: S.left - 20, top: S.top - 20, width: S.width + 40, height: S.height + 20, background: c.text, borderRadius: "28px 28px 0 0" }} />
              <Card c={c} left={S.left} top={S.top} width={S.width} height={S.height} radius={10}>
                <div style={{ position: "absolute", left: 34, right: 34, top: 26, display: "flex", justifyContent: "space-between", alignItems: "center", opacity: row(0) }}>
                  <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                    <div style={{ width: 16, height: 16, borderRadius: 8, background: c.bad }} />
                    <Label c={c} size={22} colour={c.cardText}>Live</Label>
                  </div>
                  <div style={{ fontFamily: look.text, fontSize: 26, color: c.cardMuted }}>Boost Your Child's Memory</div>
                </div>
                <div style={{ position: "absolute", left: 34, top: 86, width: video.width, height: video.height, borderRadius: 14, background: mix(c.card, c.text, 0.07), overflow: "hidden" }}>
                  {[
                    { l: 0.08, tp: 0.16, w: 0.2, h: 0.36, col: SKY, r: 18, n: 1 },
                    { l: 0.74, tp: 0.12, w: 0.16, h: 0.16 * (video.width / video.height), col: SUN, r: 999, n: 2 },
                    { l: 0.1, tp: 0.62, w: 0.14, h: 0.24, col: SUN, r: 12, n: 3 },
                    { l: 0.76, tp: 0.6, w: 0.17, h: 0.26, col: SKY, r: 999, n: 4 },
                  ].map((s) => {
                    const p = appear(t, openUp + 0.7 + s.n * 0.15, 0.5)
                    const lift = tween(t, [press, flood], [0, 1], "inOut") * 40 * (s.n % 2 ? 1 : 0.6)
                    return <div key={s.n} style={{ position: "absolute", left: s.l * video.width, top: s.tp * video.height - lift, width: s.w * video.width, height: s.h * video.height, borderRadius: s.r, background: s.col, transform: `scale(${p})` }} />
                  })}
                </div>
                <div style={{ position: "absolute", left: 34, right: 34, bottom: 30, display: "flex", alignItems: "center", gap: 22, opacity: row(2) }}>
                  <div style={{ fontFamily: look.mono, fontSize: 22, color: c.cardMuted, fontVariantNumeric: "tabular-nums" }}>{(() => { const m = Math.round(150 * fill); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}` })()}</div>
                  <div style={{ flex: 1, height: 10, borderRadius: 5, background: c.line, overflow: "hidden" }}>
                    <div style={{ width: `${(fill * 100).toFixed(2)}%`, height: "100%", background: c.cardText }} />
                  </div>
                  <div style={{ fontFamily: look.mono, fontSize: 22, color: c.cardMuted }}>2:30</div>
                </div>
              </Card>
              <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
                <circle cx={bx} cy={by} r={L.ring} fill="none" stroke={alpha(c.text, 0.16)} strokeWidth={L.ringW} opacity={row(1)} />
                <circle cx={bx} cy={by} r={L.ring} fill="none" stroke={c.accent} strokeWidth={L.ringW} strokeDasharray={`${around * fill} ${around}`} transform={`rotate(-90 ${bx} ${by})`} />
              </svg>
            </Iris>

            <Dot x={dx} y={dy} r={dr * appear(t, 0, 0.25) * (1 - 0.05 * pressed)} colour={c.accent}>
              <svg width={dr * 0.8} height={dr * 0.8} viewBox="0 0 40 40" style={{ position: "absolute", opacity: tween(grow, [0.6, 1], [0, 1]) * (1 - swap) }}>
                <path d="M 13 8 L 33 20 L 13 32 Z" fill={ink} />
              </svg>
              <div style={{ position: "absolute", opacity: swap, fontFamily: look.numeral, fontSize: dr * 0.62, fontWeight: look.weight, letterSpacing: "-0.04em", color: ink, whiteSpace: "nowrap" }}>
                {(2.5 * fill).toFixed(1)}h
              </div>
            </Dot>

            <Cursor t={t} size={50} stops={[{ at: press - 0.7, x: bx + 260, y: by + 200 }, { at: press, x: bx + 24, y: by + 12, click: true }, { at: press + 0.9, x: bx + 300, y: by + 230 }]} />
          </Camera>
        </>
      ) : null}

      {fr > 0 && t >= flood ? (
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, background: c.accent, clipPath: `circle(${fr.toFixed(1)}px at ${fc.x.toFixed(1)}px ${fc.y.toFixed(1)}px)` }}>
          <Camera t={t} seconds={seconds} W={W} H={H} from={flood} to={close} amount={0.035} origin="20% 30%">
            <div style={{ position: "absolute", left: L.fig.left, top: L.fig.top, fontFamily: look.numeral, fontSize: L.fig.size, fontWeight: look.weight, letterSpacing: "-0.055em", lineHeight: 0.95, color: ink, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
              <span style={{ display: "inline-block", ...{ opacity: appear(t, flood + 0.45, 0.4) } }}>{count}x</span>
            </div>
            <Lines c={c} colour={ink} left={L.sub.left} top={L.sub.top} size={L.sub.size} p={(n) => between(t, flood + 0.75 + n * 0.15, close + 0.1)} lines={tall ? ["Speed to memorize", "anything"] : ["Speed to memorize anything"]} />
            {Array.from({ length: 10 }, (_, i) => {
              const b = L.block(i)
              const s = stamp(i)
              return <div key={i} style={{ position: "absolute", ...b, borderRadius: 18, background: i === 0 ? ink : alpha(ink, 0.82), transform: `scale(${s})`, transformOrigin: tall ? "0 0" : "0 100%", opacity: s > 0 ? 1 : 0 }} />
            })}
          </Camera>
        </div>
      ) : null}
    </>
  )
}
