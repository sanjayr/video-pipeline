import React from "react"

import { between, Globe, Label, orbit, Rise, Solid, Space, tween, type SceneProps } from "../src/kit"

const CITIES: { name: string; at: [number, number] }[] = [
  { name: "Delhi", at: [77.2, 28.6] },
  { name: "Singapore", at: [103.8, 1.35] },
  { name: "Tokyo", at: [139.7, 35.7] },
  { name: "London", at: [-0.1, 51.5] },
  { name: "New York", at: [-74.0, 40.7] },
]

/**
 * TECHNIQUE SCENE "space" (8 seconds): a globe in real depth.
 *
 * The motif is the globe. Its land arrives as dots while it turns from India towards the Atlantic; a pin lands on
 * each city as that city comes round to face the camera; a ring tilts into place round it. The camera circles a
 * little and sinks, so the depth is felt without anything spinning for show.
 *
 * What to take from it: one solid subject, large; the eye moves slowly on an `orbit`; every angle is a `tween` of
 * `t`; type is ordinary flat type laid over the space, never 3D letters; the tall stage stands further back.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const spin = tween(t, [0.2, seconds - 0.6], [77, -50], "inOut")
  const land = tween(t, [0.2, 2.2], [0, 1], "out")
  const eye = orbit(tween(t, [0, seconds], [-14, 10], "inOut"), tall ? 17.5 : 10.5, tween(t, [0, seconds], [3.4, 1.2], "inOut"))
  const ring = tween(t, [3.2, 4.6], [0, 1], "out")
  const pins = CITIES.map((city, n) => ({ at: city.at, size: 0.045 * tween(t, [1.6 + n * 0.9, 2.1 + n * 0.9], [0, 1], "out") })).filter((pin) => pin.size > 0)
  const head = tall ? { left: 70, top: 210, size: 96 } : { left: 110, top: 100, size: 92 }
  return (
    <>
      <Space W={W} H={H} eye={eye} target={[tall ? 0 : -2.7, tall ? 2.3 : 0.5, 0]}>
        <Globe c={c} spin={spin} p={land} pins={pins} />
        <Solid shape="ring" size={[3.5, 0.035]} rotation={[90 - 22 * ring, 0, 12]} scale={0.6 + 0.4 * ring} colour={c.accent} opacity={ring} />
      </Space>
      <div style={{ position: "absolute", left: head.left, top: head.top, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: head.size, lineHeight: 1.08, color: c.text }}>
        <div><Rise p={between(t, 0.4, seconds - 0.5)}>Five cities.</Rise></div>
        <Rise p={between(t, 0.75, seconds - 0.4)}>
          <span style={{ color: c.accent }}>One</span> working day.
        </Rise>
      </div>
      <div style={{ position: "absolute", left: head.left, top: head.top + head.size * 2.5, opacity: tween(t, [1.4, 2], [0, 1]) * tween(t, [seconds - 0.7, seconds - 0.3], [1, 0], "in") }}>
        <Label c={c} size={tall ? 26 : 24}>Sample cities</Label>
      </div>
    </>
  )
}
