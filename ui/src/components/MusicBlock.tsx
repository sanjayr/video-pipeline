import { useEffect, useRef, useState } from "react"
import { Music, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { api, type Project } from "@/lib/api"
import { DEFAULT_MUSIC_DB } from "@/lib/project"

const QUIETEST = -30
const LOUDEST = -6

/**
 * Background music for the whole video: upload, listen, set how loud it is, or remove it.
 * `project` is the video's folder name, or null while the video has never been saved.
 */
export function MusicBlock({
  music,
  project,
  onChange,
}: {
  music: Project["music"]
  project: string | null
  onChange: (music: Project["music"]) => void
}) {
  const [percent, setPercent] = useState<number | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  /** The name the file had on the owner's computer, known only until the page is reloaded. */
  const [original, setOriginal] = useState<{ stored: string; name: string } | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const file = music?.file
  const uploading = percent !== null
  const stored = file ? file.split("/").pop()! : ""
  const source = file && project ? `/asset/${encodeURIComponent(project)}/${encodeURIComponent(stored)}` : null
  const shownName = file && original?.stored === file ? original.name : stored
  const volume = music?.volume_db ?? DEFAULT_MUSIC_DB

  async function send(chosen: File | undefined) {
    if (!chosen || !project) return
    setProblem(null)
    setPercent(0)
    const result = await api.upload(project, chosen, setPercent, "music")
    if (!alive.current) return
    setPercent(null)
    if (!result.ok) {
      const message = result.problems.join(" ")
      setProblem(message)
      toast.error(message)
      return
    }
    setOriginal({ stored: result.file, name: chosen.name })
    onChange({ ...music, file: result.file })
    toast.success("Music added. Press Save to keep it.")
  }

  return (
    <div className="space-y-2">
      <input
        ref={input}
        type="file"
        accept=".mp3,.wav,.m4a,.flac,.ogg,audio/mpeg,audio/wav,audio/mp4,audio/flac,audio/ogg"
        className="sr-only"
        aria-label="Choose a music file"
        onChange={(e) => {
          void send(e.target.files?.[0])
          e.target.value = ""
        }}
      />
      <div className="rounded-xl border bg-panel/60 p-3.5">
        {uploading ? (
          <div className="space-y-2" role="status">
            <p className="text-sm">Uploading music… {percent}%</p>
            <Progress value={percent} className="h-1.5" />
          </div>
        ) : file ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary-soft">
                <Music className="size-5" />
              </span>
              <p className="min-w-0 flex-1 basis-40 text-sm font-medium break-all" title={stored}>
                {shownName}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
                  <Upload /> Replace
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    setProblem(null)
                    onChange(undefined)
                  }}
                >
                  <Trash2 /> Remove music
                </Button>
              </div>
            </div>
            {source && <audio key={source} src={source} controls preload="metadata" className="h-10 w-full max-w-xl" aria-label="Listen to the music" />}
            <div className="max-w-xl">
              <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3">
                <label htmlFor="music-volume" className="text-sm font-medium text-foreground/85">
                  Music volume
                </label>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {volume} dB{volume === DEFAULT_MUSIC_DB ? " (recommended)" : ""}
                </span>
              </div>
              <input
                id="music-volume"
                type="range"
                className="w-full accent-primary"
                min={Math.min(QUIETEST, volume)}
                max={Math.max(LOUDEST, volume)}
                step={1}
                value={volume}
                aria-valuetext={`${volume} decibels`}
                onChange={(e) => onChange({ ...music, file, volume_db: Number(e.target.value) })}
              />
              <div className="flex items-center justify-between text-[0.82rem] text-muted-foreground">
                <span>Quieter</span>
                {volume !== DEFAULT_MUSIC_DB && (
                  <button
                    type="button"
                    className="rounded text-primary-soft underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    onClick={() => onChange({ ...music, file, volume_db: DEFAULT_MUSIC_DB })}
                  >
                    Back to recommended
                  </button>
                )}
                <span>Louder</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button variant="outline" disabled={!project} onClick={() => input.current?.click()}>
              <Upload /> Choose music
            </Button>
            <p className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground">
              {project ? "MP3, WAV, M4A, FLAC or OGG, to use your own music. The studio's own music is chosen on the Build step." : "Save the video once to add music."}
            </p>
          </div>
        )}
      </div>
      {problem && (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}
    </div>
  )
}
