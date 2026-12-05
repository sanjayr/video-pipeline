/**
 * Storyboard frames: one still picture of a scene, drawn from its plain on-screen design (title, bullets or stat) in
 * any of the film's looks. They make the style catalogue and the mockup the owner approves before any scene is
 * animated, so they cost nothing and take seconds. A board draws its own ground, so one film can hold boards in
 * different looks (the catalogue shows the same scene in every look).
 *
 * pipeline/mockup.py writes a film folder whose scenes are `board({...})` and draws them with stills.mjs.
 */
import React from "react"
import { AbsoluteFill } from "remotion"

import { Background } from "./Background"
import { colours, type SceneProps } from "./base"
import { Figure, Label, Rule, Title, type } from "./craft"
import { lookOf, type Brand } from "./lib"

export type BoardDesign = {
  /** The look this frame is drawn in: minimal, editorial, data or cinematic. */
  look: string
  /** The scene's number as shown on the frame ("01"). */
  number: string
  template: "title" | "bullets" | "stat" | "screenshot" | string
  headline?: string
  subline?: string
  heading?: string
  items?: string[]
  value?: string
  label?: string
  note?: string
  caption?: string
  /** The scene's working title, used when the design has no words of its own. */
  fallback?: string
  brand: Brand
}

/** Sets the last word of a line in the accent colour, the way the kit's Title marks the word that carries it. */
function marked(text: string): React.ReactNode[] {
  const words = text.trim().split(/\s+/)
  if (words.length < 3) return [text.trim()]
  return [words.slice(0, -1).join(" ") + " ", <b key="b">{words[words.length - 1]}</b>]
}

export function board(design: BoardDesign): React.FC<SceneProps> {
  const Board: React.FC<SceneProps> = ({ t, tall, W, H, language }) => {
    const look = lookOf(design.look, language)
    const c = colours(design.brand, look)
    const sizes = type(tall)
    const cinematic = look.name === "cinematic"
    const editorial = look.name === "editorial"
    const data = look.name === "data"
    const centred = cinematic || tall
    const side = tall ? 70 : 110
    const width = W - side * 2
    const eyebrow = `Scene ${design.number}`
    const words = (value?: string) => (value ?? "").trim()

    let body: React.ReactNode
    if (design.template === "bullets" && design.items?.length) {
      const count = Math.min(5, design.items.length)
      const top = tall ? 760 : 430
      const step = tall ? Math.min(190, 860 / count) : Math.min(124, 520 / count)
      body = (
        <>
          <Title c={c} t={t} tall={tall} eyebrow={eyebrow} size={sizes.display * (cinematic ? 0.8 : 0.85)} align={centred ? "center" : "left"} left={side} width={width}>
            {marked(words(design.heading) || words(design.fallback))}
          </Title>
          {design.items.slice(0, 5).map((item, index) => (
            <div key={index} style={{ position: "absolute", left: side, top: top + index * step, width, display: "flex", gap: 28, alignItems: "baseline", justifyContent: centred ? "center" : "flex-start" }}>
              {!cinematic ? (
                <span style={{ fontFamily: look.mono, fontSize: sizes.label * 1.2, color: c.accent, letterSpacing: "0.12em" }}>{String(index + 1).padStart(2, "0")}</span>
              ) : null}
              <span style={{ fontFamily: look.text, fontSize: sizes.body * 1.4, color: c.text, fontWeight: cinematic ? 300 : 400, lineHeight: 1.25 }}>{item}</span>
              {data ? <Rule c={c} left={0} top={step - 30} width={width} /> : null}
            </div>
          ))}
          {editorial ? <Rule c={c} left={side} top={top - 56} width={width} colour={c.text} /> : null}
        </>
      )
    } else if (design.template === "stat" && words(design.value)) {
      const size = Math.min(tall ? 300 : 340, (width / Math.max(3, words(design.value).length)) * 1.6)
      body = (
        <div style={{ position: "absolute", left: side, top: tall ? 560 : 220, width, textAlign: centred ? "center" : "left" }}>
          <Label c={c} colour={c.accent} size={sizes.micro} style={{ marginBottom: 36 }}>{eyebrow}</Label>
          <Figure c={c} size={size} colour={data ? c.accent : c.text} style={{ display: "inline-block" }}>{words(design.value)}</Figure>
          {editorial ? <div style={{ height: 2, background: c.text, width: tall ? "100%" : "60%", margin: "40px 0 0" }} /> : null}
          <div style={{ marginTop: 40, fontFamily: look.display, fontSize: sizes.title, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: look.leading, color: c.text }}>{words(design.label)}</div>
          {words(design.note) ? <div style={{ marginTop: 22, fontFamily: look.text, fontSize: sizes.body * 0.8, color: c.muted }}>{words(design.note)}</div> : null}
        </div>
      )
    } else {
      const headline = words(design.headline) || words(design.caption) || words(design.fallback) || "Scene " + design.number
      body = (
        <Title
          c={c}
          t={t}
          tall={tall}
          eyebrow={eyebrow}
          sub={words(design.subline) || undefined}
          size={cinematic ? sizes.hero * 0.72 : headline.length > 48 ? sizes.title * 1.25 : sizes.display}
          align={centred ? "center" : "left"}
          left={side}
          width={width}
          top={cinematic ? (tall ? 700 : 330) : undefined}
        >
          {marked(headline)}
        </Title>
      )
    }

    return (
      <AbsoluteFill style={{ fontFamily: look.text, color: c.text }}>
        <Background brand={design.brand} t={t} width={W} height={H} ground={look.ground} />
        {editorial ? <Rule c={c} left={side} top={tall ? 200 : 64} width={width} colour={c.text} /> : null}
        {data ? <Label c={c} size={sizes.micro} style={{ position: "absolute", right: side, bottom: tall ? 120 : 70 }}>{look.name} · {design.number}</Label> : null}
        {body}
      </AbsoluteFill>
    )
  }
  return Board
}
