import type { ReactNode } from "react"
import {
  ArrowRight,
  Clapperboard,
  CloudUpload,
  ExternalLink,
  FolderOpen,
  HardDrive,
  Link2,
  ListChecks,
  LoaderCircle,
  Palette,
  PenLine,
  Plus,
  Send,
  type LucideIcon,
} from "lucide-react"

import { EmptyState, Integrations, Panel, ProjectRow, tone } from "@/components/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { STUDIO } from "@/lib/api"
import { day, fileSize } from "@/lib/format"
import { go, useStudio } from "@/lib/studio"

const JOB_WORDS = { build: "Building", clips: "Making clips", images: "Making images", characters: "Making characters", voice: "Recording the voice", backup: "Backing up", "backup-check": "Checking the backup", sync: "Saving to GitHub", publish: "Publishing", verify: "Checking the published copy of" }

const ACTIONS: { icon: LucideIcon; title: string; about: string; hash: string }[] = [
  { icon: PenLine, title: "Create video from a topic", about: "Describe it; the studio drafts the script", hash: "new" },
  { icon: FolderOpen, title: "Open a project", about: "Edit, rebuild or publish", hash: "projects" },
  { icon: Palette, title: "Set up a brand kit", about: "Logo, colours and end card", hash: "brands" },
  { icon: Send, title: "Published versions", about: "Download every format", hash: "exports" },
]

function greeting() {
  const hour = new Date().getHours()
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
}

/** A titled list on the page itself (no card), as in an issue tracker. */
function Section({ title, count, action, children }: { title: string; count?: number; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <header className="mb-2 flex items-center justify-between gap-3 border-b pb-2">
        <h2 className="flex items-baseline gap-2 text-sm font-semibold">
          {title}
          {count != null && <span className="font-mono text-xs font-normal text-muted-foreground">{count}</span>}
        </h2>
        {action}
      </header>
      {children}
    </section>
  )
}

