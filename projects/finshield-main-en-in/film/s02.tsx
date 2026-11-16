import React from "react"
import { FaBatteryQuarter, FaBuildingColumns, FaCheck, FaCreditCard, FaEyeSlash, FaLayerGroup, FaPiggyBank, FaWallet } from "react-icons/fa6"

import { alpha, appear, Box, Card, drift, ease, Headline, IconTile, mix, rise, type SceneProps } from "../../src/kit"

// The order the narrator speaks it: hard-earned salary, suspicious payments hiding, many accounts, tiring to check.
const T = { card0: 0.4, salary: 1.0, countTo: 3.0, spread: 3.6, more: 4.1, many: 4.6, hide: 5.6, miss: 6.0, check: 7.2, step: 0.6, tired: 7.4 }

type Row = { label: string; amount: string; credit?: boolean; odd?: boolean }
type Account = { name: string; icon: React.ReactNode; balance: string; rows: Row[] }

const ACCOUNTS: Account[] = [
  {
    name: "Salary account",
    icon: <FaBuildingColumns />,
    balance: "₹85,000",
    rows: [
      { label: "Salary credited", amount: "+₹85,000", credit: true },
      { label: "Rent", amount: "−₹22,000" },
      { label: "UPI payment", amount: "−₹1,999", odd: true },
      { label: "Groceries", amount: "−₹3,450" },
    ],
  },
  {
    name: "Savings",
    icon: <FaPiggyBank />,
    balance: "₹1,20,000",
    rows: [
      { label: "Transfer in", amount: "+₹10,000", credit: true },
      { label: "SIP", amount: "−₹5,000" },
      { label: "Interest", amount: "+₹300", credit: true },
      { label: "Online payment", amount: "−₹2,499", odd: true },
    ],
  },
  {
    name: "Credit card",
    icon: <FaCreditCard />,
    balance: "₹14,500",
    rows: [
      { label: "Fuel", amount: "−₹2,000" },
      { label: "Card payment", amount: "−₹3,999", odd: true },
      { label: "Online order", amount: "−₹1,250" },
      { label: "Food", amount: "−₹650" },
    ],
  },
  {
    name: "Wallet",
    icon: <FaWallet />,
    balance: "₹2,000",
    rows: [
      { label: "Recharge", amount: "−₹299" },
      { label: "Metro", amount: "−₹500" },
      { label: "Cashback", amount: "+₹50", credit: true },
      { label: "Transfer out", amount: "−₹999", odd: true },
    ],
  },
]

