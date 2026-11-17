import React from "react"

import { appear, Atlas, tween, when, type SceneProps } from "../../src/kit"
import { Chart, fit, INK, Lines, Sea, Ships, Tag, tagAt, Trail } from "./shared"

/**
 * s36, the figures ease and recover. The same map and chart as s32, with January and June already on it. The
 * line falls to September's point as its figure is spoken, then rises to October's. The caption gives each.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const sep = when(voice, "one point six four", seconds * 0.26)
  const oct = when(voice, "then recovered", seconds * 0.62)
  const L = tagAt(tall, 84)
  const P = tall ? { left: 70, top: 280, width: 940, height: 470 } : { left: 1130, top: 96, width: 690, height: 430 }
  const view = fit({ lon: 43, lat: 35, span: 88 }, tall, 58, 30)
  const shown = 2 + tween(t, [sep - 0.5, sep + 0.5], [0, 1], "inOut") + tween(t, [oct, oct + 1.3], [0, 1], "inOut")
  return (
    <>
      <Sea W={W} H={H} x={0.6} y={0.6} />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.34 }, { code: "RUS", colour: INK.red, fill: 0.14 }]} />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="russia" p={1} colour={INK.red} width={tall ? 8 : 6} />
        <Trail view={view} W={W} H={H} name="blacksea" p={1} colour={INK.red} width={tall ? 8 : 6} />
        <Trail view={view} W={W} H={H} name="gulf" p={1} colour={INK.amber} width={tall ? 7 : 5} />
        <Ships view={view} W={W} H={H} name="russia" t={t + 30} from={0} colour={INK.red} count={10} speed={0.05} />
        <Ships view={view} W={W} H={H} name="blacksea" t={t + 30} from={0} colour={INK.red} count={9} speed={0.06} />
      </Lines>
      <Chart c={c} left={P.left} top={P.top} width={P.width} height={P.height} title="Russian crude arrivals in India · 2026" source="Million barrels a day · S&P Global Commodities at Sea, as reported" points={[[0, 1.17, "1.17M"], [5, 2.43, "2.43M"], [8, 1.64, "1.64M"], [9, 2.1, "~2.1M"]]} shown={shown} p={appear(t, 0, 0.5)} />
      <Tag c={c} t={t} from={0.4} to={oct} left={L.left} top={L.top} size={L.size} small="Russian arrivals eased to around">
        September: 1.64 million
      </Tag>
      <Tag c={c} t={t} from={oct + 0.1} to={seconds + 1} left={L.left} top={L.top} size={L.size} small="Then recovered" colour={INK.red}>
        October: nearly 2.1 million
      </Tag>
    </>
  )
}
