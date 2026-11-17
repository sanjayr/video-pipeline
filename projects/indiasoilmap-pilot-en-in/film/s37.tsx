import React from "react"

import { alpha, appear, Atlas, between, Rise, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { caps, Card, fit, INK, Lines, Sea, Ships, Trail } from "./shared"

/**
 * s37, the record. A card on the dark announces a milestone; then the map comes up on India with both lanes
 * arriving, red from Russia and amber from the Gulf, both busy, and a panel in the corner counts India's total
 * imports to the record figure. Its source runs along the bottom.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const total = when(voice, "India's total", seconds * 0.4)
  const record = when(voice, "five point five four", seconds * 0.72)
  const P = tall ? { left: 70, top: 290, size: 150 } : { left: 110, top: 120, size: 170 }
  const view = viewBetween(fit({ lon: 62, lat: 22, span: 62 }, tall, 70, 21), fit({ lon: 64, lat: 21.5, span: 54 }, tall, 72, 21), tween(t, [total, seconds], [0, 1], "inOut"))
  const count = tween(t, [record - 0.5, record + 0.5], [4.6, 5.54], "out")
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: appear(t, total - 0.2, 0.8) }}>
        <Sea W={W} H={H} x={0.4} y={0.6} />
        <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.45 }]} />
        <Lines W={W} H={H}>
          <Trail view={view} W={W} H={H} name="russia" p={1} colour={INK.red} width={tall ? 8 : 6} />
          <Trail view={view} W={W} H={H} name="gulf" p={1} colour={INK.amber} width={tall ? 8 : 6} />
          <Ships view={view} W={W} H={H} name="russia" t={t + 30} from={0} colour={INK.red} count={10} speed={0.05} />
          <Ships view={view} W={W} H={H} name="gulf" t={t + 30} from={0} colour={INK.amber} count={5} speed={0.1} />
        </Lines>
        <div style={{ position: "absolute", left: P.left - 30, top: P.top - 26, padding: "26px 40px 30px 30px", background: alpha(c.bg, 0.84), borderRadius: 8 }}>
          <div style={{ ...caps(c, P.size * 0.3), color: INK.amber, letterSpacing: "0.06em" }}>Record</div>
          <div style={{ ...caps(c, P.size), color: c.text, fontVariantNumeric: "tabular-nums" }}>
            <Rise p={between(t, record - 0.6, seconds + 1)}>≈{count.toFixed(2)}M</Rise>
          </div>
          <div style={{ fontFamily: c.look.mono, fontSize: 22, letterSpacing: "0.2em", textTransform: "uppercase", color: alpha(c.text, 0.65), marginTop: 6 }}>India’s total crude imports · barrels a day</div>
        </div>
        <div style={{ position: "absolute", left: tall ? 70 : 110, top: tall ? H - 690 : H - 190, fontFamily: c.look.mono, fontSize: 20, letterSpacing: "0.06em", color: alpha(c.text, 0.5), opacity: appear(t, record, 0.6) }}>
          October 2026 · Source: S&P Global Commodities at Sea, as reported
        </div>
      </div>
      <Card c={c} t={t} from={0.2} to={total - 0.1} W={W} top={tall ? 760 : 440} size={tall ? 84 : 110} small="Another">
        Extraordinary milestone
      </Card>
    </>
  )
}
