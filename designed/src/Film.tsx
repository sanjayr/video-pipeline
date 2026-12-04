import React from "react"
import { AbsoluteFill, Composition, continueRender, delayRender, useCurrentFrame, useVideoConfig, type CalculateMetadataFunction } from "remotion"

import { Background } from "./Background"
import { colours, type SceneProps } from "./kit"
import { FACES } from "./fontdata"
import { lookOf, type Job } from "./lib"

/** One video's coded scenes, by scene id, the length each was written for (seconds), its look and its voice timings. */
export type Film = {
  scenes: Record<string, React.FC<SceneProps>>
  planned: Record<string, number>
  look?: string
  voice?: Record<string, { w: string; s: number; e: number }[]>
  beats?: Record<string, number[]>
}

/** The film's own fonts, loaded once. */
let fonts: Promise<unknown> | null = null
function loadFonts(): Promise<unknown> {
  fonts ??= Promise.all(
    FACES.map((face) => {
      const font = new FontFace(face.family, `url(data:font/woff2;base64,${face.data}) format("woff2")`, { weight: face.weight, style: "normal" })
      document.fonts.add(font)
      return font.load()
    }),
  ).catch(() => undefined) // a face that will not load falls back to the system's; the film is still drawn
  return fonts
}

/**
 * True once the film's fonts are in. The scene is not drawn before that, and the frame is held until it has been
 * drawn with them, so no frame is set in a stand-in face and type that is measured (fitType) is measured right.
 */
function useFonts(wanted: boolean): boolean {
  const [ready, setReady] = React.useState(!wanted || typeof document === "undefined")
  const [hold] = React.useState(() => (ready ? null : delayRender("loading the film's fonts")))
  React.useEffect(() => {
    if (!ready) loadFonts().then(() => setReady(true))
  }, [])
  React.useEffect(() => {
    if (ready && hold !== null) continueRender(hold)
  }, [ready])
  return ready
}

const SAMPLE: Job = {
  template: "coded",
  props: { scene: "s01" },
  width: 1920,
  height: 1080,
  fps: 30,
  seconds: 5,
  frames: 150,
  brand: { background: "#0b0d1a", accent: "#7c5cff", text: "#ffffff" },
  language: "en-IN",
}

const fromJob: CalculateMetadataFunction<Job> = async ({ props }) => ({
  width: props.width,
  height: props.height,
  fps: props.fps,
  durationInFrames: props.frames,
  props,
})

/**
 * Draws one coded scene on any canvas. The scene is written for a fixed stage, wide (1920x1080) or tall
 * (1080x1920); the stage is scaled to fit the canvas and centred, over a background that fills it. The scene
 * was timed for its planned length, so its clock is stretched to the length it really has.
 */
function stage(film: Film): React.FC<Job> {
  return (job) => {
    const frame = useCurrentFrame()
    const { width, height, fps, durationInFrames } = useVideoConfig()
    const tall = height / width > 1.1
    const W = tall ? 1080 : 1920
    const H = tall ? 1920 : 1080
    const scale = Math.min(width / W, height / H)
    const id = String(job.props.scene)
    const Scene = film.scenes[id]
    if (!Scene) throw new Error(`this video has no coded scene ${id}`)
    const actual = durationInFrames / fps
    const planned = film.planned[id] > 0 ? film.planned[id] : actual
    const t = (frame / fps) * (planned / actual)
    const look = lookOf(film.look, job.language)
    const ready = useFonts(Boolean(look.name))
    return (
      <AbsoluteFill lang={job.language} style={{ fontFamily: look.text, overflow: "hidden", textRendering: "geometricPrecision", WebkitFontSmoothing: "antialiased" }}>
        <Background brand={job.brand} t={frame / fps} width={width} height={height} ground={look.ground} />
        <div
          style={{
            position: "absolute",
            left: (width - W * scale) / 2,
            top: (height - H * scale) / 2,
            width: W,
            height: H,
            transform: `scale(${scale})`,
            transformOrigin: "0 0",
            color: job.brand.text,
          }}
        >
          {ready ? <Scene t={t} seconds={planned} tall={tall} W={W} H={H} c={colours(job.brand, look)} language={job.language} voice={film.voice?.[id] ?? []} beats={film.beats?.[id] ?? []} /> : null}
        </div>
      </AbsoluteFill>
    )
  }
}

/** The root of a film's own bundle: the same "Designed" composition render.mjs asks for, drawing coded scenes. */
export function filmRoot(film: Film): React.FC {
  const Stage = stage(film)
  return () => (
    <Composition
      id="Designed"
      component={Stage}
      width={SAMPLE.width}
      height={SAMPLE.height}
      fps={SAMPLE.fps}
      durationInFrames={SAMPLE.frames}
      defaultProps={SAMPLE}
      calculateMetadata={fromJob}
    />
  )
}
