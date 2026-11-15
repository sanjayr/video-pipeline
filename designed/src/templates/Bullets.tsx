import React from "react"

import { Fit, Rise } from "../Fit"
import { alpha, enter, leading, pace, type Brand, type Layout } from "../lib"

/**
 * A heading and two to five points that arrive one after another across the scene.
 * The heading sits left of the logo corner; the points start below it and use the full width.
 */
export const Bullets: React.FC<{
  heading: string
  items: string[]
  brand: Brand
  box: Layout
  t: number
  seconds: number
  language: string
}> = ({ heading, items, brand, box, t, seconds, language }) => {
  const { safe, short, landscape, topPad, logo, pad } = box
  const count = items.length

  // Points are spread over the scene: the first soon after the heading, the last settled 0.6 s before the end.
  const first = Math.min(0.45, seconds * 0.15)
  const length = Math.min(0.7, Math.max(0.15, seconds - 0.75 - first))
  const last = Math.max(first, seconds - 0.75 - length)
  const step = count > 1 ? (last - first) / (count - 1) : 0
  const k = pace(seconds, 0.9)
  const head = enter(t, -0.2 * k, 0.9 * k)

  const top = topPad
  const bottom = safe.y + safe.h
  const regionHeight = bottom - top
  const gap = short * 0.04
  const headWidth = Math.min(logo.left - pad - short * 0.02, landscape ? box.width * 0.62 : safe.w)
  const listWidth = landscape ? Math.min(safe.w, box.width * 0.72) : safe.w
  const headMax = short * 0.074
  // The heading's box is at least as tall as the logo corner, so the points always begin below the logo.
  const headFloor = logo.bottom - top - gap
  const headHeight = Math.max(headFloor, Math.min(regionHeight * 0.24, headMax * leading(language, 1.18) * 3.1))
  const listHeight = regionHeight - headHeight - gap
  const itemMax = Math.min(short * (landscape ? 0.058 : 0.052),(listHeight / count) * 0.42)
  const barHeight = Math.max(5, short * 0.006)

  return (
    <div
      style={{
        position: "absolute",
        left: safe.x,
        top,
        width: safe.w,
        height: regionHeight,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      <div style={{ minHeight: headFloor, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
        <Rise p={head} by={short * 0.03} from={0.15}>
          <Fit
            max={headMax}
            min={headMax * 0.45}
            width={headWidth}
            maxHeight={headHeight - barHeight - short * 0.022}
            fitKey={heading}
            style={{ color: brand.text, fontWeight: 700, lineHeight: leading(language, 1.18), letterSpacing: "-0.01em", textWrap: "balance" }}
          >
            <span dir="auto">{heading}</span>
          </Fit>
          <div
            style={{
              width: short * 0.1,
              height: barHeight,
              borderRadius: barHeight,
              background: brand.accent,
              marginTop: short * 0.022,
              transform: `scaleX(${0.25 + 0.75 * head})`,
              transformOrigin: "left center",
            }}
          />
        </Rise>
      </div>
      <Fit
        max={itemMax}
        min={itemMax * 0.5}
        width={listWidth}
        maxHeight={listHeight}
        fitKey={items.join("\n")}
        style={{ marginTop: gap, color: brand.text, fontWeight: 600, lineHeight: leading(language, 1.3) }}
      >
        {items.map((item, index) => {
          const p = enter(t, first + index * step, length)
          return (
            <div
              key={index}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "0.75em",
                marginTop: index ? "0.72em" : 0,
                opacity: p,
                transform: `translate3d(${((1 - p) * short * 0.03).toFixed(2)}px, 0, 0)`,
              }}
            >
              <span
                style={{
                  flex: "none",
                  width: "1.5em",
                  height: "1.5em",
                  marginTop: `${(leading(language, 1.3) - 1.5) / 2}em`,
                  borderRadius: "0.42em",
                  background: alpha(brand.accent, 0.22),
                  border: `0.07em solid ${alpha(brand.accent, 0.9)}`,
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <svg viewBox="0 0 24 24" style={{ width: "0.86em", height: "0.86em" }}>
                  <path
                    d="M5 12.5l4.5 4.5L19 7.5"
                    fill="none"
                    stroke={brand.text}
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={22}
                    strokeDashoffset={22 * (1 - enter(t, first + index * step + Math.min(0.15, length * 0.2), length))}
                  />
                </svg>
              </span>
              <span dir="auto" style={{ minWidth: 0, flex: 1 }}>
                {item}
              </span>
            </div>
          )
        })}
      </Fit>
    </div>
  )
}
