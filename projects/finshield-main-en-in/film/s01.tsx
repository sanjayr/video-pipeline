import React from "react"
import { FaArrowTrendDown, FaBellSlash, FaBuildingColumns, FaCircleExclamation } from "react-icons/fa6"

import { alpha, appear, Box, Card, drift, ease, Headline, mix, Phone, rise, type SceneProps } from "../../src/kit"

const HEAD = ["A", "payment", "you", "never", "made"]
const SUB = ["And", "nobody", "warned", "you"]

// The order the narrator speaks it: buzz at midnight, the payment, money gone, nobody warned.
const T = { wake: 0.7, note: 1.9, debit: 3.4, drainFrom: 4.0, drainTo: 6.2, sub: 6.6, none: 7.4 }

function money(v: number): string {
  return "₹" + Math.round(v).toLocaleString("en-IN")
}

export default function Scene({ t, tall, c }: SceneProps) {
  const lit = appear(t, T.wake, 0.5)
  // The buzz: a small, quick shiver while the phone wakes, fading out.
  const buzz = Math.sin(t * 70) * 5 * (1 - appear(t, T.wake, 1.2)) * (t > T.wake ? 1 : 0)
  const note = appear(t, T.note, 0.7)
  const debit = appear(t, T.debit, 0.6)
  const card = appear(t, T.debit - 0.4, 0.7)
  const drain = ease(t, [T.drainFrom, T.drainTo], [0, 1])
  const balance = 48500 - 45000 * drain
  const none = appear(t, T.none, 0.6)
  const minute = Math.min(3, Math.floor(t / 2.6))
  const glow = appear(t, T.sub + 0.9, 0.8) * (0.75 + 0.25 * drift(t, 3, 1.6))

  // ---------- layout per stage ----------
  const phone = tall ? { left: 80, top: 700, width: 330 } : { left: 1210, top: 150, width: 370 }
  const ph = Math.round(phone.width * 2.05)
  const sw = phone.width - 28
  const k = phone.width / 370
  const bal = tall ? { left: 450, top: 700, width: 560, height: 640 } : { left: 110, top: 400, width: 980, height: 490 }

  const words = (list: string[], start: number, gap: number, key?: string) =>
    list.map((w, i) => {
      const p = appear(t, start + i * gap, 0.5)
      const hot = w === key
      return (
        <span
          key={w + i}
          style={{
            display: "inline-block",
            marginRight: "0.26em",
            ...rise(p, 18),
            color: hot ? mix(c.text, c.accent, glow) : undefined,
            textShadow: hot ? `0 0 ${28 * glow}px ${alpha(c.accent, 0.7 * glow)}` : undefined,
          }}
        >
          {w}
        </span>
      )
    })

  return (
    <>
      <Headline c={c} t={t} tall={tall} at={0} small={<span>{words(SUB, T.sub, 0.22, "warned")}</span>}>
        {words(HEAD, 1.9, 0.2)}
      </Headline>

      {/* the bedside table: a dark slab, lit by the phone's cool glow */}
      <Box
        left={phone.left - 70 * k}
        top={phone.top - 50 * k}
        width={phone.width + 140 * k}
        height={ph + 100 * k}
        style={{
          borderRadius: 40 * k,
          background: `radial-gradient(ellipse at 50% 45%, ${alpha("#6fa8ff", 0.32 * lit)}, ${alpha("#6fa8ff", 0)} 68%)`,
        }}
      />

      <Phone c={c} {...phone} style={{ transform: `translate3d(${buzz}px, 0, 0) rotate(${tall ? -3 : 3}deg)` }}>
        {/* lock screen: black until it buzzes awake */}
        <div style={{ position: "absolute", inset: 0, background: "#05070d" }} />
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: lit,
            background: `linear-gradient(170deg, ${mix(c.bg, "#2a4f8f", 0.45)}, ${c.bg} 70%)`,
          }}
        >
          <div style={{ position: "absolute", top: 70 * k, width: "100%", textAlign: "center", color: alpha("#ffffff", 0.75), fontSize: 20 * k, fontWeight: 600 }}>
            Tuesday
          </div>
          <div style={{ position: "absolute", top: 96 * k, width: "100%", textAlign: "center", color: "#ffffff", fontSize: 96 * k, fontWeight: 700, letterSpacing: "-0.03em" }}>
            12:0{minute}
          </div>
          <div style={{ position: "absolute", top: 210 * k, width: "100%", textAlign: "center", color: alpha("#ffffff", 0.6), fontSize: 18 * k }}>am</div>

          {/* the notification */}
          <div
            style={{
              position: "absolute",
              left: 14 * k,
              width: sw - 28 * k,
              top: 280 * k,
              ...rise(note, -30),
              background: alpha("#ffffff", 0.94),
              borderRadius: 22 * k,
              padding: `${16 * k}px ${18 * k}px`,
              boxShadow: `0 12px 30px ${alpha("#000000", 0.35)}`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 * k, fontSize: 18 * k, color: c.cardMuted, fontWeight: 600 }}>
              <span style={{ width: 30 * k, height: 30 * k, borderRadius: 8 * k, background: c.cardText, display: "grid", placeItems: "center", color: "#fff" }}>
                <FaBuildingColumns size={16 * k} />
              </span>
              Bank · now
            </div>
            <div style={{ marginTop: 10 * k, fontSize: 32 * k, fontWeight: 800, color: c.cardText, lineHeight: 1.1 }}>₹45,000 debited</div>
            <div style={{ marginTop: 6 * k, fontSize: 20 * k, color: c.cardMuted, lineHeight: 1.25 }}>UPI payment to an unknown merchant</div>
          </div>

          {/* nothing else: no warning ever arrives */}
          <div
            style={{
              position: "absolute",
              left: 0,
              width: "100%",
              bottom: 70 * k,
              textAlign: "center",
              color: alpha("#ffffff", 0.55),
              fontSize: 18 * k,
              opacity: none,
            }}
          >
            No other notifications
          </div>
        </div>
      </Phone>

      {/* the account, draining while nobody looks */}
      <Card c={c} {...bal} radius={28} style={{ ...rise(card, 30), padding: tall ? 40 : 48, boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: tall ? 34 : 32, fontWeight: 600, color: c.cardMuted }}>
          <FaBuildingColumns size={tall ? 34 : 32} /> Savings balance
        </div>
        <div
          style={{
            marginTop: tall ? 16 : 10,
            fontSize: tall ? 104 : 120,
            fontWeight: 800,
            letterSpacing: "-0.03em",
            lineHeight: 1.05,
            color: mix(c.cardText, c.bad, drain),
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {money(balance)}
        </div>
        {/* the falling bar */}
        <div style={{ marginTop: tall ? 22 : 18, height: 18, borderRadius: 9, background: c.line, overflow: "hidden" }}>
          <div style={{ width: `${(balance / 48500) * 100}%`, height: "100%", borderRadius: 9, background: mix(c.good, c.bad, drain) }} />
        </div>

        {/* the payment you never made */}
        <div
          style={{
            ...rise(debit, 24),
            marginTop: tall ? 34 : 30,
            display: "flex",
            alignItems: "center",
            gap: 20,
            padding: tall ? "20px 22px" : "18px 24px",
            borderRadius: 18,
            background: alpha(c.bad, 0.08),
            border: `2px solid ${alpha(c.bad, 0.35)}`,
            flexWrap: tall ? "wrap" : "nowrap",
          }}
        >
          <FaArrowTrendDown size={tall ? 38 : 40} color={c.bad} />
          <div style={{ flex: 1, minWidth: tall ? 260 : 0 }}>
            <div style={{ fontSize: tall ? 34 : 32, fontWeight: 700, color: c.cardText }}>UPI payment</div>
            <div style={{ fontSize: tall ? 32 : 28, color: c.cardMuted }}>{tall ? "Unknown merchant" : "Unknown merchant · 12:00 am"}</div>
          </div>
          <div style={{ fontSize: tall ? 44 : 44, fontWeight: 800, color: c.bad }}>−₹45,000</div>
        </div>

        {/* and no warning */}
        <div style={{ ...rise(none, 20), marginTop: tall ? 28 : 24, display: "flex", alignItems: "center", gap: 16, fontSize: tall ? 34 : 32, fontWeight: 700, color: c.cardMuted }}>
          <FaBellSlash size={tall ? 36 : 34} color={c.bad} />
          Alerts received: 0
          <FaCircleExclamation size={tall ? 30 : 28} color={c.bad} style={{ opacity: 0.6 + 0.4 * drift(t, 1, 2) }} />
        </div>
      </Card>
    </>
  )
}
