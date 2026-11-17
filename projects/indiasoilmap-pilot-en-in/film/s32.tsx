import React from "react"

import { appear, Atlas, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { Chart, fit, INK, Lines, Sea, Ships, Tag, tagAt, Trail } from "./shared"

/**
 * s32, the surge in figures. Over the map of the red lanes a chart opens in the corner: Russian arrivals in
 * India through 2026. January's point lands with its figure; the line then climbs to June's as that figure is
 * spoken, and more tankers join the lanes. The caption gives each month and figure in turn.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const jan = when(voice, "one point one seven", seconds * 0.3)
  const june = when(voice, "By June", seconds * 0.5)
  const figure = when(voice, "two point four three", seconds * 0.62)
  const L = tagAt(tall, 84)
  const P = tall ? { left: 70, top: 280, width: 940, height: 470 } : { left: 1130, top: 96, width: 690, height: 430 }
  const view = fit({ lon: 43, lat: 35, span: 88 }, tall, 58, 30)
  const shown = tween(t, [jan - 0.2, jan + 0.3], [0, 1], "out") + tween(t, [june, figure + 0.4], [0, 1], "inOut")
  return (
    <>
      <Sea W={W} H={H} x={0.6} y={0.6} />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.34 }, { code: "RUS", colour: INK.red, fill: 0.14 }]} />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="russia" p={1} colour={INK.red} width={tall ? 8 : 6} />
        <Trail view={view} W={W} H={H} name="blacksea" p={1} colour={INK.red} width={tall ? 8 : 6} />
        <Ships view={view} W={W} H={H} name="russia" t={t + 30} from={0} colour={INK.red} count={8} speed={0.05} />
        <Ships view={view} W={W} H={H} name="blacksea" t={t + 30} from={0} colour={INK.red} count={7} speed={0.06} />
        <Ships view={view} W={W} H={H} name="russia" t={t + 3.3} from={june + 3.3} colour={INK.red} count={8} speed={0.05} />
        <Ships view={view} W={W} H={H} name="blacksea" t={t + 4.1} from={june + 4.1} colour={INK.red} count={7} speed={0.06} />
      </Lines>
      <Chart c={c} left={P.left} top={P.top} width={P.width} height={P.height} title="Russian crude arrivals in India · 2026" source="Million barrels a day · S&P Global Commodities at Sea, as reported" points={[[0, 1.17, "1.17M"], [5, 2.43, "2.43M"]]} shown={shown} p={appear(t, 0.4, 0.6)} />
      <Tag c={c} t={t} from={0.5} to={june} left={L.left} top={L.top} size={L.size} small="Russian crude discharged in India">
        January 2026: 1.17 million
      </Tag>
      <Tag c={c} t={t} from={june + 0.1} to={seconds + 1} left={L.left} top={L.top} size={L.size} small="Surged to around" colour={INK.red}>
        June: 2.43 million
      </Tag>
    </>
  )
}
