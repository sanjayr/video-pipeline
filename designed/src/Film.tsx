import React from "react"
import { AbsoluteFill, Composition, useCurrentFrame, useVideoConfig, type CalculateMetadataFunction } from "remotion"

import { Background } from "./Background"
import { colours, type SceneProps } from "./kit"
import { fontStack, type Job } from "./lib"

/** One video's coded scenes, by scene id, and the length each was written for (seconds). */
export type Film = { scenes: Record<string, React.FC<SceneProps>>; planned: Record<string, number> }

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
    return (
      <AbsoluteFill lang={job.language} style={{ fontFamily: fontStack(job.language), overflow: "hidden", textRendering: "geometricPrecision" }}>
        <Background brand={job.brand} t={frame / fps} width={width} height={height} />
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
          <Scene t={t} seconds={planned} tall={tall} W={W} H={H} c={colours(job.brand)} language={job.language} />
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