export default function Scene({ t, tall, c }: SceneProps) {
  // ---------- layout per stage ----------
  const grid = tall ? { left: 70, top: 380, width: 940, height: 760, gap: 26 } : { left: 720, top: 230, width: 1090, height: 670, gap: 30 }
  const cw = (grid.width - grid.gap) / 2
  const ch = (grid.height - grid.gap) / 2
  const slot = (i: number) => ({ x: grid.left + (i % 2) * (cw + grid.gap), y: grid.top + Math.floor(i / 2) * (ch + grid.gap) })
  const big = 1.5
  const bigAt = { x: grid.left + grid.width / 2 - (cw * big) / 2, y: grid.top + grid.height / 2 - (ch * big) / 2 }

  const fs = tall ? { name: 32, row: 25, amt: 27, bal: 30 } : { name: 30, row: 24, amt: 26, bal: 28 }

  // salary arriving on the first account
  const salary = appear(t, T.salary, 0.6)
  const counted = ease(t, [T.salary + 0.2, T.countTo], [0, 1])
  const glow = 0.7 + 0.3 * drift(t, 2, 1.6)

  // the first card shrinks into its place as the other accounts arrive
  const spread = ease(t, [T.spread, T.spread + 0.9], [0, 1])

  // the suspicious rows show themselves briefly, then blend back in
  const reveal = Math.min(appear(t, T.hide, 0.5), 1 - appear(t, T.hide + 1.0, 0.8))
  // after the check, a quiet red dot says they were missed
  const missed = appear(t, T.check + 4 * T.step + 0.3, 0.8) * (0.55 + 0.45 * drift(t, 5, 2))

  // checking each account in turn; energy drains while doing it
  const checkPos = Math.max(0, Math.min(3.999, (t - T.check) / T.step))
  const lens = appear(t, T.check - 0.3, 0.5) * (1 - appear(t, T.check + 4 * T.step, 0.6))
  const energy = 1 - ease(t, [T.check, T.check + 4 * T.step + 0.4], [0, 0.82])

  const lensPos = (() => {
    const i = Math.floor(checkPos)
    const f = ease(checkPos - i, [0, 0.55], [0, 1])
    const a = slot(i)
    const b = slot(Math.min(3, i + 1))
    const moving = i < 3 ? ease(checkPos - i, [0.7, 1], [0, 1]) : 0
    return {
      x: a.x + cw * (0.3 + 0.4 * f) + (b.x - a.x) * moving,
      y: a.y + ch * 0.55 + (b.y - a.y) * moving,
    }
  })()

  const cards = ACCOUNTS.map((acc, i) => {
    const s = slot(i)
    let x = s.x
    let y = s.y
    let scale = 1
    let p = appear(t, T.more + (i - 1) * 0.25, 0.6)
    if (i === 0) {
      p = appear(t, T.card0, 0.7)
      x = bigAt.x + (s.x - bigAt.x) * spread
      y = bigAt.y + (s.y - bigAt.y) * spread
      scale = big + (1 - big) * spread
    }
    const done = appear(t, T.check + (i + 0.85) * T.step, 0.3)
    const tiredDim = 1 - 0.25 * done * appear(t, T.check + 4 * T.step, 0.8)

    return (
      <Card
        key={acc.name}
        c={c}
        left={x}
        top={y}
        width={cw}
        height={ch}
        radius={24}
        style={{
          ...rise(p, 30),
          opacity: p * tiredDim,
          transform: `translate3d(0, ${((1 - p) * 30).toFixed(2)}px, 0) scale(${scale})`,
          transformOrigin: "0 0",
          padding: tall ? "24px 24px" : "20px 28px",
          boxSizing: "border-box",
        }}
      >
        {/* header: bank, name, balance, and a tick once checked */}
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <IconTile colour={c.cardText} size={tall ? 50 : 50} style={{ fontSize: 24 }}>
            {acc.icon}
          </IconTile>
          <div style={{ flex: 1, fontSize: fs.name, fontWeight: 800, color: c.cardText, whiteSpace: "nowrap" }}>{acc.name}</div>
          {done > 0.01 ? (
            <div style={{ width: 40, height: 40, borderRadius: 20, background: c.good, color: "#fff", display: "grid", placeItems: "center", opacity: done, fontSize: 20 }}>
              <FaCheck />
            </div>
          ) : null}
        </div>
        <div style={{ marginTop: 6, marginLeft: 64, fontSize: fs.bal - 4, color: c.cardMuted, fontWeight: 600 }}>
          Balance {i === 0 ? "₹" + Math.round(85000 * counted).toLocaleString("en-IN") : acc.balance}
        </div>

        {/* transactions: the odd one looks just like the rest */}
        <div style={{ marginTop: tall ? 10 : 12 }}>
          {acc.rows.map((r, j) => {
            const isSalary = i === 0 && j === 0
            const rp = isSalary ? salary : 1
            const hot = r.odd ? reveal : 0
            const hl = isSalary ? salary * (1 - 0.6 * spread) : 0
            return (
              <div
                key={r.label}
                style={{
                  ...rise(rp, 14),
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  height: tall ? 56 : 44,
                  padding: "0 12px",
                  borderTop: j ? `1px solid ${c.line}` : "none",
                  borderRadius: 10,
                  background: hot > 0.01 ? alpha(c.bad, 0.12 * hot) : hl > 0.01 ? alpha(c.accent, 0.22 * hl * glow) : "transparent",
                  boxShadow: hot > 0.01 ? `inset 0 0 0 2px ${alpha(c.bad, 0.55 * hot)}` : "none",
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 5,
                    flex: "none",
                    background: r.odd ? mix(c.line, c.bad, Math.max(hot, missed)) : c.line,
                  }}
                />
                <span style={{ flex: 1, fontSize: fs.row, color: c.cardMuted, whiteSpace: "nowrap", overflow: "hidden" }}>{r.label}</span>
                <span
                  style={{
                    fontSize: fs.amt,
                    fontWeight: 700,
                    fontVariantNumeric: "tabular-nums",
                    color: r.credit ? c.good : mix(c.cardText, c.bad, hot),
                  }}
                >
                  {r.amount}
                </span>
              </div>
            )
          })}
        </div>
      </Card>
    )
  })

  // ---------- the three points ----------
  const pts = tall
    ? { left: 70, top: 1170, width: 940, row: 78, icon: 64, text: 40 }
    : { left: 110, top: 300, width: 560, row: 190, icon: 84, text: 44 }
  const points = [
    { label: "Many accounts", icon: <FaLayerGroup />, at: T.many, dim: 1 },
    { label: "Easy to miss", icon: <FaEyeSlash />, at: T.miss, dim: 0.86 },
    { label: "Tiring to check", icon: <FaBatteryQuarter />, at: T.tired, dim: 0.74 },
  ]

  const energyColour = energy > 0.5 ? mix(c.warn, c.accent, (energy - 0.5) * 2) : mix(c.bad, c.warn, energy * 2)
  const checkedCount = Math.min(4, Math.max(0, Math.floor((t - T.check) / T.step + 0.15)))

  return (
    <>
      <Headline c={c} t={t} tall={tall} at={0.1}>
        <span style={{ color: mix(c.text, c.accent, salary * glow), textShadow: `0 0 ${26 * salary * glow}px ${alpha(c.accent, 0.6 * salary)}` }}>Hard-earned</span> money
      </Headline>

      {cards}

      {/* the magnifier, going account by account */}
      <svg
        width={150}
        height={150}
        viewBox="0 0 150 150"
        style={{ position: "absolute", left: lensPos.x - 55, top: lensPos.y - 55, opacity: lens, overflow: "visible" }}
      >
        <circle cx={55} cy={55} r={44} fill={alpha(c.accent, 0.1)} stroke={c.accent} strokeWidth={9} />
        <line x1={88} y1={88} x2={132} y2={132} stroke={c.accent} strokeWidth={16} strokeLinecap="round" />
      </svg>

      {points.map((pt, i) => {
        const p = appear(t, pt.at, 0.6)
        const isTired = i === 2
        return (
          <Box
            key={pt.label}
            left={pts.left}
            top={pts.top + i * pts.row}
            width={pts.width}
            height={pts.row - 10}
            style={{ ...rise(p, 26), opacity: p * pt.dim }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
              <IconTile colour={c.accent} size={pts.icon} style={{ fontSize: pts.icon * 0.46 }}>
                {pt.icon}
              </IconTile>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: pts.text, fontWeight: 800, color: c.text, whiteSpace: "nowrap" }}>{pt.label}</div>
                {!tall && isTired ? (
                  <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 14 }}>
                    <div style={{ flex: 1, height: 16, borderRadius: 8, background: alpha(c.text, 0.15), overflow: "hidden" }}>
                      <div style={{ width: `${energy * 100}%`, height: "100%", borderRadius: 8, background: energyColour }} />
                    </div>
                    <div style={{ fontSize: 28, fontWeight: 700, color: c.muted, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{checkedCount} of 4</div>
                  </div>
                ) : null}
              </div>
              {tall && isTired ? (
                <div style={{ display: "flex", alignItems: "center", gap: 14, width: 330 }}>
                  <div style={{ flex: 1, height: 18, borderRadius: 9, background: alpha(c.text, 0.15), overflow: "hidden" }}>
                    <div style={{ width: `${energy * 100}%`, height: "100%", borderRadius: 9, background: energyColour }} />
                  </div>
                  <div style={{ fontSize: 34, fontWeight: 700, color: c.muted, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{checkedCount} of 4</div>
                </div>
              ) : null}
            </div>
          </Box>
        )
      })}
    </>
  )
}
