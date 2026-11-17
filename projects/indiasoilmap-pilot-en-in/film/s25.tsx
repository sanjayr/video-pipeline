import React from "react"

import { appear, Atlas, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { fit, INK, Lines, Place, Sea, Ships, Tag, tagAt, Trail } from "./shared"

/**
 * s25, who depends on it. The camera pulls back to the whole Gulf. Each exporter lights in amber as it is named
 * and sends a lane from its coast to the strait, until five lanes meet at the one gap. Tankers run them all.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const who: [string, string, string, string, [number, number], number][] = [
    ["SAU", "saudi", "Saudi", "Saudi Arabia", [46, 27.2], 0.02],
    ["IRQ", "gulf", "Iraq", "Iraq", [45.2, 31.4], 0.16],
    ["KWT", "kuwait", "Kuwait", "Kuwait", [47.6, 29.4], 0.26],
    ["QAT", "qatar", "Qatar", "Qatar", [51.2, 25.3], 0.36],
    ["ARE", "uae", "UAE", "UAE", [54.3, 23.6], 0.46],
  ]
  const at = who.map(([, , spoken, , , share]) => when(voice, spoken, seconds * share))
  const L = tagAt(tall)
  const view = viewBetween(fit({ lon: 56.2, lat: 25.6, span: 15 }, tall, 56.4, 26), fit({ lon: 51.5, lat: 26.6, span: 24 }, tall, 52, 26.6), tween(t, [0, 2.4], [0, 1], "inOut"))
  return (
    <>
      <Sea W={W} H={H} x={0.5} y={0.5} />
      <Atlas c={c} W={W} H={H} view={view} lit={who.map(([code], i) => ({ code, colour: INK.amber, p: appear(t, at[i] - 0.2, 0.6), fill: 0.26 }))} />
      <Lines W={W} H={H}>
        {who.map(([, lane], i) => (
          <React.Fragment key={lane}>
            <Trail view={view} W={W} H={H} name={lane} p={tween(t, [at[i], at[i] + 1.2], [0, 1], "inOut")} colour={INK.amber} width={tall ? 9 : 7} />
            <Ships view={view} W={W} H={H} name={lane} t={t} from={at[i] + 1.2} colour={INK.amber} count={2} speed={0.16} r={6} />
          </React.Fragment>
        ))}
      </Lines>
      {who.map(([code, , , shown, place], i) => (
        <Place key={code} c={c} view={view} W={W} H={H} at={place} p={appear(t, at[i], 0.5)} colour={INK.amber}>{shown}</Place>
      ))}
      <Tag c={c} t={t} from={Math.max(at[4] + 0.4, seconds * 0.55)} to={seconds + 1} left={L.left} top={L.top} size={L.size} small="All depend heavily on this water for">
        Energy exports
      </Tag>
    </>
  )
}
