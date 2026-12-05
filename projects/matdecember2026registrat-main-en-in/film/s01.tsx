import React from "react"

import { appear, between, Camera, Card, Cursor, Label, morph, Rise, settle, tween, type, when, type SceneProps } from "../../src/kit"

/**
 * s01, "The Unpaid Form" (4.1 seconds, the hook).
 *
 * The motif is the teal checkbox: a solid rounded square that lands (pop) on a MAT application form already being
 * filled. A pointer glides towards "Pay the fee" and stops short; the tick starts to draw in the box and stops dead
 * (alert), its point the accent line under the unpaid ₹2,300. "isn't registered" rises under "Started", the stub of
 * the tick retracts, and the form fades away downward from under the box, which settles alone on bare ground beside
 * the words, ready for s02 to pick up as the marker on the deadlines.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const look = c.look
  const sizes = type(tall)

  /* the moments of the scene */
  const pop = 0.1
  const tickFrom = 1.3
  const stall = 1.9
  const notReg = Math.min(2.3, Math.max(2.0, when(voice, "not registered", 2.05)))
  const retract = 2.45
  const leave = 3.35
  const awayFrom = 3.0
  const awayTo = seconds - 0.4
  const home = seconds - 0.15

  /* one layout for each stage */
  const L = tall
    ? {
        head: { left: 70, top: 250, size: 148 },
        sub: { left: 70, top: 418, size: 104 },
        card: { left: 70, top: 660, width: 940 },
        pad: 50,
        headerTop: 44,
        rowTop: 130,
        rowH: 110,
        stacked: true,
        valueX: 50,
        valueSize: 44,
        box: { left: 470, top: 120, size: 420 },
        fee: 580,
        feeLine: 160,
        button: { top: 726, width: 420, height: 96 },
        end: { left: -20, top: 60 },
        origin: "70% 30%",
        cursorFrom: { x: 300, y: 260 },
      }
    : {
        head: { left: 110, top: 250, size: 168 },
        sub: { left: 110, top: 450, size: 104 },
        card: { left: 840, top: 180, width: 970 },
        pad: 54,
        headerTop: 44,
        rowTop: 124,
        rowH: 80,
        stacked: false,
        valueX: 280,
        valueSize: 34,
        box: { left: 540, top: 124, size: 320 },
        fee: 460,
        feeLine: 124,
        button: { top: 552, width: 380, height: 80 },
        end: { left: -40, top: 76 },
        origin: "80% 40%",
        cursorFrom: { x: 260, y: 200 },
      }
  const labelSize = sizes.label
  const K = { ...L.card, height: L.button.top + L.button.height + 60 }

  /* the form arrives from below, then fades and clears downward before the cut */
  const wipe = tween(t, [0, 0.5], [0, 1], "out")
  const away = tween(t, [awayFrom, awayTo], [0, 1], "in")

  /* rows of the form fill in, one after another */
  const rows: [string, string][] = [
    ["Name", "Your Name"],
    ["Email ID", "you@mail.com"],
    ["Mobile", "98765 43210"],
    ["Test mode", "PBT"],
  ]
  const row = (n: number) => appear(t, 0.2 + n * 0.13, 0.45)
  const typed = (n: number) => tween(t, [0.3 + n * 0.13, 0.75 + n * 0.13], [0, 1], "out")

  /* the tick drawn a little and stopped, then taken back */
  const reach = 0.4
  const tickP = t < stall ? reach * tween(t, [tickFrom, stall], [0, 1], "out") : reach * (1 - tween(t, [retract, retract + 0.45], [0, 1], "inOut"))
  const flag = tween(t, [stall, stall + 0.35], [0, 1], "out")

  /* the box: lands on the form, then travels alone to the top left */
  const born = settle(t, pop, 22)
  const go = tween(t, [awayFrom + 0.05, home], [0, 1], "inOut")
  const boxOnForm = { left: K.left + L.box.left, top: K.top + L.box.top, width: L.box.size, height: L.box.size, radius: L.box.size * 0.16, colour: c.accent }
  const boxHome = { left: boxOnForm.left + L.end.left, top: boxOnForm.top + L.end.top, width: L.box.size, height: L.box.size, radius: L.box.size * 0.16, colour: c.accent }

  const card = (x: number) => K.left + x
  const lineY = (n: number) => K.top + L.rowTop + n * L.rowH
  const valueTop = L.stacked ? labelSize + 12 : 4
  const labelTop = L.stacked ? 0 : 12

  const headStyle = (size: number): React.CSSProperties => ({ position: "absolute", fontFamily: look.display, fontSize: size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.05, whiteSpace: "nowrap", color: c.text })

  const btnX = card(L.pad)
  const btnY = K.top + L.button.top

  return (
    <>
      <div style={{ ...headStyle(L.head.size), left: L.head.left, top: L.head.top }}>
        <Rise p={between(t, 0.15, seconds - 0.1)}>Started</Rise>
      </div>
      <div style={{ ...headStyle(L.sub.size), left: L.sub.left, top: L.sub.top }}>
        <Rise p={between(t, notReg, seconds - 0.12)}>
          <span style={{ color: c.accent }}>isn't</span> registered.
        </Rise>
      </div>

      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: 1 - away, transform: `translate3d(0, ${(away * H * 0.5).toFixed(1)}px, 0)` }}>
        <Camera t={t} seconds={seconds} W={W} H={H} from={0.3} to={leave} amount={0.045} origin={L.origin}>
          <Card c={c} left={K.left} top={K.top} width={K.width} height={K.height} style={{ clipPath: `inset(${((1 - wipe) * 400).toFixed(1)}px -80px -80px -80px)`, opacity: wipe }} />

          <div style={{ position: "absolute", left: card(L.pad), top: K.top + L.headerTop, opacity: appear(t, 0.1, 0.4) }}>
            <Label c={c} size={labelSize} colour={c.cardMuted}>MAT December 2026 · Application</Label>
          </div>
          <div style={{ position: "absolute", left: card(L.pad), top: K.top + L.headerTop + 52, width: K.width - L.pad * 2, height: 2, background: c.line, transform: `scaleX(${appear(t, 0.15, 0.5)})`, transformOrigin: "0 0" }} />

          {rows.map(([label, value], n) => (
            <div key={label} style={{ position: "absolute", left: card(L.pad), top: lineY(n), height: L.rowH, width: K.width - L.pad * 2, opacity: row(n), transform: `translate3d(0, ${((1 - row(n)) * 16).toFixed(1)}px, 0)` }}>
              <div style={{ position: "absolute", left: 0, top: labelTop }}>
                <Label c={c} size={labelSize} colour={c.cardMuted}>{label}</Label>
              </div>
              <div style={{ position: "absolute", left: L.valueX - L.pad, top: valueTop, fontFamily: look.text, fontSize: L.valueSize, lineHeight: 1.1, color: c.cardText, whiteSpace: "nowrap", clipPath: `inset(-10px ${((1 - typed(n)) * 100).toFixed(1)}% -10px -10px)` }}>{value}</div>
              <div style={{ position: "absolute", left: L.valueX - L.pad, top: L.rowH - 18, width: L.stacked ? 330 : 240, height: 2, background: c.line }} />
            </div>
          ))}

          {/* the fee row: the one thing still undone, marked by the stalled tick's accent line */}
          <div style={{ position: "absolute", left: card(L.pad), top: K.top + L.fee, opacity: row(4) }}>
            <div style={{ position: "absolute", left: 0, top: labelTop }}>
              <Label c={c} size={labelSize} colour={c.cardMuted}>Fee</Label>
            </div>
            <div style={{ position: "absolute", left: L.valueX - L.pad, top: valueTop, fontFamily: look.numeral, fontSize: L.valueSize, lineHeight: 1.1, fontWeight: 600, color: c.cardText, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>₹2,300</div>
            <div style={{ position: "absolute", left: L.valueX - L.pad, top: valueTop + L.valueSize * 1.1 + 10, width: L.feeLine, height: 8, borderRadius: 4, background: c.accent, transform: `scaleX(${flag})`, transformOrigin: "0 0" }} />
          </div>

          {/* the button the pointer reaches for, and does not press */}
          <div style={{ position: "absolute", left: btnX, top: btnY, width: L.button.width, height: L.button.height, borderRadius: 14, background: c.cardText, display: "grid", placeItems: "center", opacity: row(5) }}>
            <span style={{ fontFamily: look.text, fontSize: L.valueSize, fontWeight: 600, color: c.card, whiteSpace: "nowrap" }}>Pay the fee</span>
          </div>

          <Cursor
            t={t}
            size={46}
            stops={[
              { at: 1.1, x: btnX + L.button.width + L.cursorFrom.x, y: btnY + L.cursorFrom.y },
              { at: stall, x: btnX + L.button.width + 36, y: btnY + L.button.height * 0.55 },
            ]}
          />
        </Camera>
      </div>

      {/* the motif: the checkbox, its tick stalled at the short leg */}
      <div style={{ ...morph(go, boxOnForm, boxHome), transform: `scale(${born.toFixed(4)})` }}>
        <svg width="100%" height="100%" viewBox="0 0 100 100" style={{ position: "absolute", left: 0, top: 0 }}>
          <path d="M25 52 L43 70 L77 33" fill="none" stroke={c.card} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - tickP} opacity={tickP > 0.005 ? 1 : 0} />
        </svg>
      </div>
    </>
  )
}
