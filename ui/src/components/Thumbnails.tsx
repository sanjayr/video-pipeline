import { useState } from "react"
import { Check, Download, Image as ImageIcon, LoaderCircle, PlaySquare, Sparkles, Type } from "lucide-react"
import { toast } from "sonner"

import { Field, NumberInput } from "@/components/fields"
import { EmptyState, Panel, tone } from "@/components/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { api, type Project, type ProjectDetails, type ThumbnailText } from "@/lib/api"
import { fileSize } from "@/lib/format"
import { cn } from "@/lib/utils"

const COUNT = 5
const LAYOUTS = ["Headline over the picture", "Brand panel beside the picture", "Centred on the picture", "Brand colours only", "Colour band with badge"]

/**
 * The Thumbnails tab of a video: the five samples the last build drew, which one is chosen,
 * the words on them, and whether the chosen one opens the video.
 */
export function Thumbnails({
  name,
  draft,
  details,
  cta,
  busy,
  onChange,
}: {
  /** The video's folder name, or null while it has never been saved. */
  name: string | null
  draft: Project
  details: ProjectDetails | null
  /** The end card's button text (the video's own or its brand kit's), offered to the writer as the call to action. */
  cta: string
  busy: boolean
  onChange: (thumbnail: NonNullable<Project["thumbnail"]>) => void
}) {
  const [writing, setWriting] = useState(false)
  const thumbnail = draft.thumbnail ?? {}
  const rows: ThumbnailText[] = Array.from({ length: COUNT }, (_, index) => thumbnail.texts?.[index] ?? { headline: "", cta: "" })
  const built = details?.thumbnails.filter((item) => item.exists) ?? []
  const choice = thumbnail.choice ?? null
  const inVideo = Boolean(thumbnail.in_video)
  const narrations = draft.scenes.map((scene) => scene.narration).filter((line) => line.trim())

  const setRow = (index: number, patch: Partial<ThumbnailText>) =>
    onChange({ ...thumbnail, texts: rows.map((row, at) => (at === index ? { ...row, ...patch } : row)) })

  async function write() {
    setWriting(true)
    const result = await api.thumbnailText(draft.title, narrations, draft.language, cta)
    setWriting(false)
    if (!result.ok) {
      toast.error(result.problems.join(" "))
      return
    }
    onChange({ ...thumbnail, texts: result.texts.slice(0, COUNT) })
    toast.success("Thumbnail words written", { description: "Edit any of them, then save and build to see the new thumbnails." })
  }

  return (
    <div className="space-y-5">
      <Panel
        icon={ImageIcon}
        title="Sample thumbnails"
        hint="Five are drawn every time the video is built, each in a different layout with a picture from the video. Choose the one you want."
      >
        {built.length && name ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-4">
            {built.map((item) => {
              const on = choice === item.number
              const url = `/media/${name}/${encodeURIComponent(item.name)}`
              return (
                <li key={item.number} className={cn("overflow-hidden rounded-xl border bg-panel", on && "border-primary")}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={`Choose thumbnail ${item.number}: ${item.headline}`}
                    onClick={() => onChange({ ...thumbnail, choice: item.number })}
                    className="block w-full bg-media outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <img src={`${url}?b=${item.bytes}`} alt="" loading="lazy" className="mx-auto max-h-72 w-full object-contain" />
                  </button>
                  <div className="flex items-center justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {item.number} · {LAYOUTS[item.number - 1]}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">{fileSize(item.bytes)}</p>
                    </div>
                    {on ? (
                      <Badge className={tone.success}>
                        <Check /> Chosen
                      </Badge>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => onChange({ ...thumbnail, choice: item.number })}>
                        <Check /> Choose
                      </Button>
                    )}
                    <Button asChild variant="ghost" size="icon-sm" aria-label={`Download thumbnail ${item.number}`}>
                      <a href={url} download>
                        <Download />
                      </a>
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
          <EmptyState icon={ImageIcon} title="No thumbnails yet">
            Press Save and build video. The five samples appear here when the build finishes.
          </EmptyState>
        )}
        {built.length > 0 && (
          <p className="mt-4 text-sm text-muted-foreground">
            These show the words and pictures of the last build. After changing the words below, the scenes, the logo or the colours, build again to redraw
            them. When you publish, the chosen thumbnail is published with the video (all five if none is chosen).
          </p>
        )}
      </Panel>

      <Panel
        icon={Type}
        title="Words on the thumbnails"
        hint="Optional. A row left empty gets its headline from the title, end card and narration, and the end card's button text as its call to action."
        action={
          <Button variant="outline" disabled={busy || writing || !narrations.length} onClick={() => void write()}>
            {writing ? <LoaderCircle className="animate-spin" /> : <Sparkles />} {writing ? "Writing… up to a minute" : "Write them for me"}
          </Button>
        }
      >
        <ol className="space-y-3">
          {rows.map((row, index) => (
            <li key={index} className="grid items-center gap-x-3 gap-y-2 sm:grid-cols-[1.5rem_minmax(0,1.6fr)_minmax(0,1fr)]">
              <span className="font-mono text-sm text-muted-foreground max-sm:hidden">{index + 1}</span>
              <Input
                aria-label={`Thumbnail ${index + 1} headline`}
                placeholder={index === 0 ? "Headline, up to about six words (automatic if empty)" : "Automatic"}
                value={row.headline}
                onChange={(event) => setRow(index, { headline: event.target.value })}
              />
              <Input
                aria-label={`Thumbnail ${index + 1} call to action`}
                placeholder={index === 0 ? "Call to action, such as Book a free demo" : "Automatic"}
                value={row.cta ?? ""}
                disabled={!row.headline.trim()}
                onChange={(event) => setRow(index, { cta: event.target.value })}
              />
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[0.82rem] text-muted-foreground">
          Your rows are used first, in order, so fill them from the top. "Write them for me" uses Claude Code on this computer; it is free and nothing is saved until
          you press Save.
        </p>
      </Panel>

      <Panel icon={PlaySquare} title="In the video">
        <label htmlFor="thumbnail-in-video" className={cn("flex items-start gap-3 rounded-xl border bg-panel/60 p-3.5 select-none", inVideo && "border-primary bg-primary/10")}>
          <Checkbox
            id="thumbnail-in-video"
            className="mt-0.5"
            checked={inVideo}
            onCheckedChange={(state) => onChange({ ...thumbnail, in_video: state === true, choice: choice ?? 1 })}
          />
          <span className="min-w-0">
            <span className="block font-medium">Show the chosen thumbnail at the start of the video</span>
            <span className="block text-sm text-muted-foreground">
              WhatsApp, LinkedIn and many other apps use a video's first frame as its cover picture. With this on, every format opens with thumbnail{" "}
              {choice ?? 1} for a moment, drawn to fit that format, and the voice and captions start after it.
            </span>
          </span>
        </label>
        {inVideo && (
          <Field label="How long it stays (seconds)" htmlFor="thumbnail-seconds" className="mt-4 max-w-xs" hint="Between 0.5 and 3. The video becomes this much longer.">
            <NumberInput id="thumbnail-seconds" min={0.5} max={3} step={0.5} value={thumbnail.seconds ?? 1} onChange={(seconds) => onChange({ ...thumbnail, seconds })} />
          </Field>
        )}
      </Panel>
    </div>
  )
}
