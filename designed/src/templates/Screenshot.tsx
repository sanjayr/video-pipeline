import React from "react"
import { Img } from "remotion"

import { Fit, Rise } from "../Fit"
import { alpha, enter, glide, leading, lightness, mix, pace, type Box, type Brand, type Layout } from "../lib"

const PUSH = 1.045

/**
 * The product's screen in a browser-style window with a slow push-in and an optional caption below.
 * The window is as large as the canvas allows without cropping the picture: on wide canvases it sits
 * between the margins beside the logo corner, on tall ones it spans the width below the logo.
 */
export const Screenshot: React.FC<{
  imageUrl: string
  imageWidth: number
  imageHeight: number
  caption?: string
  brand: Brand
  box: Layout
  t: number
  seconds: number
  language: string
}> = ({ imageUrl, imageWidth, imageHeight, caption, brand, box, t, seconds, language }) => {
  const { safe, short, topPad, logo, width } = box
  const k = pace(seconds, 1.3)
  const appear = enter(t, -0.3 * k, 1.0 * k)
  const push = glide(t, 0, Math.max(0.3, seconds - 0.55))
  const captionIn = enter(t, 0.3 * k, 1.0 * k)

  const captionMax = short * 0.044
  const captionGap = short * 0.03
  const captionHeight = caption ? captionMax * leading(language, 1.3) * 2.1 : 0
  const bottom = safe.y + safe.h - (caption ? captionHeight + captionGap : 0)
  const bar = Math.round(short * 0.042)

  // Two places the window could go; the one that gives the bigger picture wins.
  const below: Box = { x: safe.x, y: safe.y, w: safe.w, h: bottom - safe.y }
  const besideInset = width - logo.left + short * 0.02
  const beside: Box = { x: besideInset, y: topPad, w: width - 2 * besideInset, h: bottom - topPad }
  const size = (area: Box) => {
    const w = Math.min(area.w / PUSH, ((area.h / PUSH - bar) * imageWidth) / imageHeight)
    return Math.max(w, 1)
  }
  const area = size(beside) > size(below) ? beside : below
  const frameWidth = Math.floor(size(area))
  const pictureHeight = Math.round((frameWidth * imageHeight) / imageWidth)
  const frameHeight = pictureHeight + bar

  const dark = lightness(brand.background) < 0.5
  const chrome = dark ? mix(brand.background, "#ffffff", 0.12) : mix(brand.background, "#000000", 0.06)
  const dot = bar * 0.26
  const radius = short * 0.016

  return (
    <>
      <div
        style={{
          position: "absolute",
          left: area.x,
          top: area.y,
          width: area.w,
          height: area.h,
          display: "grid",
          placeItems: "center",
        }}
      >
        <div
          style={{
            width: frameWidth,
            height: frameHeight,
            borderRadius: radius,
            overflow: "hidden",
            background: chrome,
            boxShadow: `0 ${short * 0.03}px ${short * 0.08}px ${alpha("#000000", dark ? 0.5 : 0.22)}, 0 0 0 ${Math.max(1.5, short * 0.0016)}px ${alpha(brand.accent, 0.45)}`,
            opacity: 0.25 + 0.75 * appear,
            transform: `translate3d(0, ${((1 - appear) * short * 0.03).toFixed(2)}px, 0) scale(${(0.97 + 0.03 * appear) * (1 + (PUSH - 1) * push)})`,
          }}
        >
          <div style={{ height: bar, display: "flex", alignItems: "center", gap: dot * 0.75, padding: `0 ${bar * 0.42}px` }}>
            {[0.5, 0.35, 0.22].map((opacity, index) => (
              <span key={index} style={{ width: dot, height: dot, borderRadius: "50%", background: alpha(brand.text, opacity) }} />
            ))}
            <span
              style={{
                marginLeft: bar * 0.35,
                flex: "0 1 46%",
                height: bar * 0.46,
                borderRadius: bar,
                background: alpha(brand.text, 0.1),
              }}
            />
          </div>
          <Img src={imageUrl} style={{ display: "block", width: frameWidth, height: pictureHeight }} />
        </div>
      </div>
      {caption ? (
        <div
          style={{
            position: "absolute",
            left: safe.x,
            // Directly under the window (at its largest), so the two read as one group.
            top: area.y + area.h / 2 + (frameHeight * PUSH) / 2 + captionGap,
            width: safe.w,
            height: captionHeight,
            display: "flex",
            justifyContent: "center",
            alignItems: "flex-start",
            textAlign: "center",
          }}
        >
          <Rise p={captionIn} by={short * 0.02} from={0.1}>
            <Fit
              max={captionMax}
              min={captionMax * 0.55}
              width={Math.min(safe.w, short * 1.4)}
              maxHeight={captionHeight}
              fitKey={caption}
              style={{ color: brand.text, fontWeight: 600, lineHeight: leading(language, 1.3), textWrap: "balance" }}
            >
              <span dir="auto">{caption}</span>
            </Fit>
          </Rise>
        </div>
      ) : null}
    </>
  )
}
