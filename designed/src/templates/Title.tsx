import React from "react"

import { Fit, Rise } from "../Fit"
import { alpha, enter, leading, pace, type Brand, type Layout } from "../lib"

/** A headline with an optional second line. Left-aligned on wide canvases, centred on tall and square ones. */
export const Title: React.FC<{
  headline: string
  subline?: string
  brand: Brand
  box: Layout
  t: number
  seconds: number
  language: string
}> = ({ headline, subline, brand, box, t, seconds, language }) => {
  const { safe, short, landscape } = box
  const k = pace(seconds, 1.45)
  const bar = enter(t, -0.25 * k, 0.9 * k)
  const head = enter(t, -0.2 * k, 1.0 * k)
  const sub = enter(t, 0.35 * k, 1.0 * k)

  const width = landscape ? Math.min(safe.w, box.width * 0.74) : safe.w
  const headMax = short * (landscape ? 0.115 : 0.105)
  const subMax = headMax * 0.42
  const gap = short * 0.035
  const barHeight = Math.max(6, short * 0.008)
  const subHeight = subline ? Math.min(safe.h * 0.26, subMax * leading(language, 1.4) * 3.2) : 0
  const headHeight = safe.h - barHeight - gap - (subline ? subHeight + gap * 0.8 : 0)
  const align = landscape ? "left" : "center"

  return (
    <div
      style={{
        position: "absolute",
        left: safe.x,
        top: safe.y,
        width: safe.w,
        height: safe.h,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: landscape ? "flex-start" : "center",
        textAlign: align,
      }}
    >
      <div
        style={{
          width: short * 0.11,
          height: barHeight,
          borderRadius: barHeight,
          background: brand.accent,
          marginBottom: gap,
          transform: `scaleX(${0.25 + 0.75 * bar})`,
          transformOrigin: landscape ? "left center" : "center",
          opacity: 0.4 + 0.6 * bar,
        }}
      />
      <Rise p={head} by={short * 0.035} from={0.15}>
        <Fit
          max={headMax}
          min={headMax * 0.36}
          width={width}
          maxHeight={headHeight}
          fitKey={headline}
          style={{
            color: brand.text,
            fontWeight: 700,
            lineHeight: leading(language, 1.14),
            letterSpacing: "-0.012em",
            textWrap: "balance",
          }}
        >
          <span dir="auto">{headline}</span>
        </Fit>
      </Rise>
      {subline ? (
        <Rise p={sub} by={short * 0.025} style={{ marginTop: gap * 0.8 }}>
          <Fit
            max={subMax}
            min={subMax * 0.55}
            width={landscape ? Math.min(width, box.width * 0.62) : width * 0.94}
            maxHeight={subHeight}
            fitKey={subline}
            style={{
              color: alpha(brand.text, 0.78),
              fontWeight: 400,
              lineHeight: leading(language, 1.4),
              textWrap: "balance",
              margin: landscape ? undefined : "0 auto",
            }}
          >
            <span dir="auto">{subline}</span>
          </Fit>
        </Rise>
      ) : null}
    </div>
  )
}
