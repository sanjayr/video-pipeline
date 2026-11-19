import { useState, type ReactNode } from "react"
import { CircleCheck, CircleDashed, Clapperboard, FolderGit2, Image as ImageIcon, ImageOff, Mic, TriangleAlert, type LucideIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import type { AppState, ProjectSummary, Status } from "@/lib/api"
import { day, duration, shape } from "@/lib/format"
import { go } from "@/lib/studio"
import { cn } from "@/lib/utils"

export const tone = {
  success: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-destructive/30 bg-destructive/10 text-destructive",
  muted: "border-border bg-muted text-muted-foreground",
  primary: "border-primary/40 bg-primary/10 text-primary-soft",
}

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  if (status === "Released")
    return (
      <Badge className={cn(tone.success, className)}>
        <CircleCheck /> Published
      </Badge>
    )
  if (status === "Built")
    return (
      <Badge className={cn(tone.primary, className)}>
        <CircleCheck /> Built
      </Badge>
    )
  return (
    <Badge className={cn(tone.muted, className)}>
      <CircleDashed /> Draft
    </Badge>
  )
}

/**
 * A heading in the landing-page style: when it is plain words, the last word carries the brand gradient
 * ("Every version, every <grad>format</grad>"). One word alone stays plain ink.
 */
export function Headline({ children }: { children: ReactNode }) {
  if (typeof children !== "string") return <>{children}</>
  const at = children.trimEnd().lastIndexOf(" ")
  if (at < 1) return <>{children}</>
  return (
    <>
      {children.slice(0, at + 1)}
      <span className="grad">{children.slice(at + 1)}</span>
    </>
  )
}

/** Size and weight of every page's main heading. */
export const pageTitle = "font-heading text-[clamp(1.9rem,3.2vw,2.75rem)] leading-[1.06] font-medium tracking-[-0.032em]"

