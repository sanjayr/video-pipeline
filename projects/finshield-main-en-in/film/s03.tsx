import React from "react"
import { FaBuildingColumns, FaCheck, FaClock, FaCreditCard, FaPiggyBank, FaShieldHalved, FaTriangleExclamation, FaWallet } from "react-icons/fa6"

import { alpha, appear, Box, Card, drift, ease, Headline, IconTile, mix, Phone, rise, type SceneProps } from "../../src/kit"

// The order the narrator speaks it: meet FinShield, it warns about suspicious payments,
// it watches every account, all day.
const T = { name: 0.1, splash: 0.4, home: 2.0, alert: 2.7, sub: 3.4, acc: 3.5, link: 3.8, gap: 0.4, allDay: 6.0 }

// The same four accounts as scene 2.
const ACCOUNTS = [
  { name: "Salary account", icon: <FaBuildingColumns />, balance: "₹85,000" },
  { name: "Savings", icon: <FaPiggyBank />, balance: "₹1,20,000" },
  { name: "Credit card", icon: <FaCreditCard />, balance: "₹14,500" },
  { name: "Wallet", icon: <FaWallet />, balance: "₹2,000" },
]

function bez(a: number, b: number, c: number, d: number, s: number): number {
  const u = 1 - s
  return u * u * u * a + 3 * u * u * s * b + 3 * u * s * s * c + s * s * s * d
}

