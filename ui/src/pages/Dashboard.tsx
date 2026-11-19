import type { ReactNode } from "react"
import {
  ArrowRight,
  Clapperboard,
  CloudUpload,
  ExternalLink,
  FolderOpen,
  HardDrive,
  LoaderCircle,
  Palette,
  Plus,
  Send,
  type LucideIcon,
} from "lucide-react"

import { MiniGuide } from "@/components/MiniGuide"
import { EmptyState, pageTitle, ProjectRow } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { STUDIO } from "@/lib/api"
import { day, fileSize } from "@/lib/format"
import { go, useStudio } from "@/lib/studio"

const JOB_WORDS = { social: "Posting to social media", build: "Building", animate: "Animating a scene", footage: "Making footage", clips: "Making clips", images: "Making images", characters: "Making characters", voice: "Recording the voice", backup: "Backing up", "backup-check": "Checking the backup", sync: "Saving to GitHub", publish: "Publishing", verify: "Checking the published copy of" }

const ACTIONS: { icon: LucideIcon; title: string; about: string; hash: string }[] = [
  { icon: FolderOpen, title: "Open a video", about: "Edit, rebuild or publish", hash: "projects" },
  { icon: Palette, title: "Set up a brand kit", about: "Logo, colours and end card", hash: "brands" },
  { icon: Send, title: "Published versions", about: "Download every format", hash: "exports" },
]

function greeting() {
  const hour = new Date().getHours()
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
}

/** A titled list in a white card: small mono label, the rows, an optional link on the right. */
function Section({ title, count, action, children }: { title: string; count?: number; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-card p-3 shadow-card sm:p-4">
      <header className="mb-1 flex items-center justify-between gap-3 px-2.5 pt-1.5 pb-2">
        <h2 className="label-mono flex items-baseline gap-2">
          {title}
          {count != null && <span className="text-highlight">{count}</span>}
        </h2>
        {action}
      </header>
      {children}
    </section>
  )
}

/** "Wednesday, 19 November" */
function today() {
  return new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })
}

export function Dashboard() {
  const { state: loaded, job } = useStudio()
  const state = loaded!
  const { storage, releases, projects } = state
  const languages = state.options.languages
  // Worth a warning: under 10 GB, or under a twentieth of the drive, left for new videos.
  const lowSpace = storage.free < 10 * 1073741824 || storage.free < storage.total / 20
  const inProgress = projects.filter((project) => project.status !== "Released")
  const published = projects.filter((project) => project.status === "Released")
  const jobProject = job.project ? (job.project === STUDIO ? "The whole studio" : (projects.find((project) => project.name === job.project)?.title ?? job.project)) : null

  return (
    <>
      <div className="mb-9 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div>
          <p className="label-mono mb-3">{today()}</p>
          <h1 className={pageTitle + " text-[clamp(2.2rem,4.2vw,3.6rem)]"}>
            {greeting()}. What shall we <span className="grad">make today?</span>
          </h1>
          <p className="mt-2 text-muted-foreground">
            {projects.length
              ? `${projects.length} ${projects.length === 1 ? "video" : "videos"} · ${inProgress.length} in progress · ${releases.length} published ${releases.length === 1 ? "version" : "versions"}`
              : "Start with your first video."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MiniGuide id="home" />
          <Button size="lg" onClick={() => go("new")}>
            <Plus /> New video
          </Button>
        </div>
      </div>

      {job.running && job.action && (
        <a
          href={job.project === STUDIO ? "#backups" : "#make/" + job.project}
          className="mb-5 flex max-w-4xl items-center gap-3 rounded-2xl bg-card px-5 py-4 shadow-card outline-none hover:shadow-deep focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <LoaderCircle className="size-5 shrink-0 animate-spin text-primary-soft" />
          <span className="min-w-0 flex-1 truncate">
            <span className="font-medium">{JOB_WORDS[job.action]}</span> <span className="text-muted-foreground">· {jobProject}</span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
        </a>
      )}
      {state.role !== "tester" && (lowSpace || !state.backup.length) && (
        <a
          href="#backups"
          className="mb-5 flex max-w-4xl items-center gap-2.5 rounded-2xl border border-warning/30 bg-warning/8 px-5 py-3.5 text-sm outline-none hover:border-warning/60 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <HardDrive className="size-4 shrink-0 text-warning" />
          <span className="min-w-0 flex-1">
            {lowSpace
              ? `Only ${fileSize(storage.free)} free: the drive is nearly full.`
              : "Your videos are not backed up yet. Choose a backup folder so a broken disk does not lose them."}
          </span>
          <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
        </a>
      )}

      <ul className="mb-8 grid max-w-4xl gap-3 sm:grid-cols-3" aria-label="Quick actions">
        {ACTIONS.map((action) => (
          <li key={action.title}>
            <button
              type="button"
              onClick={() => go(action.hash)}
              className="flex h-full w-full items-start gap-3 rounded-2xl bg-card p-4 text-left shadow-card transition duration-300 outline-none hover:-translate-y-0.5 hover:shadow-deep focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="text-brand grid size-9 shrink-0 place-items-center rounded-xl bg-muted">
                <action.icon className="size-[18px]" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{action.title}</span>
                <span className="block text-sm text-muted-foreground">{action.about}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="max-w-4xl space-y-6">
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
              title="Carry on with"
              count={inProgress.length}
              action={
                <Button variant="link" className="h-auto p-0" onClick={() => go("projects")}>
                  All videos <ArrowRight />
                </Button>
              }
            >
              <ul>
                {inProgress.slice(0, 6).map((project) => (
                  <ProjectRow key={project.name} project={project} languages={languages} hash={`make/${project.name}/${project.next.step}`} note={"Next: " + project.next.text} />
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
                <Button variant="link" className="h-auto p-0" onClick={() => go("exports")}>
                  Export Studio <ArrowRight />
                </Button>
              }
            >
              <ul className="divide-y">
                {releases.slice(0, 5).map((release) => (
                  <li key={release.tag || release.url} className="flex items-center gap-3 px-2.5 py-3">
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
    </>
  )
}
