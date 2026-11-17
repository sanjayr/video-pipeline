import React from "react"

import { alpha, Atlas, between, Rise, tween, viewBetween, when, type SceneProps } from "../../src/kit"
import { caps, fit, INK, Lines, Sea, Tag, Trail } from "./shared"

/**
 * s07, what the story is about. Close on the Gulf: the amber line runs from the head of the Gulf, through the
 * strait, to India. The caption says it is no longer about the cheapest barrel; then five things take its place
 * as a list, each arriving as it is spoken, white and amber by turns.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const list = when(voice, "sanctions", seconds * 0.36)
  const words: [string, string, number][] = [
    ["Sanctions", "sanctions", 0.36],
    ["Wars", "wars", 0.46],
    ["Shipping routes", "shipping", 0.54],
    ["Refinery economics", "refinery", 0.66],
    ["Great-power interests", "interests", 0.8],
  ]
  const L = tall ? { tag: { left: 70, top: 1010, size: 78 }, list: { left: 70, top: 300, size: 76 } } : { tag: { left: 110, top: 742, size: 92 }, list: { left: 110, top: 300, size: 68 } }
  const view = viewBetween(fit({ lon: 54, lat: 22, span: 44 }, tall, 62, 22), fit({ lon: 55.5, lat: 22.5, span: 39 }, tall, 63, 22), tween(t, [0, seconds], [0, 1], "inOut"))
  return (
    <>
      <Sea W={W} H={H} x={0.5} y={0.55} colour="#3A2A12" />
      <Atlas c={c} W={W} H={H} view={view} lit={[{ code: "IND", colour: INK.amber, fill: 0.34 }]} />
      <Lines W={W} H={H}>
        <Trail view={view} W={W} H={H} name="gulf" p={tween(t, [0.2, Math.max(2.4, list)], [0, 1], "inOut")} colour={INK.amber} width={tall ? 9 : 7} />
      </Lines>
      <Tag c={c} t={t} from={0.3} to={list} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="India's oil story is no longer">
        Just the cheapest barrel
      </Tag>
      {words.map(([shown, spoken, share], i) => (
        <div key={shown} style={{ ...caps(c, L.list.size), position: "absolute", left: L.list.left, top: L.list.top + i * L.list.size * 1.24, color: i % 2 ? INK.amber : c.text, textShadow: `0 2px 24px ${alpha(c.bg, 0.9)}` }}>
          <Rise p={between(t, when(voice, spoken, seconds * share), seconds + 1)}>{shown}</Rise>
        </div>
      ))}
    </>
  )
}
