import React from "react"
import { AbsoluteFill } from "remotion"

import { alpha, lightness, mix, type Brand } from "./lib"

/** Fine grain, the same on every frame, so the soft glows do not show bands after encoding. */
let grainUrl: string | null = null
function grain(): string {
  if (grainUrl !== null) return grainUrl
  const size = 160
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext("2d")
  if (!context) return (grainUrl = "")
  const image = context.createImageData(size, size)
  let seed = 20261115
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    const value = seed >>> 24
    image.data[i] = value
    image.data[i + 1] = value
    image.data[i + 2] = value
    image.data[i + 3] = 10
  }
  context.putImageData(image, 0, 0)
  return (grainUrl = canvas.toDataURL("image/png"))
}

/** The brand background with two slow glows and two thin rings in the accent colour. */
export const Background: React.FC<{ brand: Brand; t: number; width: number; height: number; ground?: string }> = ({ brand, t, width, height, ground = "glow" }) => {
  const short = Math.min(width, height)
  const dark = lightness(brand.background) < 0.5
  if (ground !== "glow") {
    // The grounds of the looks: a solid colour with one quiet light, never two glows and rings. Radial, because a
    // full-frame linear gradient on a dark ground shows bands after encoding.
    const lit = mix(brand.background, dark ? "#ffffff" : "#000000", ground === "deep" ? 0 : 0.045)
    const sunk = mix(brand.background, "#000000", ground === "deep" ? (dark ? 0.45 : 0.07) : ground === "paper" ? 0.04 : 0.2)
    const step = Math.round(short / 13.5)
    const line = alpha(brand.text, dark ? 0.055 : 0.06)
    return (
      <AbsoluteFill style={{ backgroundColor: ground === "deep" ? sunk : brand.background }}>
        <AbsoluteFill style={{ background: `radial-gradient(${short * 1.5}px circle at ${68 + 3 * Math.sin(t * 0.11)}% ${26 + 2 * Math.cos(t * 0.09)}%, ${lit} 0%, ${alpha(brand.background, 0)} 62%)` }} />
        {ground === "flat" || ground === "grid" ? (
          <AbsoluteFill style={{ background: `radial-gradient(${short * 0.9}px circle at 86% 88%, ${alpha(brand.accent, dark ? 0.16 : 0.1)}, ${alpha(brand.accent, 0)} 70%)` }} />
        ) : null}
        {ground === "grid" ? (
          <AbsoluteFill
            style={{
              backgroundImage: `linear-gradient(${line} 1.5px, transparent 1.5px), linear-gradient(90deg, ${line} 1.5px, transparent 1.5px)`,
              backgroundSize: `${step}px ${step}px`,
              WebkitMaskImage: "radial-gradient(ellipse at 60% 45%, #000 25%, transparent 85%)",
              maskImage: "radial-gradient(ellipse at 60% 45%, #000 25%, transparent 85%)",
            }}
          />
        ) : null}
        <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, ${alpha("#000000", 0)} 50%, ${alpha("#000000", dark ? (ground === "deep" ? 0.5 : 0.3) : 0.07)} 100%)` }} />
        <AbsoluteFill style={{ backgroundImage: `url(${grain()})`, opacity: dark ? 1 : 0.6 }} />
      </AbsoluteFill>
    )
  }
  const strength = dark ? 1 : 0.6
  // Very slow drift: a few percent of the canvas over a whole scene.
  const ax = 16 + 5 * Math.sin(t * 0.22)
  const ay = 22 + 4 * Math.cos(t * 0.19)
  const bx = 86 - 5 * Math.sin(t * 0.17 + 1)
  const by = 84 - 4 * Math.cos(t * 0.21 + 2)
  const soft = mix(brand.accent, brand.text, 0.35)
  const ring = (size: number, left: number, top: number, opacity: number): React.CSSProperties => ({
    position: "absolute",
    width: size,
    height: size,
    left: left - size / 2,
    top: top - size / 2,
    borderRadius: "50%",
    border: `${Math.max(1.5, short * 0.0016)}px solid ${alpha(brand.accent, opacity * strength)}`,
  })
  return (
    <AbsoluteFill style={{ backgroundColor: brand.background }}>
      <AbsoluteFill
        style={{
          background: [
            `radial-gradient(${short * 0.95}px circle at ${ax}% ${ay}%, ${alpha(brand.accent, 0.34 * strength)}, ${alpha(brand.accent, 0)} 70%)`,
            `radial-gradient(${short * 0.8}px circle at ${bx}% ${by}%, ${alpha(soft, 0.26 * strength)}, ${alpha(soft, 0)} 70%)`,
          ].join(","),
        }}
      />
      <div style={ring(short * 0.9, width * 0.04 + 14 * Math.sin(t * 0.2), height * 0.98 - 10 * Math.cos(t * 0.16), 0.3)} />
      <div style={ring(short * 0.55, width * 0.04 + 14 * Math.sin(t * 0.2), height * 0.98 - 10 * Math.cos(t * 0.16), 0.18)} />
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at 50% 45%, ${alpha("#000000", 0)} 55%, ${alpha("#000000", dark ? 0.32 : 0.08)} 100%)`,
        }}
      />
      <AbsoluteFill style={{ backgroundImage: `url(${grain()})`, opacity: dark ? 1 : 0.6 }} />
    </AbsoluteFill>
  )
}
