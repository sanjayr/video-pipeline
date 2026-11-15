import { useEffect, useRef, useState } from "react"
import { FileVideo, ImagePlus, LayoutTemplate, PenLine, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { DesignedScene } from "@/components/DesignedScene"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"
import { api, type Design, type Scene } from "@/lib/api"
import { cn } from "@/lib/utils"

type Mode = "describe" | "own" | "design"

const IMAGE = /\.(png|jpe?g|webp)$/i
/** File types Chrome can play in the page; the others still work in the video. */
const PLAYABLE = /\.(mp4|webm)$/i

/**
 * The picture of one scene: words for an AI or test clip, the owner's own image or video,
 * or a designed scene the studio draws from a template.
 * `project` is the video's folder name, or null while the video has never been saved.
 */
export function SceneVisual({
  index,
  visual,
  narration,
  language,
  project,
  onChange,
}: {
  index: number
  visual: Scene["visual"]
  /** This scene's spoken line and the video's language: "Design it for me" works from them. */
  narration: string
  language: string
  project: string | null
  onChange: (visual: Scene["visual"]) => void
}) {
  const [mode, setMode] = useState<Mode>(visual.design ? "design" : visual.file ? "own" : "describe")
  /** The designed scene as last edited, so looking at another choice and coming back loses nothing. */
  const [keptDesign, setKeptDesign] = useState<Design | null>(visual.design ?? null)
  const [percent, setPercent] = useState<number | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  /** The name the file had on the owner's computer, known only until the page is reloaded. */
  const [original, setOriginal] = useState<{ stored: string; name: string } | null>(null)
  const [broken, setBroken] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const file = visual.file
  // What is saved decides what is shown; the remembered choice only matters while nothing is chosen yet.
  const designed = Boolean(visual.design)
  const own = !designed && (Boolean(file) || mode === "own")
  const uploading = percent !== null
  const stored = file ? file.split("/").pop()! : ""
  const source = file && project ? `/asset/${encodeURIComponent(project)}/${encodeURIComponent(stored)}` : null
  const shownName = file && original?.stored === file ? original.name : stored

  /** Words only: the file or the designed scene, whichever was in use, is taken off this scene. */
  function describe() {
    setMode("describe")
    setProblem(null)
    if (visual.design) setKeptDesign(visual.design)
    if (file || visual.design) onChange({ prompt: visual.prompt ?? "" })
  }

  function useOwn() {
    setMode("own")
    if (!visual.design) return
    setKeptDesign(visual.design)
    onChange({ prompt: visual.prompt ?? "" })
  }

  /** A scene is designed or uses a file, never both, so the choice in the form is always what gets built. */
  function useDesign() {
    setMode("design")
    setProblem(null)
    if (!visual.design) onChange({ prompt: visual.prompt ?? "", design: keptDesign ?? { template: "title", headline: "" } })
  }

  async function send(chosen: File | undefined) {
    if (!chosen || !project) return
    setProblem(null)
    setPercent(0)
    const result = await api.upload(project, chosen, setPercent)
    if (!alive.current) return
    setPercent(null)
    if (!result.ok) {
      const message = result.problems.join(" ")
      setProblem(message)
      toast.error(message)
      return
    }
    setBroken(false)
    setOriginal({ stored: result.file, name: chosen.name })
    onChange({ ...visual, file: result.file })
    toast.success("File added. Press Save to keep it in this scene.")
  }

  const choice = (on: boolean, label: string, Icon: typeof PenLine, select: () => void) => (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      disabled={uploading}
      onClick={select}
      className={cn(
        "flex items-center justify-center gap-2 rounded-lg border bg-panel/60 px-3 py-2 text-sm font-medium text-muted-foreground transition outline-none hover:border-primary/60 focus-visible:ring-3 focus-visible:ring-ring/50",
        on && "border-primary bg-primary/10 text-foreground",
      )}
    >
      <Icon className="size-4 shrink-0" />
      {label}
    </button>
  )

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={own || designed ? undefined : `visual-${index}`} className="leading-snug text-foreground/85">
        Visual
      </Label>
      <div role="radiogroup" aria-label={`Scene ${index + 1} picture`} className="grid gap-2 sm:grid-cols-3 md:grid-cols-1 xl:grid-cols-3">
        {choice(!own && !designed, "Describe it", PenLine, describe)}
        {choice(own, "Use my own image or video", ImagePlus, useOwn)}
        {choice(designed, "Designed scene", LayoutTemplate, useDesign)}
      </div>

      {designed ? (
        <DesignedScene
          index={index}
          design={visual.design!}
          narration={narration}
          language={language}
          project={project}
          onChange={(design) => onChange({ ...visual, design })}
        />
      ) : !own ? (
        <>
          <Textarea
            id={`visual-${index}`}
            className="min-h-24"
            value={visual.prompt ?? ""}
            onChange={(e) => onChange({ ...visual, prompt: e.target.value })}
          />
          <p className="text-[0.82rem] leading-snug text-muted-foreground">Describe what the viewer sees.</p>
        </>
      ) : (
        <>
          <input
            ref={input}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.mp4,.mov,.webm,.mkv,image/png,image/jpeg,image/webp,video/mp4,video/quicktime,video/webm"
            className="sr-only"
            aria-label={`Choose an image or video for scene ${index + 1}`}
            onChange={(e) => {
              void send(e.target.files?.[0])
              e.target.value = ""
            }}
          />
          <div className="flex min-h-24 flex-wrap items-center gap-3.5 rounded-xl border border-dashed bg-panel/60 p-3.5">
            {uploading ? (
              <div className="w-full space-y-2" role="status">
                <p className="text-sm">Uploading… {percent}%</p>
                <Progress value={percent} className="h-1.5" />
              </div>
            ) : file ? (
              <>
                <div className="grid h-24 w-40 shrink-0 place-items-center overflow-hidden rounded-lg border bg-media">
                  {source && IMAGE.test(stored) && !broken ? (
                    <img src={source} alt="" onError={() => setBroken(true)} className="size-full object-contain" />
                  ) : source && PLAYABLE.test(stored) && !broken ? (
                    <video src={source} controls muted preload="metadata" onError={() => setBroken(true)} className="size-full object-contain" />
                  ) : (
                    <span className="flex flex-col items-center gap-1 px-2 text-center text-xs text-muted-foreground">
                      <FileVideo className="size-6 opacity-70" />
                      {broken ? "File not found" : "No preview for this type"}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1 basis-40 space-y-2">
                  <p className="text-sm font-medium break-all" title={stored}>
                    {shownName}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
                      <Upload /> Replace
                    </Button>
                    <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive" onClick={describe}>
                      <Trash2 /> Remove file
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <Button variant="outline" disabled={!project} onClick={() => input.current?.click()}>
                  <Upload /> Choose image or video
                </Button>
                <p className="text-[0.82rem] leading-snug text-muted-foreground">
                  {project ? "PNG, JPG or WebP image, or MP4, MOV, WebM or MKV video." : "Save the video once to add your own files."}
                </p>
              </div>
            )}
          </div>
          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
          <p className="text-[0.82rem] leading-snug text-muted-foreground">
            A photo gets a slow zoom. A video shorter than the narration holds its last frame. Sound in the file is not used.
          </p>
        </>
      )}
    </div>
  )
}
