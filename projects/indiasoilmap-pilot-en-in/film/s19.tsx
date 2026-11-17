import React from "react"

import { Atlas, between, Rise, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { caps, fit, INK, Lines, Sea, Ships, Tag, Trail } from "./shared"

/**
 * s19, what sanctions do. The same map, the red lines still carrying tankers, the amber Gulf line beside them.
 * The caption says oil does not disappear; then four things that do change take the top left as a list, each
 * arriving as it is spoken.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const list = when(voice, "They change", seconds * 0.34)
  const words: [string, string, number][] = [
    ["Where it goes", "where", 0.44],
    ["Who buys it", "who buys", 0.56],
    ["Who carries it", "who carries", 0.68],
    ["Who earns from it", "who makes", 0.8],
  ]
  const L = tall ? { tag: { left: 70, top: 1010, size: 78 }, list: { left: 70, top: 300, size: 76 } } : { tag: { left: 110, top: 742, size: 92 }, list: { left: 110, top: 130, size: 76 } }
  const view = viewBetween(fit({ lon: 43, lat: 35, span: 88 }, tall, 58, 30), fit({ lon: 47, lat: 33, span: 80 }, tall, 60, 28), tween(t, [0, seconds], [0, 1], "inOut"))
  return (
    <>
      <Sea W={W} H={H} x={0.6} y={0.6} />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.34 }]} />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="russia" p={1} colour={INK.red} width={tall ? 8 : 6} />
        <Trail view={view} W={W} H={H} name="blacksea" p={1} colour={INK.red} width={tall ? 8 : 6} />
        <Trail view={view} W={W} H={H} name="gulf" p={1} colour={INK.amber} width={tall ? 7 : 5} dim={0.8} />
        <Ships view={view} W={W} H={H} name="russia" t={t + 20} from={0} colour={INK.red} count={7} speed={0.05} />
        <Ships view={view} W={W} H={H} name="blacksea" t={t + 20} from={0} colour={INK.red} count={6} speed={0.06} />
      </Lines>
      <Tag c={c} t={t} from={0.3} to={list} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="Sanctions">
        Don’t make oil disappear
      </Tag>
      {words.map(([shown, spoken, share], i) => (
        <div key={shown} style={{ ...caps(c, L.list.size), position: "absolute", left: L.list.left, top: L.list.top + i * L.list.size * 1.24, color: i % 2 ? INK.amber : c.text, textShadow: `0 0 26px ${c.bg}, 0 0 8px ${c.bg}` }}>
          <Rise p={between(t, when(voice, spoken, seconds * share), seconds + 1)}>{shown}</Rise>
        </div>
      ))}
    </>
  )
}
