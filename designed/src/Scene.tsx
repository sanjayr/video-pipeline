import React from "react"
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion"

import { Background } from "./Background"
import { fontStack, layout, type Job } from "./lib"
import { Bullets } from "./templates/Bullets"
import { Screenshot } from "./templates/Screenshot"
import { Stat } from "./templates/Stat"
import { Title } from "./templates/Title"

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "")

/** One designed scene: the brand background plus the chosen template, laid out for this canvas. */
export const Scene: React.FC<Job> = (job) => {
  const frame = useCurrentFrame()
  const { width, height, fps, durationInFrames } = useVideoConfig()
  const t = frame / fps
  const seconds = durationInFrames / fps
  const box = layout(width, height)
  const { brand, language, props } = job
  const shared = { brand, box, t, seconds, language }

  return (
    <AbsoluteFill lang={language} style={{ fontFamily: fontStack(language), overflow: "hidden", textRendering: "geometricPrecision" }}>
      <Background brand={brand} t={t} width={width} height={height} />
      {job.template === "title" ? (
        <Title headline={text(props.headline)} subline={text(props.subline) || undefined} {...shared} />
      ) : job.template === "bullets" ? (
        <Bullets heading={text(props.heading)} items={(props.items as unknown[]).map(text)} {...shared} />
      ) : job.template === "stat" ? (
        <Stat value={text(props.value)} label={text(props.label)} note={text(props.note) || undefined} {...shared} />
      ) : (
        <Screenshot
          imageUrl={job.imageUrl!}
          imageWidth={job.imageWidth!}
          imageHeight={job.imageHeight!}
          caption={text(props.caption) || undefined}
          {...shared}
        />
      )}
    </AbsoluteFill>
  )
}
