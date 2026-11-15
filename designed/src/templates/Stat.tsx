import React from "react"

import { Fit, Rise } from "../Fit"
import { alpha, countUp, enter, glide, leading, mix, pace, type Brand, type Layout } from "../lib"

/** One big figure that counts up, a label under it and an optional small note. Centred on every canvas. */
export const Stat: React.FC<{
  value: string
  label: string
  note?: string
  brand: Brand
  box: Layout
  t: number
  seconds: number
  language: string
}> = ({ value, label, note, brand, box, t, seconds, language }) => {
  const { safe, short } = box
  const k = pace(seconds, 2.0)
  const appear = enter(t, -0.2 * k, 0.8 * k)
  const counted = glide(t, -0.1 * k, 1.7 * k)
  const labelIn = enter(t, 0.3 * k, 0.9 * k)
  const noteIn = enter(t, 0.7 * k, 0.9 * k)

  const valueMax = short * (box.landscape ? 0.3 : 0.27)
  const labelMax = short * 0.052
  const noteMax = short * 0.034
  const gap = short * 0.03
  const barHeight = Math.max(6, short * 0.008)
  const noteHeight = note ? Math.min(safe.h * 0.16, noteMax * leading(language, 1.4) * 2.2) : 0
  const labelHeight = Math.min(safe.h * 0.26, labelMax * leading(language, 1.3) * 3.2)
  const valueHeight = safe.h - barHeight - labelHeight - noteHeight - gap * (note ? 3.2 : 2.2)
  const width = Math.min(safe.w, box.width * 0.86)
  const figure: React.CSSProperties = {
    whiteSpace: "nowrap",
    fontVariantNumeric: "tabular-nums",
    backgroundImage: `linear-gradient(180deg, ${brand.text} 30%, ${mix(brand.text, brand.accent, 0.5)} 100%)`,
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    color: "transparent",
    // Room for marks above and below the line, which the gradient would otherwise clip.
    padding: "0.08em 0.04em",
  }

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
        alignItems: "center",
        textAlign: "center",
      }}
    >
      <Rise p={appear} by={short * 0.03} from={0.2}>
        <Fit
          max={valueMax}
          min={valueMax * 0.25}
          width={width}
          maxHeight={valueHeight}
          fitKey={value}
          style={{ fontWeight: 700, lineHeight: leading(language, 1.08), letterSpacing: "-0.02em", position: "relative" }}
        >
          {/* The finished figure sets the size and holds the space; the counting figure is drawn over it. */}
          <div dir="auto" style={{ ...figure, visibility: "hidden" }}>
            {value}
          </div>
          <div dir="auto" style={{ ...figure, position: "absolute", inset: 0 }}>
            {countUp(value, counted)}
          </div>
        </Fit>
      </Rise>
      <div
        style={{
          width: short * 0.14,
          height: barHeight,
          borderRadius: barHeight,
          background: brand.accent,
          marginTop: gap * 0.6,
          transform: `scaleX(${0.2 + 0.8 * counted})`,
        }}
      />
      <Rise p={labelIn} by={short * 0.02} from={0.1} style={{ marginTop: gap }}>
        <Fit
          max={labelMax}
          min={labelMax * 0.5}
          width={Math.min(width, short * 0.86)}
          maxHeight={labelHeight}
          fitKey={label}
          style={{ color: brand.text, fontWeight: 600, lineHeight: leading(language, 1.3), textWrap: "balance" }}
        >
          <span dir="auto">{label}</span>
        </Fit>
      </Rise>
      {note ? (
        <Rise p={noteIn} by={short * 0.02} style={{ marginTop: gap * 0.6 }}>
          <Fit
            max={noteMax}
            min={noteMax * 0.6}
            width={Math.min(width, short * 0.8)}
            maxHeight={noteHeight}
            fitKey={note}
            style={{ color: alpha(brand.text, 0.7), fontWeight: 400, lineHeight: leading(language, 1.4), textWrap: "balance" }}
          >
            <span dir="auto">{note}</span>
          </Fit>
        </Rise>
      ) : null}
    </div>
  )
}