export function Dashboard() {
  const { state: loaded, job } = useStudio()
  const state = loaded!
  const { storage, integrations, releases, repo, projects } = state
  const languages = state.options.languages
  const used = storage.total - storage.free
  const connected = [integrations.sarvam, integrations.fal, integrations.github].filter(Boolean).length
  const inProgress = projects.filter((project) => project.status !== "Released")
  const published = projects.filter((project) => project.status === "Released")
  const awaiting = projects.filter((project) => project.status === "Built")
  const jobProject = job.project ? (job.project === STUDIO ? "The whole studio" : (projects.find((project) => project.name === job.project)?.title ?? job.project)) : null

  return (
    <>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">{greeting()}</h1>
          <p className="mt-1 text-muted-foreground">
            {projects.length
              ? `${projects.length} ${projects.length === 1 ? "video" : "videos"} · ${inProgress.length} in progress · ${releases.length} published ${releases.length === 1 ? "version" : "versions"}`
              : "Start with your first video."}
          </p>
        </div>
        <Button size="lg" onClick={() => go("new")}>
          <Plus /> New project
        </Button>
      </div>

      <ul className="mb-8 grid gap-3 sm:grid-cols-2 wide:grid-cols-4" aria-label="Quick actions">
        {ACTIONS.map((action) => (
          <li key={action.title}>
            <button
              type="button"
              onClick={() => go(action.hash)}
              className="flex h-full w-full items-start gap-3 rounded-xl border bg-card p-3.5 text-left transition outline-none hover:border-primary/70 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <action.icon className="mt-0.5 size-[18px] shrink-0 text-primary-soft" />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{action.title}</span>
                <span className="block text-sm text-muted-foreground">{action.about}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="grid gap-8 wide:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-8">
          {projects.length === 0 && (
            <EmptyState
              icon={Clapperboard}
              title="No videos yet"
              action={
                <Button onClick={() => go("new")}>
                  <Plus /> Create your first video
                </Button>
              }
            >
              Write a few scenes, choose a voice, and the studio makes every format for you.
            </EmptyState>
          )}

          {inProgress.length > 0 && (
            <Section
              title="In progress"
              count={inProgress.length}
              action={
                <Button variant="link" className="h-auto p-0 text-primary-soft" onClick={() => go("projects")}>
                  All projects <ArrowRight />
                </Button>
              }
            >
              <ul>
                {inProgress.slice(0, 6).map((project) => (
                  <ProjectRow key={project.name} project={project} languages={languages} />
                ))}
              </ul>
            </Section>
          )}

          {published.length > 0 && (
            <Section title="Recently completed" count={published.length}>
              <ul>
                {published.slice(0, 5).map((project) => (
                  <ProjectRow key={project.name} project={project} languages={languages} />
                ))}
              </ul>
            </Section>
          )}

          {releases.length > 0 && (
            <Section
              title="Recent activity"
              action={
                <Button variant="link" className="h-auto p-0 text-primary-soft" onClick={() => go("exports")}>
                  Export Studio <ArrowRight />
                </Button>
              }
            >
              <ul className="divide-y">
                {releases.slice(0, 5).map((release) => (
                  <li key={release.tag || release.url} className="flex items-center gap-3 px-2 py-2.5">
                    <CloudUpload className="size-4 shrink-0 text-muted-foreground" />
                    <p className="min-w-0 flex-1 truncate">
                      Published <span className="font-medium">{release.title}</span>{" "}
                      <span className="font-mono text-xs text-muted-foreground">
                        v{release.version} · {languages[release.language] || release.language}
                      </span>
                    </p>
                    <span className="shrink-0 text-sm text-muted-foreground">{day(release.released)}</span>
                    <a
                      href={release.url}
                      target="_blank"
                      rel="noopener"
                      aria-label={`Open ${release.title} version ${release.version} on GitHub`}
                      className="rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <ExternalLink className="size-4" />
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        <div className="grid content-start gap-5 md:grid-cols-2 wide:grid-cols-1">
          <Panel icon={ListChecks} title="Queue">
            {job.running && job.action ? (
              <a href={job.project === STUDIO ? "#backups" : "#p/" + job.project} className="flex items-center gap-3 rounded-lg border border-primary/40 bg-primary/10 p-3 hover:bg-primary/15">
                <LoaderCircle className="size-5 shrink-0 animate-spin text-primary-soft" />
                <span className="min-w-0">
                  <span className="block font-medium">{JOB_WORDS[job.action]}</span>
                  <span className="block truncate text-sm text-muted-foreground">{jobProject}</span>
                </span>
              </a>
            ) : (
              <p className="text-sm text-muted-foreground">Nothing is being built. The studio works on one video at a time.</p>
            )}
            {awaiting.length > 0 && (
              <div className="mt-4 border-t pt-4">
                <p className="mb-2 text-sm font-medium">Built, waiting for you to publish</p>
                <ul className="space-y-1">
                  {awaiting.slice(0, 4).map((project) => (
                    <li key={project.name}>
                      <a href={"#p/" + project.name} className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                        <span className="truncate">{project.title}</span>
                        <span className="shrink-0 font-mono text-xs text-muted-foreground">v{project.version}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Panel>

          <Panel
            icon={Link2}
            title="Services"
            action={
              <Badge className={connected === 3 ? tone.success : tone.warning}>{connected === 3 ? "All connected" : `${connected} of 3 connected`}</Badge>
            }
          >
            <Integrations state={state} />
          </Panel>

          <Panel icon={HardDrive} title="Storage" className="md:col-span-2 wide:col-span-1">
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <span className="text-sm text-muted-foreground">Generated media</span>
              <span className="font-mono text-sm tabular-nums">{fileSize(storage.cache)}</span>
            </div>
            <Progress value={Math.round((used / storage.total) * 100)} className="h-1.5" aria-label="Disk space used" />
            <p className="mt-3 text-sm text-muted-foreground">
              {fileSize(storage.free)} free of {fileSize(storage.total)} on this drive
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{state.backup.length ? "Backup: " + state.backup.join(", ") : "No backup disk chosen yet"}</p>
            {repo && (
              <a href={repo} target="_blank" rel="noopener" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-primary-soft hover:underline">
                {repo.replace("https://", "")} <ExternalLink className="size-3.5" />
              </a>
            )}
          </Panel>
        </div>
      </div>
    </>
  )
}
