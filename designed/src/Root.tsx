import React from "react"
import { Composition, type CalculateMetadataFunction } from "remotion"

import type { Job } from "./lib"
import { Scene } from "./Scene"

const SAMPLE: Job = {
  template: "title",
  props: { headline: "A CRM built for your sales team", subline: "Every lead, call and follow-up in one place" },
  width: 1920,
  height: 1080,
  fps: 30,
  seconds: 4.5,
  frames: 135,
  brand: { background: "#0b0d1a", accent: "#7c5cff", text: "#ffffff" },
  language: "en-IN",
}

function measure(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () =>
      image.naturalWidth && image.naturalHeight
        ? resolve({ width: image.naturalWidth, height: image.naturalHeight })
        : reject(new Error("the screenshot image is empty"))
    image.onerror = () => reject(new Error("the screenshot image could not be opened as a picture"))
    image.src = url
  })
}

/** The job decides the canvas, speed and length; render.mjs has already checked it. */
const fromJob: CalculateMetadataFunction<Job> = async ({ props }) => {
  let job = props
  if (job.template === "screenshot" && job.imageUrl) {
    const { width, height } = await measure(job.imageUrl)
    job = { ...job, imageWidth: width, imageHeight: height }
  }
  return { width: job.width, height: job.height, fps: job.fps, durationInFrames: job.frames, props: job }
}

export const Root: React.FC = () => (
  <Composition
    id="Designed"
    component={Scene}
    width={SAMPLE.width}
    height={SAMPLE.height}
    fps={SAMPLE.fps}
    durationInFrames={SAMPLE.frames}
    defaultProps={SAMPLE}
    calculateMetadata={fromJob}
  />
)
