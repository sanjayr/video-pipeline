import type { AppState, BrandKit, BuiltTimeline, Project, SceneVoice } from "./api"
import { endCardWith, spokenSeconds } from "./project"

/** One scene on the timeline, in seconds. */
export interface Slot {
  id: string
  index: number
  start: number
  duration: number
  /** Seconds of voice: measured from the recording in use, or a guess from the words when there is none. */
  voice: number
  /** How long the scene is with no minimum set: the voice plus the pause after it. */
  natural: number
  recorded: boolean
}

/** Where everything sits in the video as the project stands now. */
export interface Layout {
  slots: Slot[]
  /** Seconds of opening thumbnail before the first scene (0 when it is off). */
  opening: number
  scenesEnd: number
  /** Seconds of end card after the last scene (0 when there is none). */
  endCard: number
  total: number
  /** True when every length comes from a recording, so the layout is exact rather than estimated. */
  exact: boolean
}

type Timing = AppState["options"]["timing"]

/**
 * The same sums the build does (pipeline/run.py, "timing"): each scene lasts as long as its voice plus a pause,
 * or its minimum length if that is longer, rounded up to whole frames.
 */
export function layout(project: Project, voices: Record<string, SceneVoice>, timing: Timing, kit: BrandKit | null): Layout {
  // Up to the next whole frame. A recording's length reaches this page rounded to a millisecond, so a length
  // that lands within a fiftieth of a frame of a whole frame is taken as exactly that frame, as the build has it.
  const frames = (seconds: number) => {
    const exact = seconds * timing.fps
    const near = Math.round(exact)
    return (Math.abs(exact - near) < 0.02 ? near : Math.ceil(exact)) / timing.fps
  }
  const thumbnail = project.thumbnail
  const opening = thumbnail?.in_video ? frames(thumbnail.seconds ?? timing.opening_seconds) : 0
  let at = opening
  const slots = project.scenes.map((scene, index) => {
    const said = voices[scene.id]
    const take = said?.takes.find((item) => item.key === said.in_use)
    const voice = take ? take.seconds : spokenSeconds(scene.narration)
    const natural = frames(voice + timing.voice_pad)
    const duration = frames(Math.max(scene.min_duration ?? 0, voice + timing.voice_pad))
    const slot = { id: scene.id, index, start: at, duration, voice, natural, recorded: Boolean(take) }
    at += duration
    return slot
  })
  const card = endCardWith(project.end_card, kit)
  const endCard = card.headline ? (card.seconds ?? timing.end_card_seconds) : 0
  return { slots, opening, scenesEnd: at, endCard, total: at + endCard, exact: slots.every((slot) => slot.recorded) }
}

/** True when the last build has exactly this layout, so its files and captions show what the timeline shows. */
export function matchesBuild(now: Layout, built: BuiltTimeline | null): boolean {
  const then = built?.timeline
  if (!then || then.scenes.length !== now.slots.length) return false
  const close = (a: number, b: number) => Math.abs(a - b) < 0.002
  return (
    close(then.duration, now.total) &&
    then.scenes.every((scene, index) => scene.scene === now.slots[index].id && close(scene.start, now.slots[index].start) && close(scene.duration, now.slots[index].duration))
  )
}

/** 75.5 seconds at 30 frames a second reads 01:15:15 (minutes, seconds, frames). */
/** A time as minutes and seconds, for people (no frames): 0:12, 1:05. `fps` is kept so callers need not change. */
export function timecode(seconds: number, fps?: number): string {
  void fps
  const whole = Math.max(0, Math.round(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`
}
