import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  ArrowLeft,
  ArrowRight,
  Captions,
  Clapperboard,
  Film,
  FolderOpen,
  Hammer,
  Image as ImageIcon,
  LoaderCircle,
  Mic,
  Music,
  Redo2,
  Send,
  SlidersHorizontal,
  TriangleAlert,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react"
import { toast } from "sonner"

import { Field, FormatChecks, NumberInput } from "@/components/fields"
import { JobPanel } from "@/components/JobPanel"
import { Button } from "@/components/ui/button"
import { Column, PickProject, pictureKind, ScenePicture, WorkspaceHeader, WorkspaceLoading, WorkspaceMissing } from "@/components/workspace"
import { api, type Project } from "@/lib/api"
import { useProjectDraft } from "@/lib/draft"
import { duration, fileSize, shape, variantName } from "@/lib/format"
import { DEFAULT_MUSIC_DB, endCardWith } from "@/lib/project"
import { useStudio } from "@/lib/studio"
import { layout, matchesBuild, timecode, type Slot } from "@/lib/timeline"
import { cn } from "@/lib/utils"

export function VideoEditor({ name }: { name: string | null }) {
  if (!name)
    return <PickProject page="video-editor" title="Video Editor" hint="See a video on a timeline: reorder scenes, hold a scene longer, set the music level, and watch the result." />
  return <EditorView key={name} name={name} />
}

type Selected =
  | { kind: "scene" | "voice"; id: string }
  | { kind: "music" | "end" | "opening" | "logo" }
  | { kind: "cue"; index: number }

const LABEL = 92 // width of the track names, in pixels
const same = (a: Selected | null, b: Selected) => JSON.stringify(a) === JSON.stringify(b)

/** One row of the timeline: its name on the left, its blocks laid out by time on the right. */
function Track({ code, name, width, height = 44, children }: { code: string; name: string; width: number; height?: number; children: ReactNode }) {
  return (
    <div className="flex border-b last:border-b-0">
      <div className="sticky left-0 z-20 flex shrink-0 items-center gap-2 border-r bg-card px-2.5" style={{ width: LABEL }}>
        <span className="font-mono text-xs font-medium text-muted-foreground">{code}</span>
        <span className="truncate text-xs">{name}</span>
      </div>
      <div className="relative" style={{ width, height }}>
        {children}
      </div>
    </div>
  )
}

function Block({
  start,
  length,
  pps,
  on,
  tone,
  label,
  title,
  onSelect,
  children,
  ...rest
}: {
  start: number
  length: number
  pps: number
  on: boolean
  tone: "video" | "overlay" | "voice" | "music" | "text"
  label: ReactNode
  title: string
  onSelect: () => void
  children?: ReactNode
} & Omit<React.HTMLAttributes<HTMLDivElement>, "title">) {
  const colours = {
    video: "border-primary/50 bg-primary/15",
    overlay: "border-[#8c7bd8]/50 bg-[#8c7bd8]/15",
    voice: "border-success/50 bg-success/15",
    music: "border-[#5a9bd4]/50 bg-[#5a9bd4]/15",
    text: "border-border bg-muted",
  }
  return (
    <div
      {...rest}
      role="button"
      tabIndex={0}
      title={title}
      aria-pressed={on}
      onClick={(event) => {
        event.stopPropagation()
        onSelect()
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          onSelect()
        }
      }}
      className={cn(
        "absolute top-1 bottom-1 flex items-center overflow-hidden rounded-md border px-1.5 text-xs outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50",
        colours[tone],
        on && "border-primary ring-2 ring-primary/50",
        rest.className,
      )}
      style={{ left: start * pps, width: Math.max(length * pps - 1, 3) }}
    >
      <span className="truncate">{label}</span>
      {children}
    </div>
  )
}