export default function Scene({ t, tall, c }: SceneProps) {
  const glow = appear(t, T.name + 0.3, 0.9) * (0.75 + 0.25 * drift(t, 4, 1.6))
  const sub = appear(t, T.sub, 0.6)

  // ---------- layout per stage ----------
  const phone = tall ? { left: 70, top: 450, width: 400 } : { left: 1170, top: 92, width: 400 }
  const k = phone.width / 370
  const ph = Math.round(phone.width * 2.05)
  const sw = phone.width - 28
  const list = tall
    ? { left: 530, top: 490, width: 480, row: 190, height: 160 }
    : { left: 110, top: 330, width: 640, row: 142, height: 120 }
  // where the account lines meet the phone: its left edge, level with the shield
  const hub = { x: phone.left + 14, y: phone.top + 14 + 200 * k }

  // ---------- the app opening ----------
  const splash = appear(t, T.splash, 0.8)
  const home = ease(t, [T.home, T.home + 0.7], [0, 1])
  const alertP = appear(t, T.alert, 0.6)
  const allDay = appear(t, T.allDay, 0.6)
  const sweep = (t * 120) % 360
  const linked = (i: number) => appear(t, T.link + i * T.gap, 0.5)
  const watched = ACCOUNTS.reduce((n, _, i) => n + (linked(i) > 0.5 ? 1 : 0), 0)

  // the shield moves from the middle of the screen (splash) up into the radar (home)
  const shieldY = (380 + (200 - 380) * home) * k
  const shieldSize = (130 - 40 * home) * k * (0.7 + 0.3 * splash)

  const fsName = tall ? 34 : 32
  const fsBal = tall ? 32 : 28

  return (
    <>
      <Headline
        c={c}
        t={t}
        tall={tall}
        at={T.name}
        small={<span style={{ display: "inline-block", ...rise(sub, 16) }}>It watches every account</span>}
      >
        Meet{" "}
        <span style={{ color: mix(c.text, c.accent, glow), textShadow: `0 0 ${30 * glow}px ${alpha(c.accent, 0.7 * glow)}` }}>FinShield</span>
      </Headline>

      {/* a calm mint glow behind the phone */}
      <Box
        left={phone.left - 120 * k}
        top={phone.top + 40 * k}
        width={phone.width + 240 * k}
        height={ph - 80 * k}
        style={{
          borderRadius: "50%",
          background: `radial-gradient(ellipse at 50% 40%, ${alpha(c.accent, 0.22 * splash * (0.85 + 0.15 * drift(t, 2, 1)))}, ${alpha(c.accent, 0)} 70%)`,
        }}
      />

      {/* lines from every account into FinShield, with data pulses running along them */}
      <svg width={tall ? 1080 : 1920} height={tall ? 1920 : 1080} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {ACCOUNTS.map((a, i) => {
          const p = linked(i)
          const y0 = list.top + i * list.row + list.height / 2
          const x0 = tall ? list.left : list.left + list.width
          const x1 = hub.x + (tall ? phone.width - 28 : 0)
          const y1 = hub.y
          const mx = (x0 + x1) / 2
          const d = `M ${x0} ${y0} C ${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1}`
          const len = 900
          const pulse = ((t * 0.55 + i * 0.27) % 1 + 1) % 1
          return (
            <g key={a.name} opacity={p > 0 ? 1 : 0}>
              <path d={d} fill="none" stroke={alpha(c.accent, 0.55)} strokeWidth={4} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
              {p >= 1 ? (
                <circle cx={bez(x0, mx, mx, x1, pulse)} cy={bez(y0, y0, y1, y1, pulse)} r={9} fill={c.accent} style={{ filter: `drop-shadow(0 0 8px ${c.accent})` }} />
              ) : null}
            </g>
          )
        })}
      </svg>

      {/* the accounts, each one joining the watch */}
      {ACCOUNTS.map((a, i) => {
        const p = appear(t, T.acc + i * T.gap, 0.6)
        const l = linked(i)
        return (
          <Card
            key={a.name}
            c={c}
            left={list.left}
            top={list.top + i * list.row}
            width={list.width}
            height={list.height}
            radius={24}
            style={{
              ...rise(p, 28),
              padding: tall ? "0 28px" : "0 26px",
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              gap: 20,
              boxShadow: `0 30px 70px ${alpha("#000000", 0.4)}, 0 0 0 ${3 * l}px ${alpha(c.accent, 0.9 * l)}`,
            }}
          >
            <IconTile colour={c.cardText} size={tall ? 64 : 60} style={{ fontSize: 28 }}>
              {a.icon}
            </IconTile>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: fsName, fontWeight: 800, color: c.cardText, whiteSpace: "nowrap" }}>{a.name}</div>
              <div style={{ fontSize: fsBal, fontWeight: 600, color: c.cardMuted, whiteSpace: "nowrap" }}>{a.balance}</div>
            </div>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                flex: "none",
                display: "grid",
                placeItems: "center",
                background: mix(c.line, c.accent, l),
                color: c.bg,
                fontSize: 24,
                opacity: 0.4 + 0.6 * l,
                transform: `scale(${0.8 + 0.2 * l})`,
              }}
            >
              <FaShieldHalved />
            </div>
          </Card>
        )
      })}

      <Phone c={c} {...phone} style={{ ...rise(appear(t, 0, 0.6), 30) }}>
        {/* the FinShield app: navy and mint */}
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(170deg, ${mix(c.bg, c.accent, 0.08)}, ${c.bg} 60%)` }} />

        {/* app bar */}
        <div
          style={{
            position: "absolute",
            top: 56 * k,
            left: 22 * k,
            right: 22 * k,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            opacity: home,
          }}
        >
          <div style={{ fontSize: 26 * k, fontWeight: 800, color: "#ffffff" }}>
            Fin<span style={{ color: c.accent }}>Shield</span>
          </div>
          <div style={{ fontSize: 17 * k, fontWeight: 700, color: c.accent, padding: `${5 * k}px ${12 * k}px`, borderRadius: 20 * k, background: alpha(c.accent, 0.14) }}>
            Live
          </div>
        </div>

        {/* radar rings around the shield */}
        <svg width={sw} height={400 * k} style={{ position: "absolute", left: 0, top: 0, opacity: home }}>
          <defs>
            <linearGradient id="s03sweep" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor={c.accent} stopOpacity={0} />
              <stop offset="1" stopColor={c.accent} stopOpacity={0.45} />
            </linearGradient>
          </defs>
          {[1, 0.66].map((r) => (
            <circle key={r} cx={sw / 2} cy={200 * k} r={88 * k * r} fill="none" stroke={alpha(c.accent, 0.3)} strokeWidth={2} />
          ))}
          <g transform={`rotate(${sweep} ${sw / 2} ${200 * k})`}>
            <path d={`M ${sw / 2} ${200 * k} L ${sw / 2 + 88 * k} ${200 * k} A ${88 * k} ${88 * k} 0 0 0 ${sw / 2 + 88 * k * Math.cos(-0.9)} ${200 * k + 88 * k * Math.sin(-0.9)} Z`} fill="url(#s03sweep)" />
          </g>
        </svg>

        {/* the shield: the splash, then the heart of the radar */}
        <div
          style={{
            position: "absolute",
            left: sw / 2 - shieldSize / 2,
            top: shieldY - shieldSize / 2,
            width: shieldSize,
            height: shieldSize,
            display: "grid",
            placeItems: "center",
            color: c.accent,
            fontSize: shieldSize * 0.8,
            opacity: splash,
            filter: `drop-shadow(0 0 ${18 * k * (0.7 + 0.3 * drift(t, 6, 1.4))}px ${alpha(c.accent, 0.8)})`,
          }}
        >
          <FaShieldHalved />
        </div>

        {/* splash name */}
        <div
          style={{
            position: "absolute",
            top: 470 * k,
            width: "100%",
            textAlign: "center",
            fontSize: 40 * k,
            fontWeight: 800,
            color: "#ffffff",
            ...rise(appear(t, T.splash + 0.4, 0.6) * (1 - home), 16),
          }}
        >
          Fin<span style={{ color: c.accent }}>Shield</span>
        </div>

        {/* status line under the radar */}
        <div style={{ position: "absolute", top: 300 * k, width: "100%", textAlign: "center", fontSize: 20 * k, fontWeight: 700, color: "#ffffff", opacity: home }}>
          Watching {watched} of 4 accounts
        </div>

        {/* the warning */}
        <div
          style={{
            position: "absolute",
            top: 338 * k,
            left: 16 * k,
            right: 16 * k,
            ...rise(alertP, 20),
            background: "#ffffff",
            borderRadius: 18 * k,
            padding: `${12 * k}px ${14 * k}px`,
            display: "flex",
            alignItems: "center",
            gap: 12 * k,
            boxShadow: `0 0 0 ${2 * k}px ${alpha(c.warn, 0.6 + 0.4 * drift(t, 8, 2))}`,
          }}
        >
          <div style={{ width: 44 * k, height: 44 * k, borderRadius: 12 * k, background: alpha(c.warn, 0.18), color: c.warn, display: "grid", placeItems: "center", fontSize: 22 * k, flex: "none" }}>
            <FaTriangleExclamation />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 19 * k, fontWeight: 800, color: c.cardText, whiteSpace: "nowrap" }}>Suspicious payment</div>
            <div style={{ fontSize: 16 * k, color: c.cardMuted, whiteSpace: "nowrap" }}>UPI · ₹1,999 · just now</div>
          </div>
        </div>

        {/* the accounts inside the app */}
        <div style={{ position: "absolute", top: 438 * k, left: 16 * k, right: 16 * k, opacity: home }}>
          {ACCOUNTS.map((a, i) => {
            const l = linked(i)
            return (
              <div
                key={a.name}
                style={{
                  height: 52 * k,
                  display: "flex",
                  alignItems: "center",
                  gap: 10 * k,
                  borderTop: i ? `1px solid ${alpha("#ffffff", 0.1)}` : "none",
                  color: "#ffffff",
                  fontSize: 18 * k,
                  fontWeight: 600,
                }}
              >
                <span style={{ color: alpha("#ffffff", 0.6), fontSize: 18 * k, width: 22 * k }}>{a.icon}</span>
                <span style={{ flex: 1 }}>{a.name}</span>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6 * k,
                    fontSize: 15 * k,
                    fontWeight: 700,
                    color: l > 0.5 ? c.accent : alpha("#ffffff", 0.4),
                    padding: `${4 * k}px ${10 * k}px`,
                    borderRadius: 14 * k,
                    background: alpha(c.accent, 0.14 * l),
                  }}
                >
                  {l > 0.5 ? <FaCheck /> : null}
                  {l > 0.5 ? "Watching" : "…"}
                </span>
              </div>
            )
          })}
        </div>

        {/* all day */}
        <div
          style={{
            position: "absolute",
            top: 660 * k,
            left: 16 * k,
            right: 16 * k,
            ...rise(allDay, 14),
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10 * k,
            padding: `${10 * k}px 0`,
            borderRadius: 16 * k,
            background: alpha(c.accent, 0.16 + 0.08 * drift(t, 9, 1.5)),
            color: c.accent,
            fontSize: 20 * k,
            fontWeight: 800,
          }}
        >
          <FaClock /> On guard all day
        </div>
      </Phone>
    </>
  )
}