export function PageHeader({ title, label, hint, children }: { title: ReactNode; label?: ReactNode; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        {label && <p className="label-mono mb-3">{label}</p>}
        <h1 className={cn("flex flex-wrap items-center gap-3", pageTitle)}>
          <span><Headline>{title}</Headline></span>
        </h1>
        {hint && <p className="mt-2 max-w-2xl text-muted-foreground">{hint}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}

export function Panel({
  icon: Icon,
  title,
  hint,
  action,
  children,
  className,
  id,
}: {
  icon?: LucideIcon
  title: ReactNode
  hint?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  id?: string
}) {
  return (
    <section id={id} className={cn("scroll-mt-24 rounded-2xl bg-card p-5 shadow-card sm:p-7", className)}>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          {Icon && <Icon className="text-brand mt-0.5 size-[18px] shrink-0" />}
          <div className="min-w-0">
            <h2 className="font-heading text-[1.15rem] leading-tight font-medium tracking-[-0.015em]">{title}</h2>
            {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
          </div>
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-input bg-card/50 px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-6" />
      </span>
      <div>
        <p className="font-medium">{title}</p>
        {children && <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{children}</p>}
      </div>
      {action}
    </div>
  )
}

/** Width over height of the video's preview picture: the wide shape when the video has one, else its first shape. */
function frameRatio(project: ProjectSummary): number {
  const shapes = project.shapes ?? []
  const [w, h] = (shapes.includes("16x9") || !shapes.length ? "16x9" : shapes[0]).split("x").map(Number)
  return w > 0 && h > 0 ? w / h : 16 / 9
}

/** The shapes a video is made in, as people say them: "16:9 · 9:16". */
function shapesOf(project: ProjectSummary): string {
  return project.shapes?.length ? project.shapes.map(shape).join(" · ") : `${project.formats} ${project.formats === 1 ? "format" : "formats"}`
}

function useThumb(project: ProjectSummary) {
  const [broken, setBroken] = useState(false)
  return {
    src: !broken ? `/thumb/${project.name}.jpg?${Math.round(project.modified)}` : null,  // built or not: every video has a cover
    onError: () => setBroken(true),
  }
}

export function ProjectCard({ project, languages, menu }: { project: ProjectSummary; languages: Record<string, string>; menu?: ReactNode }) {
  const thumb = useThumb(project)
  const ratio = frameRatio(project)
  return (
    <div className="relative">
    <button
      type="button"
      onClick={() => go("make/" + project.name)}
      className="group block w-full rounded-2xl bg-card p-2.5 text-left shadow-card transition duration-300 hover:-translate-y-0.5 hover:shadow-deep focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <div className={cn("relative grid aspect-video place-items-center overflow-hidden rounded-xl", thumb.src && ratio < 1.7 ? "bg-muted py-2.5" : "bg-media")}>
        {thumb.src && ratio < 1.7 ? (
          <span className="relative h-full overflow-hidden rounded-md bg-media shadow-md ring-1 ring-black/10" style={{ aspectRatio: String(ratio) }}>
            <img src={thumb.src} alt="" loading="lazy" onError={thumb.onError} className="absolute inset-0 size-full object-cover" />
          </span>
        ) : thumb.src ? (
          <img src={thumb.src} alt="" loading="lazy" onError={thumb.onError} className="absolute inset-0 size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1.5 text-sm text-media-foreground">
            {project.status === "Draft" ? <Clapperboard className="size-7 opacity-60" /> : <ImageOff className="size-7 opacity-60" />}
            {project.status === "Draft" ? "Not built yet" : "No preview"}
          </span>
        )}
        {project.duration != null && (
          <span className="absolute right-2.5 bottom-2.5 rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-xs font-medium text-white tabular-nums">
            {duration(project.duration)}
          </span>
        )}
      </div>
      <div className="space-y-2 px-2 pt-3.5 pb-2">
        <p className={cn("truncate text-[1.02rem] tracking-[-0.01em]", menu && "pr-8")} title={project.title}>
          {project.title}
        </p>
        <StatusBadge status={project.status} />
        <p className="truncate text-sm text-muted-foreground">
          {languages[project.language] || project.language} · {shapesOf(project)} · {day(new Date(project.modified * 1000).toISOString())}
        </p>
      </div>
    </button>
    {menu && <div className="absolute right-3 bottom-[5rem]">{menu}</div>}
    </div>
  )
}

/** One project as a line in a list: small picture, title, the facts in a row, status and when it last changed. */
export function ProjectRow({
  project,
  languages,
  hash,
  note,
}: {
  project: ProjectSummary
  languages: Record<string, string>
  /** Where a click goes; the project's own page unless given. */
  hash?: string
  /** Shown under the title instead of the facts: what this video is waiting for. */
  note?: string
}) {
  const thumb = useThumb(project)
  const ratio = frameRatio(project)
  return (
    <li>
      <button
        type="button"
        onClick={() => go(hash ?? "make/" + project.name)}
        className="flex w-full items-center gap-3.5 rounded-xl px-2.5 py-2.5 text-left transition outline-none hover:bg-card hover:shadow-card focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className={cn("relative grid aspect-video w-32 shrink-0 place-items-center overflow-hidden rounded-lg text-media-foreground", thumb.src && ratio < 1.7 ? "bg-muted py-1" : "bg-media")}>
          {thumb.src && ratio < 1.7 ? (
            <span className="relative h-full overflow-hidden rounded bg-media shadow ring-1 ring-black/10" style={{ aspectRatio: String(ratio) }}>
              <img src={thumb.src} alt="" loading="lazy" onError={thumb.onError} className="absolute inset-0 size-full object-cover" />
            </span>
          ) : thumb.src ? (
            <img src={thumb.src} alt="" loading="lazy" onError={thumb.onError} className="absolute inset-0 size-full object-cover" />
          ) : (
            <Clapperboard className="size-5 opacity-60" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium" title={project.title}>
            {project.title}
          </span>
          {note && <span className="mt-0.5 block truncate text-sm text-highlight">{note}</span>}
          <span className={cn("mt-0.5 block truncate text-sm text-muted-foreground", note && "max-sm:hidden")}>
            {project.duration != null ? duration(project.duration) + " · " : ""}{languages[project.language] || project.language} ·{" "}
            {project.scenes} {project.scenes === 1 ? "scene" : "scenes"} · {shapesOf(project)}
          </span>
        </span>
        <StatusBadge status={project.status} className="max-sm:hidden" />
        <span className="w-24 shrink-0 text-right text-sm text-muted-foreground max-md:hidden">
          {day(new Date(project.modified * 1000).toISOString())}
        </span>
      </button>
    </li>
  )
}

function Integration({ icon: Icon, name, about, ok, missing, okLabel = "Connected" }: { icon: LucideIcon; name: string; about: ReactNode; ok: boolean; missing: string; okLabel?: string }) {
  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span className="text-brand grid size-9 shrink-0 place-items-center rounded-xl bg-muted">
        <Icon className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{name}</p>
        <p className="text-sm break-words text-muted-foreground">{about}</p>
      </div>
      {ok ? (
        <Badge className={tone.success}>
          <CircleCheck /> {okLabel}
        </Badge>
      ) : (
        <Badge className={tone.warning}>
          <TriangleAlert /> {missing}
        </Badge>
      )}
    </li>
  )
}

/** The three services the studio relies on. `detailed` adds the set-up instructions shown in Settings. */
export function Integrations({ state, detailed = false }: { state: AppState; detailed?: boolean }) {
  const code = "rounded bg-muted px-1 py-0.5 font-mono text-[0.8rem] text-foreground"
  const key = (line: string) => (
    <>
      Add the line <code className={code}>{line}=…</code> to the keys file <code className={code}>D:\_cache\ai-keys.env</code>
    </>
  )
  const found = (
    <>
      Key found in <code className={code}>D:\_cache\ai-keys.env</code>
    </>
  )
  return (
    <ul className="divide-y">
      <Integration
        icon={ImageIcon}
        name="Google Flow"
        about={detailed ? "Runs in your own Chrome window; no key. Check now on the Automations page tests the connection." : "Scene images, characters and clips"}
        ok={state.integrations.flow}
        okLabel="Installed"
        missing="Not installed"
      />
      <Integration
        icon={Mic}
        name="Sarvam AI"
        about={detailed ? (state.integrations.sarvam ? found : key("SARVAM_API_KEY")) : "Indian voices (text to speech)"}
        ok={state.integrations.sarvam}
        missing="Key needed"
      />
      <Integration
        icon={Clapperboard}
        name="fal.ai"
        about={detailed ? (state.integrations.fal ? found : key("FAL_KEY")) : "AI video clips"}
        ok={state.integrations.fal}
        missing="Key needed"
      />
      <Integration
        icon={FolderGit2}
        name="GitHub"
        about={detailed ? state.repo.replace("https://", "") || "No repository connected yet" : "Published versions and repository"}
        ok={state.integrations.github}
        missing="Not set up"
      />
    </ul>
  )
}
