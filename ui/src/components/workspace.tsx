import type { ReactNode } from "react"
import { ArrowLeft, Clapperboard, FileQuestion, LayoutTemplate, LoaderCircle, Lock, type LucideIcon, Plus, Redo2, Save, Undo2 } from "lucide-react"

import { Pick } from "@/components/fields"
import { hasGuide, MiniGuide } from "@/components/MiniGuide"
import { EmptyState, Headline, PageHeader, pageTitle, ProjectRow } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import type { Scene, SceneClips } from "@/lib/api"
import { duration } from "@/lib/format"
import { spokenSeconds } from "@/lib/project"
import { go, useStudio, type Workspace } from "@/lib/studio"
import { cn } from "@/lib/utils"

const IMAGE = /\.(png|jpe?g|webp)$/i

/** A workspace opened without a video: choose one. */
export function PickProject({ page, title, hint }: { page: Workspace; title: string; hint: string }) {
  const state = useStudio().state!
  return (
    <>
      <PageHeader title={title} hint={hint}>{hasGuide(page) && <MiniGuide id={page} />}</PageHeader>
      {state.projects.length ? (
        <section className="max-w-3xl">
          <h2 className="label-mono mb-3">Choose a video</h2>
          <ul>
            {state.projects.map((project) => (
              <ProjectRow key={project.name} project={project} languages={state.options.languages} hash={`${page}/${project.name}`} />
            ))}
          </ul>
        </section>
      ) : (
        <EmptyState icon={Clapperboard} title="No videos yet" action={<Button onClick={() => go("new")}><Plus /> Create your first video</Button>}>
          This workspace works on the scenes of a saved video.
        </EmptyState>
      )}
    </>
  )
}

/** Title row of a workspace: which video, a way to switch, and Save. */
export function WorkspaceHeader({
  page,
  title,
  name,
  projectTitle,
  unsaved,
  saving,
  busy,
  onSave,
  problem,
  undo,
  redo,
  children,
}: {
  page: Workspace | "exports" | "make"
  title: string
  name: string
  projectTitle: string
  unsaved: boolean
  saving: boolean
  busy: boolean
  onSave: () => void
  /** Why the latest change could not be saved by itself, if it could not. */
  problem?: string | null
  /** Step back and forward through changes; null when there is nothing to undo or redo, undefined to hide the buttons. */
  undo?: (() => void) | null
  redo?: (() => void) | null
  children?: ReactNode
}) {
  const projects = useStudio().state!.projects
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <p className="label-mono mb-3">{title}</p>
        <h1 className={cn("line-clamp-2", pageTitle)}><Headline>{projectTitle}</Headline></h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {problem ? (
            <span className="text-warning">not saved yet: {problem}</span>
          ) : unsaved ? (
            <span className="text-muted-foreground">saving…</span>
          ) : (
            "all changes saved"
          )}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {undo !== undefined && (
          <>
            <Button variant="outline" size="icon-lg" aria-label="Undo" title="Undo the last change" disabled={!undo} onClick={() => undo?.()}>
              <Undo2 />
            </Button>
            <Button variant="outline" size="icon-lg" aria-label="Redo" title="Redo" disabled={!redo} onClick={() => redo?.()}>
              <Redo2 />
            </Button>
          </>
        )}
        {hasGuide(page) && <MiniGuide id={page} />}
        {children}
        {projects.length > 1 && (
          <div className="w-52">
            <Pick
              id="workspace-project"
              label="Video"
              value={name}
              onChange={(next) => {
                if (!unsaved || window.confirm("You have changes that are not saved. Leave without saving them?")) go(`${page}/${next}`)
              }}
              options={projects.map((project) => [project.name, project.title])}
            />
          </div>
        )}
        {/* Changes save themselves; this is for the moment a change could not be saved and has now been put right. */}
        {(problem || saving) && (
          <Button disabled={busy} onClick={onSave}>
            {saving ? <LoaderCircle className="animate-spin" /> : <Save />} Save now
          </Button>
        )}
      </div>
    </div>
  )
}

export function WorkspaceMissing({ message }: { message: string }) {
  return (
    <EmptyState
      icon={FileQuestion}
      title="This video could not be opened"
      action={
        <Button onClick={() => go("projects")}>
          <ArrowLeft /> Back to projects
        </Button>
      }
    >
      {message}
    </EmptyState>
  )
}

export function WorkspaceLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  )
}

/** What kind of picture a scene has. */
export function pictureKind(scene: Scene): "design" | "file" | "ai" {
  return scene.visual.design ? "design" : scene.visual.file ? "file" : "ai"
}

/**
 * The picture of a scene as far as it exists: the designed scene's words, the owner's file,
 * or the AI clip the next build will use. `controls` gives a playable video instead of a still.
 */
