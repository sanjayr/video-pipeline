import { useCallback, useEffect, useState, type ReactNode } from "react"
import { CircleAlert, CircleCheck, CircleDashed, History, Link2, LoaderCircle, RefreshCw, Workflow } from "lucide-react"

import { EmptyState, PageHeader, Panel, tone } from "@/components/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { api, STUDIO, type FlowStatus, type JobAction, type System } from "@/lib/api"
import { fileSize } from "@/lib/format"
import { useStudio } from "@/lib/studio"
import { cn } from "@/lib/utils"

const ACTION: Record<JobAction, string> = {
  social: "Post to social media",
  build: "Build",
  animate: "Animate a scene",
  footage: "Make footage",
  clips: "Make clips",
  images: "Make images",
  characters: "Make characters",
  voice: "Record voice",
  publish: "Publish",
  verify: "Check published copy",
  backup: "Back up",
  "backup-check": "Check backup",
  sync: "Save to GitHub",
}

function when(iso: string) {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
}

function State({ ok, yes, no }: { ok: boolean | null; yes: string; no: string }) {
  if (ok === null)
    return (
      <Badge className={tone.muted}>
        <CircleDashed /> Not checked
      </Badge>
    )
  return ok ? (
    <Badge className={tone.success}>
      <CircleCheck /> {yes}
    </Badge>
  ) : (
    <Badge className={tone.warning}>
      <CircleAlert /> {no}
    </Badge>
  )
}

function Row({ name, about, used, children }: { name: string; about: ReactNode; used?: string; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-64">
        <p className="font-medium">{name}</p>
        <p className="text-sm text-muted-foreground">{about}</p>
      </div>
      {used && <span className="font-mono text-xs text-muted-foreground">{used}</span>}
      {children}
    </li>
  )
}

