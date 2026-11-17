import { useRef, useState } from "react"
import { BookOpen, CirclePlay, X } from "lucide-react"
import { Dialog } from "radix-ui"

import { Button } from "@/components/ui/button"
import home from "@/guides/home.json"
import homeVideo from "@/guides/home.video.json"
import make from "@/guides/make.json"
import makeVideo from "@/guides/make.video.json"
import newVideo from "@/guides/new.json"
import newVideoVideo from "@/guides/new.video.json"
import sceneStudio from "@/guides/scene-studio.json"
import sceneStudioVideo from "@/guides/scene-studio.video.json"
import storyboard from "@/guides/storyboard.json"
import storyboardVideo from "@/guides/storyboard.video.json"
import videoEditor from "@/guides/video-editor.json"
import videoEditorVideo from "@/guides/video-editor.video.json"
import voiceStudio from "@/guides/voice-studio.json"
import voiceStudioVideo from "@/guides/voice-studio.video.json"
import { go } from "@/lib/studio"
import { cn } from "@/lib/utils"

/**
 * A section's mini guide: the same few steps to read and to watch, side by side.
 * The words live in `src/guides/<id>.json`; `guides/record.mjs` turns that same file into the
 * demo video and writes `<id>.video.json` (its length and when each step starts), so the
 * text and the video cannot disagree. To give another section a guide, add its three files
 * and a line here.
 */
const GUIDES = {
  home: { ...home, video: homeVideo },
  make: { ...make, video: makeVideo },
  new: { ...newVideo, video: newVideoVideo },
  storyboard: { ...storyboard, video: storyboardVideo },
  "scene-studio": { ...sceneStudio, video: sceneStudioVideo },
  "voice-studio": { ...voiceStudio, video: voiceStudioVideo },
  "video-editor": { ...videoEditor, video: videoEditorVideo },
}
export type GuideId = keyof typeof GUIDES

/** True when a page has a mini guide; the workspace headers use it to show the button by themselves. */
export function hasGuide(page: string): page is GuideId {
  return page in GUIDES
}

export function MiniGuide({ id }: { id: GuideId }) {
  const guide = GUIDES[id]
  const [open, setOpen] = useState(false)
  /** The step the video is showing now; -1 before it has been played. */
  const [playing, setPlaying] = useState(-1)
  const video = useRef<HTMLVideoElement>(null)

  function jump(step: number) {
    const player = video.current
    if (!player) return
    player.currentTime = guide.video.starts[step] + 0.45 // past the fade into the step
    void player.play().catch(() => undefined)
    setPlaying(step)
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setPlaying(-1)
      }}
    >
      <Dialog.Trigger asChild>
        <Button variant="outline" title="The steps on this page, to read or to watch">
          <CirclePlay /> How it works
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-5xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl bg-popover text-popover-foreground ring-1 ring-foreground/10 outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
        >
          <header className="flex items-start justify-between gap-4 border-b px-5 py-4">
            <div className="min-w-0">
              <p className="text-sm font-medium text-primary-soft">How it works</p>
              <Dialog.Title className="mt-0.5 font-heading text-xl font-bold tracking-tight">{guide.title}</Dialog.Title>
              <p className="mt-0.5 text-sm text-muted-foreground">{guide.intro} Read it, watch it, or both.</p>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="sm">
                <X /> Close
              </Button>
            </Dialog.Close>
          </header>

          <div className="grid min-h-0 gap-x-6 gap-y-5 overflow-y-auto p-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <section aria-labelledby={`guide-${id}-read`}>
              <h3 id={`guide-${id}-read`} className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <BookOpen className="size-4 text-brand" /> Read it
              </h3>
              <ol className="grid gap-1">
                {guide.steps.map((step, at) => (
                  <li key={step.title}>
                    <button
                      type="button"
                      onClick={() => jump(at)}
                      aria-current={at === playing ? "step" : undefined}
                      title="Show this step in the video"
                      className={cn(
                        "flex w-full items-start gap-3 rounded-lg border border-transparent px-2.5 py-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                        at === playing && "border-primary bg-primary/10 hover:bg-primary/10",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border font-mono text-xs text-muted-foreground",
                          at === playing && "border-primary bg-primary text-primary-foreground",
                        )}
                      >
                        {at + 1}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold">{step.title}</span>
                        <span className="block text-sm text-muted-foreground">{step.text}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </section>

            <section aria-labelledby={`guide-${id}-watch`} className="min-w-0">
              <h3 id={`guide-${id}-watch`} className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <CirclePlay className="size-4 text-brand" /> Watch it
                <span className="font-normal text-muted-foreground">
                  · {guide.video.seconds} seconds, {guide.video.voice ? "with a voice-over and captions" : "no sound"}
                </span>
              </h3>
              <video
                ref={video}
                className="aspect-video w-full rounded-lg bg-media"
                src={`./assets/guides/${id}.mp4`}
                poster={`./assets/guides/${id}.jpg`}
                controls
                playsInline
                preload="metadata"
                onTimeUpdate={(event) => {
                  const now = event.currentTarget.currentTime
                  let step = -1
                  guide.video.starts.forEach((start, at) => {
                    if (now >= start) step = at
                  })
                  setPlaying(step)
                }}
              />
              <p className="mt-2 text-sm text-muted-foreground">Press any step to jump to that part of the video.</p>
            </section>
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 text-sm text-muted-foreground">
            <span>{guide.outro}</span>
            <a
              href="#guide"
              onClick={(event) => {
                event.preventDefault()
                setOpen(false)
                go("guide")
              }}
              className="inline-flex items-center gap-1.5 font-medium text-primary-soft underline underline-offset-2"
            >
              <BookOpen className="size-4 text-brand" /> The full User Guide
            </a>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
