import { useEffect, useRef, useState } from "react"
import { Play, Square } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ScenePicture } from "@/components/workspace"
import type { Project, SceneClips, SceneVoice } from "@/lib/api"
import { spokenSeconds } from "@/lib/project"
import { cn } from "@/lib/utils"

/**
 * Plays the video roughly as it will come out, straight away, without building: each scene's picture
 * (clip, approved image, own file or designed scene) with its recorded voice and its caption, one after the other.
 * It is a guide to pacing only: no logo, music, end card or exact caption timing.
 */
export function QuickPreview({
  name,
  project,
  clips,
  voices,
  pause,
}: {
  name: string
  project: Project
  clips: Record<string, SceneClips>
  voices: Record<string, SceneVoice>
  /** Seconds of quiet after each line, as in a build. */
  pause: number
}) {
  const [at, setAt] = useState<number | null>(null)
  const audio = useRef<HTMLAudioElement | null>(null)
  const timer = useRef<number | null>(null)
  const scenes = project.scenes
  const scene = at === null ? null : (scenes[at] ?? null)

  function stop() {
    audio.current?.pause()
    audio.current = null
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
    setAt(null)
  }
  useEffect(() => stop, [])

  // Each time the scene changes: say its line (or wait as long as it would take), then move on.
  useEffect(() => {
    if (at === null) return
    const current = scenes[at]
    if (!current) {
      setAt(null)
      return
    }
    const next = () => {
      timer.current = window.setTimeout(() => setAt(at + 1 < scenes.length ? at + 1 : null), pause * 1000)
    }
    const take = voices[current.id]?.in_use
    if (take) {
      const sound = new Audio(`/voice/${take}.wav`)
      audio.current = sound
      sound.onended = next
      sound.onerror = next
      void sound.play().catch(next)
    } else {
      timer.current = window.setTimeout(next, spokenSeconds(current.narration) * 1000)
    }
    return () => {
      audio.current?.pause()
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at])

  const clip = scene ? clips[scene.id]?.in_use : null
  const unrecorded = scenes.filter((item) => !voices[item.id]?.in_use).length

  return (
    <div>
      <div className="relative overflow-hidden rounded-lg bg-media">
        {scene ? (
          clip ? (
            <video key={clip} src={`/clip/${clip}.mp4`} autoPlay muted loop playsInline className="aspect-video w-full object-contain" />
          ) : (
            <ScenePicture project={name} scene={scene} className="w-full" />
          )
        ) : (
          <ScenePicture project={name} scene={scenes[0]} clipKey={clips[scenes[0].id]?.in_use} className="w-full opacity-60" />
        )}
        {scene && (
          <p className="absolute right-[7%] bottom-[8%] left-[7%] text-center">
            <span className="inline rounded bg-black/65 box-decoration-clone px-2 py-1 text-sm leading-relaxed font-semibold text-white sm:text-base">{scene.narration}</span>
          </p>
        )}
        {!scene && (
          <button
            type="button"
            onClick={() => setAt(0)}
            aria-label="Play the quick preview"
            className="absolute inset-0 grid place-items-center outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg">
              <Play className="size-6 translate-x-0.5 fill-current" />
            </span>
          </button>
        )}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => (at === null ? setAt(0) : stop())}>
          {at === null ? <Play /> : <Square />} {at === null ? "Play the quick preview" : "Stop"}
        </Button>
        <ol className="flex items-center gap-1" aria-label="Scenes">
          {scenes.map((item, index) => (
            <li key={item.id}>
              <button
                type="button"
                aria-label={`Play from scene ${index + 1}`}
                aria-current={at === index ? "true" : undefined}
                onClick={() => setAt(index)}
                className={cn("block h-2 w-6 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50", at === index ? "bg-primary" : "bg-muted-foreground/35 hover:bg-muted-foreground/60")}
              />
            </li>
          ))}
        </ol>
        {scene && <span className="font-mono text-xs text-muted-foreground">Scene {at! + 1} of {scenes.length}</span>}
      </div>
      <p className="mt-2 text-[0.82rem] text-muted-foreground">
        A quick look at the pacing. The built video adds the logo, music, end card and captions.
        {unrecorded ? ` ${unrecorded} ${unrecorded === 1 ? "line is" : "lines are"} not recorded yet, so ${unrecorded === 1 ? "it is" : "they are"} shown silently for about as long as ${unrecorded === 1 ? "it" : "they"} would take to say.` : ""}
      </p>
    </div>
  )
}