export function Automations() {
  const { state, finished } = useStudio()
  const [system, setSystem] = useState<System | null>(null)
  const [flow, setFlow] = useState<FlowStatus | null>(null)
  const [checking, setChecking] = useState(false)

  const load = useCallback(() => {
    api
      .system()
      .then(setSystem)
      .catch(() => setSystem(null))
  }, [])
  useEffect(load, [load, finished])

  async function checkFlow() {
    setChecking(true)
    try {
      setFlow((await api.system(true)).flow)
    } finally {
      setChecking(false)
    }
  }

  if (!system)
    return (
      <>
        <PageHeader title="Automations" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </>
    )

  const { tools, keys, usage } = system
  const made = (kind: string, unit: string) => {
    const total = usage[kind]
    if (!total?.count) return "nothing made yet"
    const spent = [total.usd ? `$${total.usd}` : "", total.inr ? `₹${total.inr}` : ""].filter(Boolean).join(" + ")
    return `${total.count} ${unit}${total.count === 1 ? "" : "s"} · ${fileSize(total.bytes)}${spent ? " · " + spent + " spent" : ""}`
  }
  const titleOf = (name: string) => (name === STUDIO ? "The whole studio" : (state!.projects.find((project) => project.name === name)?.title ?? name))
  const lastGood = system.jobs.find((job) => job.status === "done")
  const failures = system.jobs.filter((job) => job.status !== "done")

  const STEPS: [string, string, boolean][] = [
    ["Script", "Written by Claude Code from your brief, or imported from NotebookLM. You start this yourself.", tools.claude],
    ["Voice", "Every narration line is recorded; lines already recorded are reused.", true],
    ["Pictures", "AI clips, your own files and designed scenes. Google Flow waits for you to approve each image.", true],
    ["Timing and captions", "Each scene is fitted to its voice; captions are written as SRT and WebVTT.", true],
    ["Sound mix", "Voice and music are mixed and brought to the same loudness for every format.", tools.ffmpeg],
    ["Every format", "Each ticked format, and the WhatsApp versions, are put together from the same parts.", tools.ffmpeg],
    ["Checks", "Size, length, loudness and picture of every file. A file that fails is not offered.", tools.ffmpeg],
    ["Thumbnails", "Five sample thumbnails are drawn.", true],
    ["Backup", system.auto_backup ? "Runs after every successful build." : system.backup_ready ? "Off. Switch it on under Backups & GitHub." : "No backup folder is chosen yet.", system.auto_backup && system.backup_ready],
  ]

  return (
    <>
      <PageHeader title="Automations" hint="What the studio does by itself, the services it uses, and what it has run lately." />
      <div className="space-y-5">
        <Panel icon={Workflow} title="What one press of Save and build video does" hint="The steps always run in this order. Anything that has not changed since the last build is reused, so only new work takes time or money.">
          <ol className="grid gap-x-8 gap-y-1 md:grid-cols-2">
            {STEPS.map(([name, about, ok], index) => (
              <li key={name} className="flex items-start gap-3 py-1.5">
                <span className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border font-mono text-xs", ok ? "border-success/40 bg-success/10 text-success" : "text-muted-foreground")}>{index + 1}</span>
                <span className="min-w-0">
                  <span className="block font-medium">{name}</span>
                  <span className="block text-sm text-muted-foreground">{about}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">
            Publishing is never automatic: a published version cannot be changed, so it always waits for you. Automatic backup is switched on or off under{" "}
            <a href="#backups" className="text-primary-soft underline underline-offset-2">
              Backups &amp; GitHub
            </a>
            .
          </p>
        </Panel>

        <Panel icon={Link2} title="Services and programs" hint="Keys are read only by the studio's own program and are never shown on this page.">
          <ul className="divide-y">
            <Row name="Sarvam AI" about="Indian voices. Needs its key in the keys file." used={usage.voice?.inr ? `₹${usage.voice.inr} spent on voice` : undefined}>
              <State ok={keys.sarvam} yes="Key found" no="Key needed" />
            </Row>
            <Row
              name="Google Flow"
              about={flow ? (flow.connected ? `Connected${flow.plan ? " · " + flow.plan : ""}${flow.visible ? "" : " · its browser tab is hidden: bring it to the front before generating"}` : "Not connected: open Chrome with the Flow Connector extension and flow.google.com, signed in.") : "Scene images, characters and clips, in your own Chrome window. Free, no key."}
              used={[made("image", "image"), usage.character?.count ? `${usage.character.count} characters` : ""].filter(Boolean).join(" · ")}
            >
              <State ok={flow ? flow.connected && flow.visible : tools.flow ? null : false} yes="Ready" no={flow ? (flow.connected ? "Tab hidden" : "Not connected") : "Not installed"} />
              <Button variant="outline" size="sm" disabled={checking || !tools.flow} onClick={() => void checkFlow()}>
                {checking ? <LoaderCircle className="animate-spin" /> : <RefreshCw />} Check now
              </Button>
            </Row>
            <Row name="fal.ai" about="Paid AI video clips, as an alternative to Google Flow. Needs its key." used={usage.clip?.usd ? `$${usage.clip.usd} spent on clips` : undefined}>
              <State ok={keys.fal} yes="Key found" no="Key needed" />
            </Row>
            <Row name="Claude Code" about="Writes scripts, thumbnail words and translations, and sorts out pasted scenes. Runs on this computer.">
              <State ok={tools.claude} yes="Installed" no="Not found" />
            </Row>
            <Row name="GitHub" about={state!.repo ? state!.repo.replace("https://", "") : "No repository connected."} used={`${state!.releases.length} published ${state!.releases.length === 1 ? "version" : "versions"}`}>
              <State ok={state!.integrations.github && tools.gh} yes="Connected" no="Not set up" />
            </Row>
            <Row name="FFmpeg" about="Puts the videos together and checks them." used={made("render", "finished video")}>
              <State ok={tools.ffmpeg} yes="Installed" no="Not found" />
            </Row>
          </ul>
          <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">
            Made so far, test voices and test cards included: voice, {made("voice", "line")}; clips, {made("clip", "clip")}. The lines to add for a missing key are
            in{" "}
            <a href="#settings" className="text-primary-soft underline underline-offset-2">
              Settings
            </a>
            .
          </p>
        </Panel>

        <Panel
          icon={History}
          title="Recent activity"
          hint={lastGood ? `Last job that finished well: ${ACTION[lastGood.action] ?? lastGood.action}, ${titleOf(lastGood.project)}, ${when(lastGood.ended)}.` : "Jobs started from the website are listed here from now on."}
          action={failures.length ? <Badge className={tone.warning}>{failures.length} stopped or failed</Badge> : undefined}
        >
          {system.jobs.length ? (
            <ul className="divide-y">
              {system.jobs.map((job, index) => (
                <li key={index} className="flex flex-wrap items-start gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0">
                  {job.status === "done" ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" />}
                  <div className="min-w-0 flex-1 basis-64">
                    <p>
                      <span className="font-medium">{ACTION[job.action] ?? job.action}</span> <span className="text-muted-foreground">· {titleOf(job.project)}</span>
                    </p>
                    {job.status !== "done" && <p className="text-sm break-words text-muted-foreground">{job.message || "Stopped."}</p>}
                  </div>
                  <span className="shrink-0 text-sm text-muted-foreground">{when(job.ended)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={History} title="Nothing has run yet">
              Build a video, record a voice line or make an image and it appears here, with the reason if it stopped.
            </EmptyState>
          )}
        </Panel>
      </div>
    </>
  )
}
