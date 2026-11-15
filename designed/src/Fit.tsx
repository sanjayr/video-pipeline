import React, { useLayoutEffect, useRef } from "react"

/**
 * A block of text that starts at `max` pixels and shrinks until it fits `width` x `maxHeight`.
 * Children size themselves in `em`, so a heading and its lines shrink together.
 * The size is found before the frame is painted and is the same on every frame,
 * because it depends only on the text (`fitKey`) and the box.
 */
export const Fit: React.FC<{
  max: number
  min: number
  width: number
  maxHeight: number
  /** Changes when the text does, so the size is worked out again. */
  fitKey: string
  style?: React.CSSProperties
  children: React.ReactNode
}> = ({ max, min, width, maxHeight, fitKey, style, children }) => {
  const box = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    el.style.overflowWrap = "normal"
    el.style.maxHeight = "none"
    el.style.overflow = "visible"
    // Measured from the layout alone (never scrollWidth or scrollHeight), so a child that is mid-animation
    // and shifted sideways cannot change the answer: every frame and every browser tab gets the same size.
    const fits = (size: number) => {
      el.style.fontSize = size + "px"
      el.style.width = "min-content"
      const narrowest = el.offsetWidth
      el.style.width = width + "px"
      return narrowest <= width + 1 && el.offsetHeight <= maxHeight + 1
    }
    if (fits(max)) return
    let low = min
    let high = max
    for (let i = 0; i < 9; i++) {
      const middle = (low + high) / 2
      if (fits(middle)) low = middle
      else high = middle
    }
    if (fits(Math.floor(low))) return
    // Even the smallest size is too big: break long words, then cut what still does not fit.
    el.style.overflowWrap = "anywhere"
    if (fits(min)) return
    el.style.maxHeight = maxHeight + "px"
    el.style.overflow = "hidden"
  }, [max, min, width, maxHeight, fitKey])

  return (
    <div ref={box} style={{ width, ...style }}>
      {children}
    </div>
  )
}

/** Fades and lifts its children into place: `p` runs from 0 (hidden, lower) to 1 (in place). */
export const Rise: React.FC<{ p: number; by: number; from?: number; style?: React.CSSProperties; children: React.ReactNode }> = ({
  p,
  by,
  from = 0,
  style,
  children,
}) => (
  <div style={{ opacity: from + (1 - from) * p, transform: `translate3d(0, ${((1 - p) * by).toFixed(2)}px, 0)`, ...style }}>
    {children}
  </div>
)