export function ScenePicture({
  project,
  scene,
  clipKey,
  controls = false,
  className,
}: {
  project: string
  scene: Scene
  /** The clip to show; for an AI scene this is `in_use` from the scenes list. */
  clipKey?: string | null
  controls?: boolean
  className?: string
}) {
  const box = cn("grid aspect-video place-items-center overflow-hidden bg-media text-media-foreground", className)
  const design = scene.visual.design
  const footage = (scene.made_with === "flow" || scene.made_with === "veo" || scene.made_with === "own") && Boolean(scene.visual.file)
  if (design?.code && !footage) {
    const poster = `/poster/${encodeURIComponent(project)}/${scene.id}-wide.jpg`
    return (
      <div className={box}>
        {controls ? (
          <video src={`/film/${encodeURIComponent(project)}/${scene.id}-wide.mp4`} poster={poster} preload="metadata" muted playsInline controls className="size-full object-contain" />
        ) : (
          <img src={poster} alt="" loading="lazy" className="size-full object-cover" />
        )}
      </div>
    )
  }
  if (design && !footage)
    return (
      <div className={box}>
        <span className="flex max-w-full flex-col items-center gap-1 px-2 text-center">
          <LayoutTemplate className={controls ? "size-7" : "size-4"} />
          <span className={cn("max-w-full truncate font-medium text-white/90", controls ? "text-lg" : "text-[0.65rem]")}>
            {design.headline || design.heading || design.value || design.caption || "Designed scene"}
          </span>
          {controls && <span className="text-sm">Designed scene ({design.template}). It is drawn for each format when the video is built.</span>}
        </span>
      </div>
    )
  const file = scene.visual.file
  if (file) {
    const source = `/asset/${encodeURIComponent(project)}/${encodeURIComponent(file.split("/").pop()!)}`
    return (
      <div className={box}>
        {IMAGE.test(file) ? (
          <img src={source} alt="" className="size-full object-contain" />
        ) : (
          <video src={source + "#t=0.1"} preload="metadata" muted playsInline controls={controls} className="size-full object-contain" />
        )}
      </div>
    )
  }
  if (!clipKey && scene.visual.still)
    return (
      <div className={box}>
        <img src={`/asset/${encodeURIComponent(project)}/${encodeURIComponent(scene.visual.still.split("/").pop()!)}`} alt="" className="size-full object-contain" />
      </div>
    )
  if (clipKey)
    return (
      <div className={box}>
        <video key={clipKey} src={`/clip/${clipKey}.mp4#t=0.1`} preload="metadata" muted playsInline controls={controls} className="size-full object-contain" />
      </div>
    )
  return (
    <div className={box}>
      <span className="flex flex-col items-center gap-1.5 text-center">
        <Clapperboard className={controls ? "size-8 opacity-60" : "size-4 opacity-60"} />
        {controls && <span className="text-sm">No clip has been made for this description yet.</span>}
      </span>
    </div>
  )
}

/** Built length when known, otherwise a guess from the narration, marked with ~. */
export function sceneLength(scene: Scene, made?: SceneClips): string {
  if (made?.seconds != null) return duration(made.seconds)
  if (!scene.narration.trim()) return "–"
  return "~" + duration(Math.max(spokenSeconds(scene.narration), scene.min_duration ?? 0))
}

/** The numbered list of scenes down the left of a workspace. `extra` adds things to a row (move buttons, a status). */
export function SceneList({
  project,
  scenes,
  clips,
  selected,
  onSelect,
  extra,
  rowProps,
}: {
  project: string
  scenes: Scene[]
  clips: Record<string, SceneClips>
  selected: string
  onSelect: (id: string) => void
  extra?: (scene: Scene, index: number) => ReactNode
  rowProps?: (scene: Scene, index: number) => React.LiHTMLAttributes<HTMLLIElement>
}) {
  return (
    <ol className="space-y-1" aria-label="Scenes">
      {scenes.map((scene, index) => {
        const on = scene.id === selected
        return (
          <li key={scene.id} {...rowProps?.(scene, index)} className={cn("rounded-xl border border-transparent", on && "border-primary/70 bg-card shadow-card", rowProps?.(scene, index).className)}>
            <div className="flex items-center gap-1 pr-1">
              <button
                type="button"
                aria-current={on ? "true" : undefined}
                onClick={() => onSelect(scene.id)}
                className={cn(
                  "flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  !on && "hover:bg-muted",
                )}
              >
                <span className={cn("w-6 shrink-0 text-center font-mono text-xs", on ? "text-highlight" : "text-muted-foreground")}>{String(index + 1).padStart(2, "0")}</span>
                <ScenePicture project={project} scene={scene} clipKey={clips[scene.id]?.in_use} className="w-[4.5rem] shrink-0 rounded-md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{scene.narration.trim() || "No narration yet"}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                    {sceneLength(scene, clips[scene.id])}
                    {scene.approved && (
                      <span className="inline-flex items-center gap-1 text-success">
                        <Lock className="size-3" /> Approved
                      </span>
                    )}
                  </span>
                </span>
              </button>
              {extra?.(scene, index)}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/** A bordered column of a workspace with a small heading. */
export function Column({ icon: Icon, title, action, children, className }: { icon: LucideIcon; title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-2xl bg-card shadow-card", className)}>
      <header className="flex h-12 items-center justify-between gap-2 px-4 pt-1">
        <h2 className="label-mono flex items-center gap-2">
          <Icon className="text-brand size-3.5" /> {title}
        </h2>
        {action}
      </header>
      <div className="px-4 pb-4">{children}</div>
    </section>
  )
}
