import React from "react"

import { alpha, between, Camera, carousel, Label, mix, Rise, tween, type SceneProps } from "../src/kit"

const TILES = ["Classic", "Festive", "Minimal", "Bold", "Pastel"]

/**
 * TECHNIQUE SCENE "gallery" (8 seconds): five things of one kind, one in front at a time.
 *
 * The motif is the frame in front. Five tiles stand in a row seen in depth; the row travels, pausing on each,
 * and the name of whichever is in front is set large in one fixed place; the last one stays and the others leave.
 *
 * What to take from it: `carousel` gives every tile its place, size and clearness from one number, `at`; every
 * tile has the same frame; with no pictures in the brief each tile is a flat drawing in the film's colours.
 */
export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  const stops = TILES.map((_, n) => 0.9 + n * 1.15)
  const at = stops.reduce((now, stop, n) => (n === 0 ? 0 : now + tween(t, [stop - 0.55, stop], [0, 1], "inOut")), 0)
  const front = Math.round(at)
  const tile = tall ? { width: 560, height: 700, top: 760 } : { width: 520, height: 600, top: 380 }
  const head = tall ? { left: 80, top: 220, size: 60 } : { left: 120, top: 90, size: 56 }
  const big = tall ? { left: 80, top: 330, size: 170 } : { left: 120, top: 170, size: 150 }
  const leave = tween(t, [seconds - 0.6, seconds - 0.2], [1, 0], "in")
  const places = carousel(TILES.length, at)
  return (
    <Camera t={t} seconds={seconds} W={W} H={H} move="push" amount={0.04}>
      <div style={{ position: "absolute", left: head.left, top: head.top, fontFamily: c.look.display, fontWeight: 500, fontSize: head.size, color: c.muted }}>
        <Rise p={between(t, 0.3, seconds - 0.5)}>Five designs to choose from</Rise>
      </div>
      {TILES.map((name, n) => (
        <div key={name} style={{ position: "absolute", left: big.left, top: big.top, fontFamily: c.look.display, fontWeight: c.look.weight, letterSpacing: c.look.tracking, fontSize: big.size, lineHeight: 1.05, color: n === TILES.length - 1 ? c.accent : c.text }}>
          <Rise p={between(t, n ? stops[n] - 0.25 : 0.5, n === TILES.length - 1 ? seconds - 0.5 : stops[n + 1] - 0.3, 0.4, 0.2)}>{name}</Rise>
        </div>
      ))}
      {TILES.map((name, n) => {
        const place = places[n]
        const arrive = tween(t, [0.4 + n * 0.08, 1.0 + n * 0.08], [0, 1], "out")
        const tone = mix(c.accent, c.text, n / (TILES.length - 1) * 0.7)
        return (
          <div key={name} style={{ position: "absolute", left: W / 2 - tile.width / 2 + place.x * tile.width, top: tile.top + (1 - arrive) * 60, width: tile.width, height: tile.height, zIndex: place.order, opacity: place.clear * arrive * leave, transform: `scale(${place.scale})`, borderRadius: c.look.radius, background: c.card, border: `2px solid ${c.line}`, boxSizing: "border-box", overflow: "hidden" }}>
            <div style={{ position: "absolute", left: 0, top: 0, right: 0, height: "62%", background: alpha(tone, 0.16) }}>
              <div style={{ position: "absolute", left: "50%", top: "50%", width: tile.width * 0.36, height: tile.width * 0.36, marginLeft: -tile.width * 0.18, marginTop: -tile.width * 0.18, borderRadius: n % 2 ? "50%" : c.look.radius, background: tone, transform: `rotate(${n * 18 - 18}deg)` }} />
            </div>
            <div style={{ position: "absolute", left: 36, bottom: 92, right: 36, height: 16, borderRadius: 8, background: alpha(c.cardText, 0.75) }} />
            <div style={{ position: "absolute", left: 36, bottom: 50, width: "46%", height: 12, borderRadius: 6, background: alpha(c.cardText, 0.3) }} />
          </div>
        )
      })}
      <div style={{ position: "absolute", left: head.left, top: tall ? H - 150 : H - 100, opacity: between(t, 1.0, seconds - 0.5) }}>
        <Label c={c} size={tall ? 26 : 24}>{`Sample designs · ${front + 1} of ${TILES.length}`}</Label>
      </div>
    </Camera>
  )
}