function EditorView({ name }: { name: string }) {
  const { state, job, watch } = useStudio()
  const { details, draft, clips, voices, built, kit, replace, unsaved, saving, problem, missing, save } = useProjectDraft(name)
  const [selected, setSelected] = useState<Selected | null>(null)
  const [pps, setPps] = useState(90)
  const [shown, setShown] = useState<string | null>(null)
  const [time, setTime] = useState(0)
  const [dragged, setDragged] = useState<string | null>(null)
  const [, setTick] = useState(0)
  const undo = useRef<Project[]>([])
  const redo = useRef<Project[]>([])
  const video = useRef<HTMLVideoElement>(null)
  const latest = useRef<Project | null>(null)
  latest.current = draft

  // Undo and redo from the keyboard, except while typing in a box (the box has its own undo).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = ["INPUT", "TEXTAREA"].includes((event.target as HTMLElement).tagName)
      if (typing || !(event.ctrlKey || event.metaKey)) return
      const key = event.key.toLowerCase()
      if (key === "z" && !event.shiftKey) {
        event.preventDefault()
        step(undo.current, redo.current)
      } else if (key === "y" || (key === "z" && event.shiftKey)) {
        event.preventDefault()
        step(redo.current, undo.current)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Takes the newest project off one pile, puts the current one on the other. */
  function step(from: Project[], to: Project[]) {
    const project = from.pop()
    if (!project || !latest.current) return
    to.push(latest.current)
    replace(project)
    setTick((count) => count + 1)
  }

  if (missing) return <WorkspaceMissing message={missing} />
  if (!draft || !details) return <WorkspaceLoading />

  const options = state!.options
  const timing = options.timing
  const now = layout(draft, voices, timing, kit)
  const current = matchesBuild(now, built) && !unsaved
  const busy = saving || job.running
  const mine = job.project === name && job.status !== "idle"
  const files = details.files.filter((file) => file.exists)
  const file = files.find((item) => item.name === shown) ?? files.find((item) => !item.variant) ?? files[0] ?? null
  const card = endCardWith(draft.end_card, kit)
  const logo = Boolean(draft.logo || kit?.logo)
  const musicDb = draft.music?.volume_db ?? timing.music_db ?? DEFAULT_MUSIC_DB
  const width = Math.max(now.total * pps, 200)
  const slotOf = (id: string) => now.slots.find((slot) => slot.id === id)

  /** Every edit goes through here so it can be undone. `record` is false for the steps of one drag. */
  function change(next: Project, record = true) {
    if (record) {
      undo.current.push(draft!)
      redo.current = []
      setTick((count) => count + 1)
    }
    replace(next)
  }
  const patchScene = (id: string, patch: Partial<Project["scenes"][number]>, record = true) =>
    change({ ...draft, scenes: draft.scenes.map((scene) => (scene.id === id ? { ...scene, ...patch } : scene)) }, record)

  function move(id: string, to: number) {
    const from = draft!.scenes.findIndex((scene) => scene.id === id)
    if (from < 0 || to < 0 || to >= draft!.scenes.length || from === to) return
    const scenes = [...draft!.scenes]
    scenes.splice(to, 0, ...scenes.splice(from, 1))
    change({ ...draft!, scenes })
  }

  /** Dragging a scene's right edge holds it longer; back to its natural length removes the hold. */
  function stretch(event: React.PointerEvent, slot: Slot) {
    event.preventDefault()
    event.stopPropagation()
    const from = event.clientX
    let first = true
    const onMove = (moved: PointerEvent) => {
      const wanted = Math.round((slot.duration + (moved.clientX - from) / pps) * 10) / 10
      const scene = latest.current!.scenes.find((item) => item.id === slot.id)!
      const next = wanted <= slot.natural + 0.05 ? undefined : Math.min(wanted, 60)
      if (next === scene.min_duration) return
      patchSceneLive(slot.id, next, first)
      first = false
    }
    const onUp = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
  }
  function patchSceneLive(id: string, min_duration: number | undefined, record: boolean) {
    const project = latest.current!
    if (record) {
      undo.current.push(project)
      redo.current = []
      setTick((count) => count + 1)
    }
    replace({ ...project, scenes: project.scenes.map((scene) => (scene.id === id ? { ...scene, min_duration } : scene)) })
  }

  function seek(seconds: number) {
    if (video.current && current) video.current.currentTime = Math.max(0, Math.min(seconds, now.total))
  }

  async function build(approve = false) {
    if (unsaved && !(await save())) return
    const result = await api.act(name, "build", approve)
    if (!result.ok) toast.error(result.problems.join(" "))
    else watch(name, "build")
  }

  // ---- what the right-hand panel shows for the selected thing --------------------------------------------
  let properties: ReactNode = (
    <p className="text-sm text-muted-foreground">Click anything on the timeline to see and change it. Drag a scene sideways to move it, or drag its right edge to hold it longer.</p>
  )
  if (selected?.kind === "scene" || selected?.kind === "voice") {
    const slot = slotOf(selected.id)
    const scene = draft.scenes.find((item) => item.id === selected.id)
    if (slot && scene) {
      const kind = pictureKind(scene)
      properties = (
        <div className="space-y-4">
          <ScenePicture project={name} scene={scene} clipKey={clips[scene.id]?.in_use} className="rounded-lg" />
          <p className="text-sm">{scene.narration || <span className="text-muted-foreground">No narration yet</span>}</p>
          <dl className="space-y-1.5 text-sm">
            {[
              ["Starts at", timecode(slot.start, timing.fps)],
              ["Length", `${slot.duration.toFixed(2)} s`],
              ["Voice", `${slot.voice.toFixed(2)} s${slot.recorded ? "" : " (estimate, not recorded)"}`],
              ["Picture", kind === "ai" ? "AI clip" : kind === "file" ? "Your own file" : "Designed scene"],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-mono text-xs">{value}</dd>
              </div>
            ))}
          </dl>
          <Field label="Hold the scene for at least (seconds)" htmlFor="ve-min" hint={`It lasts ${slot.natural.toFixed(2)} s from its voice alone. A scene cannot be shorter than its narration; 0 for no minimum.`}>
            <NumberInput id="ve-min" min={0} max={60} step={0.5} value={scene.min_duration ?? 0} onChange={(value) => patchScene(scene.id, { min_duration: value || undefined })} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" disabled={slot.index === 0} onClick={() => move(scene.id, slot.index - 1)}>
              <ArrowLeft /> Earlier
            </Button>
            <Button variant="outline" disabled={slot.index === draft.scenes.length - 1} onClick={() => move(scene.id, slot.index + 1)}>
              Later <ArrowRight />
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Change the words in{" "}
            <a href={`#voice-studio/${name}/${scene.id}`} className="text-primary-soft underline underline-offset-2">
              Voice Studio
            </a>
            , the picture in{" "}
            <a href={`#storyboard/${name}/${scene.id}`} className="text-primary-soft underline underline-offset-2">
              Storyboard
            </a>
            {kind === "ai" && (
              <>
                , or try another attempt in{" "}
                <a href={`#scene-studio/${name}/${scene.id}`} className="text-primary-soft underline underline-offset-2">
                  Scene Studio
                </a>
              </>
            )}
            .
          </p>
        </div>
      )
    }
  } else if (selected?.kind === "music" && draft.music) {
    properties = (
      <div className="space-y-4">
        <p className="font-mono text-xs break-all text-muted-foreground">{draft.music.file.split("/").pop()}</p>
        <Field label={`Music level: ${musicDb} dB`} htmlFor="ve-music" hint="0 is the file's full volume. The music repeats to fit the video and fades out at the end.">
          <input
            id="ve-music"
            type="range"
            min={-40}
            max={0}
            step={1}
            value={musicDb}
            onPointerDown={() => change(draft)}
            onChange={(event) => change({ ...draft, music: { ...draft.music!, volume_db: Number(event.target.value) } }, false)}
            className="w-full accent-primary"
          />
        </Field>
        <p className="text-sm text-muted-foreground">The music lowers itself whenever someone is speaking; that is automatic and the same for every video.</p>
      </div>
    )
  } else if (selected?.kind === "end") {
    properties = (
      <div className="space-y-4">
        <p className="font-medium">{card.headline}</p>
        <Field label="End card length (seconds)" htmlFor="ve-end" hint="Between 1 and 10.">
          <NumberInput id="ve-end" min={1} max={10} step={0.5} value={card.seconds ?? timing.end_card_seconds} onChange={(seconds) => change({ ...draft, end_card: { ...card, seconds } })} />
        </Field>
        <p className="text-sm text-muted-foreground">
          Its words and colours are on the video's{" "}
          <a href={`#p/${name}/finish`} className="text-primary-soft underline underline-offset-2">
            Captions &amp; branding
          </a>{" "}
          tab.
        </p>
      </div>
    )
  } else if (selected?.kind === "opening") {
    properties = (
      <div className="space-y-4">
        <p className="text-sm">Thumbnail {draft.thumbnail?.choice ?? 1} opens the video.</p>
        <Field label="How long it stays (seconds)" htmlFor="ve-open" hint="Between 0.5 and 3.">
          <NumberInput id="ve-open" min={0.5} max={3} step={0.5} value={draft.thumbnail?.seconds ?? timing.opening_seconds} onChange={(seconds) => change({ ...draft, thumbnail: { ...draft.thumbnail, seconds } })} />
        </Field>
        <p className="text-sm text-muted-foreground">
          Choose a different thumbnail, or turn this off, on the video's{" "}
          <a href={`#p/${name}/thumbnails`} className="text-primary-soft underline underline-offset-2">
            Thumbnails
          </a>{" "}
          tab.
        </p>
      </div>
    )
  } else if (selected?.kind === "logo") {
    properties = (
      <p className="text-sm text-muted-foreground">
        The logo sits top-right over every scene. Change it on the video's{" "}
        <a href={`#p/${name}/finish`} className="text-primary-soft underline underline-offset-2">
          Captions &amp; branding
        </a>{" "}
        tab.
      </p>
    )
  } else if (selected?.kind === "cue" && built?.cues[selected.index]) {
    const cue = built.cues[selected.index]
    properties = (
      <div className="space-y-4">
        <p>{cue.text}</p>
        <p className="font-mono text-xs text-muted-foreground">
          {timecode(cue.start, timing.fps)} to {timecode(cue.end, timing.fps)}
        </p>
        <Field label="Draw captions on the video for" hint="Caption files (.srt and .vtt) are always made as well.">
          <FormatChecks
            formats={draft.formats}
            chosen={draft.burned_captions}
            onToggle={(format, on) => change({ ...draft, burned_captions: draft.formats.filter((item) => (item === format ? on : draft.burned_captions.includes(item))) })}
          />
        </Field>
        <p className="text-sm text-muted-foreground">Captions follow the narration and its timing. To change the words, edit the narration.</p>
      </div>
    )
  }

  const ticks = Array.from({ length: Math.floor(now.total) + 1 }, (_, second) => second)
  const every = pps >= 70 ? 1 : pps >= 35 ? 2 : 5

  return (
    <>
      <WorkspaceHeader page="video-editor" title="Video Editor" name={name} projectTitle={draft.title} unsaved={unsaved} saving={saving} problem={problem} busy={busy} onSave={() => void save()}>
        <Button variant="outline" size="icon-lg" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!undo.current.length} onClick={() => step(undo.current, redo.current)}>
          <Undo2 />
        </Button>
        <Button variant="outline" size="icon-lg" aria-label="Redo" title="Redo (Ctrl+Y)" disabled={!redo.current.length} onClick={() => step(redo.current, undo.current)}>
          <Redo2 />
        </Button>
        <Button variant="outline" asChild>
          <a href={`#exports/${name}`}>
            <Send /> Export Studio
          </a>
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => void build()}>
          {job.running && mine ? <LoaderCircle className="animate-spin" /> : <Hammer />} Save and build
        </Button>
      </WorkspaceHeader>

      <div className="grid items-start gap-4 wide:grid-cols-[230px_minmax(0,1fr)_300px]">
        <Column icon={FolderOpen} title="In this video">
          <ul className="space-y-0.5 text-sm">
            {(
              [
                [Film, `${draft.scenes.length} ${draft.scenes.length === 1 ? "scene" : "scenes"}`, draft.scenes[0] ? { kind: "scene", id: draft.scenes[0].id } : null],
                [Mic, `${now.slots.filter((slot) => slot.recorded).length} of ${now.slots.length} voice lines recorded`, draft.scenes[0] ? { kind: "voice", id: draft.scenes[0].id } : null],
                [Music, draft.music ? "Background music" : "No background music", draft.music ? { kind: "music" } : null],
                [ImageIcon, logo ? "Logo" : "No logo", logo ? { kind: "logo" } : null],
                [Captions, built?.cues.length ? `${built.cues.length} captions` : "Captions after a build", built?.cues.length ? { kind: "cue", index: 0 } : null],
              ] as [typeof Film, string, Selected | null][]
            ).map(([Icon, label, target]) => (
              <li key={label}>
                <button
                  type="button"
                  disabled={!target}
                  onClick={() => target && setSelected(target)}
                  className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:text-muted-foreground disabled:hover:bg-transparent"
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground" /> {label}
                </button>
              </li>
            ))}
          </ul>
          <h3 className="mt-4 mb-1.5 border-t pt-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">Finished files</h3>
          {files.length ? (
            <ul className="space-y-0.5 text-sm">
              {files.map((item) => (
                <li key={item.name}>
                  <button
                    type="button"
                    aria-pressed={file?.name === item.name}
                    onClick={() => setShown(item.name)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
                      file?.name === item.name && "bg-muted font-medium",
                    )}
                  >
                    <span>
                      {shape(item.format)}
                      {item.variant ? " " + variantName(item.variant) : ""}
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">{fileSize(item.bytes)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">None yet. Press Save and build.</p>
          )}
        </Column>

        <div className="min-w-0 rounded-xl border bg-card">
          {/* One fixed row and column: without them a tall (9:16) video grows to its own height and covers the timeline. */}
          <div className="grid grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden rounded-t-xl bg-media" style={{ height: "min(46vh, 430px)" }}>
            {file ? (
              <video
                ref={video}
                key={file.name + file.bytes}
                src={`/media/${name}/${encodeURIComponent(file.name)}?b=${file.bytes}#t=0.1`}
                controls
                playsInline
                preload="metadata"
                onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
                onSeeked={(event) => setTime(event.currentTarget.currentTime)}
                className="size-full object-contain"
              />
            ) : (
              <span className="flex flex-col items-center gap-2 text-sm text-media-foreground">
                <Clapperboard className="size-8 opacity-60" /> Nothing to play yet. Press Save and build.
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3.5 py-2.5">
            <span className="font-mono text-sm tabular-nums">
              {timecode(time, timing.fps)} <span className="text-muted-foreground">/ {timecode(now.total, timing.fps)}</span>
            </span>
            {file && (
              <span className="font-mono text-xs text-muted-foreground">
                {file.width} × {file.height} · {timing.fps} fps · {shape(file.format)}
                {file.variant ? " " + variantName(file.variant) : ""}
              </span>
            )}
          </div>
          {file && !current && (
            <p className="flex items-start gap-2 border-t px-3.5 py-2.5 text-sm text-warning">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" /> This is the last build. The timeline below has changed since; press Save and build to see it.
            </p>
          )}
        </div>

        <Column icon={SlidersHorizontal} title="Properties">
          {properties}
        </Column>
      </div>

      <section className="mt-4 rounded-xl border bg-card" aria-label="Timeline">
        <header className="flex h-11 items-center justify-between gap-3 border-b px-3.5">
          <h2 className="text-sm font-semibold">
            Timeline{" "}
            <span className="ml-1 font-mono text-xs font-normal text-muted-foreground">
              {duration(now.total)}
              {now.exact ? "" : " (estimate until every line is recorded)"}
            </span>
          </h2>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" aria-label="Zoom out" disabled={pps <= 20} onClick={() => setPps(Math.max(20, Math.round(pps / 1.5)))}>
              <ZoomOut />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label="Zoom in" disabled={pps >= 300} onClick={() => setPps(Math.min(300, Math.round(pps * 1.5)))}>
              <ZoomIn />
            </Button>
          </div>
        </header>
        <div className="overflow-x-auto">
          <div className="relative" style={{ width: LABEL + width }}>
            {/* Ruler: click to jump there. */}
            <div className="flex border-b">
              <div className="sticky left-0 z-20 shrink-0 border-r bg-card" style={{ width: LABEL }} />
              <div
                className={cn("relative h-6", current && "cursor-pointer")}
                style={{ width }}
                onClick={(event) => seek((event.clientX - event.currentTarget.getBoundingClientRect().left) / pps)}
              >
                {ticks
                  .filter((second) => second % every === 0)
                  .map((second) => (
                    <span key={second} className="absolute top-0 bottom-0 border-l pl-1 font-mono text-[0.65rem] leading-6 text-muted-foreground" style={{ left: second * pps }}>
                      {duration(second)}
                    </span>
                  ))}
              </div>
            </div>

            <Track code="V1" name="Video" width={width} height={56}>
              {now.slots.map((slot) => {
                const scene = draft.scenes[slot.index]
                const pick: Selected = { kind: "scene", id: slot.id }
                return (
                  <Block
                    key={slot.id}
                    start={slot.start}
                    length={slot.duration}
                    pps={pps}
                    on={same(selected, pick)}
                    tone="video"
                    title={`Scene ${slot.index + 1}: ${scene.narration}`}
                    label={`${slot.index + 1} · ${scene.visual.design ? "Designed scene" : scene.visual.file ? "Your file" : scene.visual.prompt || "No picture yet"}`}
                    onSelect={() => {
                      setSelected(pick)
                      seek(slot.start)
                    }}
                    draggable
                    onDragStart={(event) => {
                      setDragged(slot.id)
                      event.dataTransfer.effectAllowed = "move"
                    }}
                    onDragOver={(event) => dragged && event.preventDefault()}
                    onDragEnd={() => setDragged(null)}
                    onDrop={(event) => {
                      event.preventDefault()
                      if (dragged) move(dragged, slot.index)
                      setDragged(null)
                    }}
                    className={cn("cursor-grab", dragged === slot.id && "opacity-50")}
                  >
                    {slot.duration > slot.natural + 0.01 && (
                      <span className="absolute top-0 bottom-0 right-0 border-l border-dashed border-primary/60 bg-primary/10" style={{ width: (slot.duration - slot.natural) * pps }} aria-hidden="true" />
                    )}
                    <span
                      role="separator"
                      aria-label={`Drag to hold scene ${slot.index + 1} longer`}
                      onPointerDown={(event) => stretch(event, slot)}
                      className="absolute top-0 right-0 bottom-0 w-2 cursor-ew-resize bg-primary/40 hover:bg-primary"
                    />
                  </Block>
                )
              })}
            </Track>

            <Track code="V2" name="Overlays" width={width} height={36}>
              {now.opening > 0 && (
                <Block start={0} length={now.opening} pps={pps} on={same(selected, { kind: "opening" })} tone="overlay" title="Opening thumbnail" label="Thumbnail" onSelect={() => setSelected({ kind: "opening" })} />
              )}
              {logo && (
                <Block start={now.opening} length={now.scenesEnd - now.opening} pps={pps} on={same(selected, { kind: "logo" })} tone="overlay" title="Logo, top right" label="Logo" onSelect={() => setSelected({ kind: "logo" })} />
              )}
              {now.endCard > 0 && (
                <Block start={now.scenesEnd} length={now.endCard} pps={pps} on={same(selected, { kind: "end" })} tone="overlay" title={`End card: ${card.headline}`} label={`End card · ${card.headline}`} onSelect={() => setSelected({ kind: "end" })} />
              )}
            </Track>

            <Track code="A1" name="Voice" width={width} height={36}>
              {now.slots.map((slot) => (
                <Block
                  key={slot.id}
                  start={slot.start}
                  length={slot.voice}
                  pps={pps}
                  on={same(selected, { kind: "voice", id: slot.id })}
                  tone="voice"
                  title={draft.scenes[slot.index].narration}
                  label={slot.recorded ? draft.scenes[slot.index].narration : "Not recorded"}
                  onSelect={() => setSelected({ kind: "voice", id: slot.id })}
                  className={cn(!slot.recorded && "border-dashed opacity-70")}
                />
              ))}
            </Track>

            <Track code="A2" name="Music" width={width} height={36}>
              {draft.music && (
                <Block start={0} length={now.total} pps={pps} on={same(selected, { kind: "music" })} tone="music" title="Background music" label={`${draft.music.file.split("/").pop()} · ${musicDb} dB · lowers under the voice`} onSelect={() => setSelected({ kind: "music" })} />
              )}
            </Track>

            <Track code="T1" name="Captions" width={width} height={36}>
              {current ? (
                built!.cues.map((cue, index) => (
                  <Block
                    key={index}
                    start={cue.start}
                    length={cue.end - cue.start}
                    pps={pps}
                    on={same(selected, { kind: "cue", index })}
                    tone="text"
                    title={cue.text}
                    label={cue.text}
                    onSelect={() => {
                      setSelected({ kind: "cue", index })
                      seek(cue.start)
                    }}
                  />
                ))
              ) : (
                <span className="absolute inset-y-0 left-2 flex items-center text-xs text-muted-foreground">Captions are timed when the video is built.</span>
              )}
            </Track>

            {current && file && <span className="pointer-events-none absolute top-0 bottom-0 z-10 w-px bg-destructive" style={{ left: LABEL + time * pps }} aria-hidden="true" />}
          </div>
        </div>
        <p className="border-t px-3.5 py-2.5 text-[0.82rem] text-muted-foreground">
          Drag a scene to reorder it; drag its right edge to hold it longer. Trimming, cropping, transitions and separate sound effects are not available: the studio
          fits each picture to its narration itself.
        </p>
      </section>

      {mine && (
        <section className="mt-4 rounded-xl border bg-card p-4">
          <JobPanel job={job} name={name} estimate={details.estimate?.total} busy={busy} onApprove={() => void build(true)} />
        </section>
      )}
    </>
  )
}
