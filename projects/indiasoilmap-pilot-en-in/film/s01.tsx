import React from "react"

import { alpha, appear, mix, tween, when, type SceneProps } from "../../src/kit"
import { INK, Sea, Tag } from "./shared"

/**
 * s01, the tanker. The motif of the film is the route line in the colour of where the oil comes from; here it is
 * the red line along the tanker's hull, which fills as the ship is loaded. The ship comes out of the dark, sails,
 * and the figure rises above it; the scene leaves into the dark sea that the map of s02 comes out of.
 */
export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const say = when(voice, "two million", seconds * 0.38)
  const leave = seconds - 0.45
  const L = tall
    ? { ship: { left: 40, top: 930, width: 1000 }, tag: { left: 70, top: 320, size: 104 } }
    : { ship: { left: 320, top: 440, width: 1280 }, tag: { left: 110, top: 130, size: 124 } }
  const out = 1 - tween(t, [leave, seconds - 0.05], [0, 1], "in")
  const sail = tween(t, [0, seconds], [-70, 70], "linear")
  const load = tween(t, [0.3, Math.max(1.6, say + 1.0)], [0, 1], "inOut")
  const hull = mix(c.bg, c.text, 0.2)
  const house = mix(c.bg, c.text, 0.27)
  const lights = appear(t, 0.5, 0.8)
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: out }}>
      <Sea W={W} H={H} x={0.5} y={tall ? 0.56 : 0.62} />
      <svg width={L.ship.width} height={L.ship.width * 0.24} viewBox="0 0 1000 240" style={{ position: "absolute", left: L.ship.left + sail, top: L.ship.top, overflow: "visible", opacity: appear(t, 0.05, 0.9) }}>
        {/* the water */}
        <rect x={-600} y={182} width={2200} height={3} fill={alpha(c.text, 0.16)} />
        <rect x={45} y={188} width={910 * load} height={26} fill={alpha(INK.red, 0.12)} />
        {/* the house at the stern, its funnel and its lit windows */}
        <rect x={96} y={14} width={26} height={30} fill={house} />
        <rect x={60} y={42} width={96} height={82} fill={house} />
        <rect x={48} y={60} width={120} height={7} fill={house} />
        {[54, 78].map((y) => [72, 86, 100, 114, 128, 142].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width={7} height={7} fill="#FFD9A0" opacity={lights} />))}
        <rect x={103} y={4} width={5} height={5} fill={INK.red} opacity={lights} />
        {/* the deck: pipes, posts and the mast at the bow */}
        <rect x={176} y={108} width={760} height={6} fill={house} />
        {Array.from({ length: 13 }, (_, i) => <rect key={i} x={190 + i * 58} y={100} width={6} height={22} fill={house} />)}
        <rect x={926} y={76} width={5} height={46} fill={house} />
        {/* the hull, and the red line along it: the load */}
        <path d="M20,122 L990,122 L956,182 L46,182 Z" fill={hull} />
        <rect x={46} y={166} width={910 * load} height={16} fill={INK.red} />
      </svg>
      <Tag c={c} t={t} from={Math.max(0.3, say - 0.5)} to={leave + 0.2} left={L.tag.left} top={L.tag.top} size={L.tag.size} small="Picture a tanker carrying">
        2 million barrels
      </Tag>
    </div>
  )
}
