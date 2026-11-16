import { useCallback, useEffect, useState } from "react"
import { CircleAlert, CircleCheck, CloudUpload, DatabaseBackup, Download, ExternalLink, FolderGit2, Hammer, HardDrive, LoaderCircle, Plus, Save, ShieldCheck, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { JobPanel } from "@/components/JobPanel"
import { EmptyState, PageHeader, Panel, tone } from "@/components/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { api, STUDIO, type Backups as BackupState } from "@/lib/api"
import { day, fileSize } from "@/lib/format"
import { useStudio } from "@/lib/studio"
import { cn } from "@/lib/utils"

export function Backups() {
  const { state, job, finished, watch, refresh } = useStudio()
  const [backups, setBackups] = useState<BackupState | null>(null)
  const [folders, setFolders] = useState<string[] | null>(null)
  const [auto, setAuto] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => {
    api
      .backups()
      .then((answer) => {
        setBackups(answer)
        setFolders(null)
        setAuto(null)
      })
      .catch(() => setBackups(null))
  }, [])
  useEffect(load, [load, finished])

  if (!backups)
    return (
      <>
        <PageHeader title="Backups & GitHub" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </>
    )

  const repo = backups.repository
  const own = backups.destinations.map((item) => item.path).filter((path) => !backups.from_settings.includes(path))
  const typed = folders ?? own
  const autoNow = auto ?? backups.auto
  const changed = JSON.stringify(typed.map((path) => path.trim()).filter(Boolean)) !== JSON.stringify(own) || autoNow !== backups.auto
  const busy = saving || job.running
  const mine = job.project === STUDIO && job.status !== "idle"
  const ready = backups.destinations.length > 0
  const { storage } = state!
  const driveFull = Math.round(((storage.total - storage.free) / storage.total) * 100)
  const studioShare = (storage.cache / storage.total) * 100
  // The same warning as the line on Home: under 10 GB, or under a twentieth of the drive, left.
  const lowSpace = storage.free < 10 * 1073741824 || storage.free < storage.total / 20

  async function save() {
    setSaving(true)
    const result = await api.saveBackups(typed, autoNow)
    setSaving(false)
    if (!result.ok) {
      toast.error(result.problems.join(" "))
      return
    }
    toast.success("Backup settings saved")
    load()
  }

  async function start(action: "backup" | "verify" | "sync") {
    const result = await api.studioJob(action)
    if (!result.ok) toast.error(result.problems.join(" "))
    else watch(STUDIO, action === "verify" ? "backup-check" : action)
  }

  return (
    <>
      <PageHeader title="Backups & GitHub" hint="Where your work is kept besides this computer, and how to get it back." />
      <div className="space-y-5">
        <Panel icon={ShieldCheck} title="What is kept where">
          <ul className="grid gap-x-8 gap-y-3 md:grid-cols-2">
            {[
              ["Each video's script, settings and records", "On GitHub, when you press Save video projects to GitHub, and whenever you publish."],
              ["Finished videos, captions and the chosen thumbnail", "On GitHub for good, as a version, when you publish a video."],
              ["Everything generated: voice lines, images, clips, every build", "In the backup folder. This is the part that costs time or money to make again."],
              ["Your own images, video and music added to a video", "With the video's files on GitHub (small files), and inside its download below."],
            ].map(([what, where]) => (
              <li key={what}>
                <p className="font-medium">{what}</p>
                <p className="text-sm text-muted-foreground">{where}</p>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          icon={FolderGit2}
          title="GitHub"
          action={
            repo.url ? (
              <Button asChild variant="outline" size="sm">
                <a href={repo.url} target="_blank" rel="noopener">
                  Open on GitHub <ExternalLink />
                </a>
              </Button>
            ) : undefined
          }
        >
          {repo.url ? (
            <>
              <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ["Repository", repo.url.replace("https://github.com/", "")],
                  ["Branch", repo.branch],
                  ["Last saved", `${repo.last_commit}${repo.last_commit_at ? " · " + day(repo.last_commit_at) : ""}`],
                  ["Published versions", String(state!.releases.length)],
                ].map(([name, value]) => (
                  <div key={name} className="min-w-0">
                    <dt className="text-sm text-muted-foreground">{name}</dt>
                    <dd className="mt-0.5 truncate font-medium" title={value}>
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t pt-5">
                <Button disabled={busy || (repo.changed_videos === 0 && !repo.unpushed)} onClick={() => void start("sync")}>
                  {job.running && mine && job.action === "sync" ? <LoaderCircle className="animate-spin" /> : <CloudUpload />} Save video projects to GitHub
                </Button>
                <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">
                  {repo.changed_videos
                    ? `${repo.changed_videos} video ${repo.changed_videos === 1 ? "file has" : "files have"} changes that are not on GitHub yet.`
                    : "Every video's script, settings and records are saved."}
                  {repo.changed - repo.changed_videos > 0 ? ` ${repo.changed - repo.changed_videos} other files of the studio itself have changed too; this button leaves those alone.` : ""}
                </p>
              </div>
            </>
          ) : (
            <p className="text-muted-foreground">No repository is connected, so nothing can be saved to GitHub or published.</p>
          )}
        </Panel>

        <Panel icon={HardDrive} title="Space on this computer" hint="The studio keeps everything it makes, so that nothing has to be made, or paid for, twice.">
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
            <div>
              <dt className="text-sm text-muted-foreground">Made by the studio</dt>
              <dd className="mt-0.5 font-medium">{fileSize(state!.storage.cache)}</dd>
              <dd className="text-sm text-muted-foreground">Voice lines, images, clips and every build</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Free on the studio's drive</dt>
              <dd className={cn("mt-0.5 font-medium", lowSpace && "text-warning")}>{fileSize(state!.storage.free)}</dd>
              <dd className="text-sm text-muted-foreground">{lowSpace ? "Nearly full: free some space before the next build" : "Plenty of room for new videos"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Size of the drive</dt>
              <dd className="mt-0.5 font-medium">{fileSize(state!.storage.total)}</dd>
              <dd className="text-sm text-muted-foreground">Shared with everything else on it</dd>
            </div>
          </dl>
          <div className="mt-4">
            <Progress value={driveFull} className="h-1.5" aria-label={`The drive is ${driveFull}% full`} />
            <p className="mt-1.5 text-sm text-muted-foreground">
              The whole drive is {driveFull}% full. The studio's own files are {studioShare < 0.1 ? "less than 0.1" : studioShare.toFixed(1)}% of it.
            </p>
          </div>
        </Panel>

        <Panel icon={HardDrive} title="Backup folders" hint="A folder on another drive, ideally an external disk you unplug afterwards. A backup only ever adds files; nothing is deleted there.">
          <ul className="space-y-2">
            {backups.destinations
              .filter((item) => backups.from_settings.includes(item.path))
              .map((item) => (
                <li key={item.path} className="flex items-center gap-3 rounded-lg border bg-panel/60 px-3 py-2">
                  <span className="min-w-0 flex-1 truncate font-mono text-sm">{item.path}</span>
                  <span className="text-xs text-muted-foreground">set in settings.yaml</span>
                </li>
              ))}
            {typed.map((path, index) => (
              <li key={index} className="flex items-center gap-2">
                <Input
                  aria-label={`Backup folder ${index + 1}`}
                  className="font-mono"
                  placeholder="E:\KnoblyStudioBackup"
                  value={path}
                  onChange={(event) => setFolders(typed.map((item, at) => (at === index ? event.target.value : item)))}
                />
                <Button variant="ghost" size="icon" aria-label="Remove this folder" className="shrink-0 text-muted-foreground hover:text-destructive" onClick={() => setFolders(typed.filter((_, at) => at !== index))}>
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => setFolders([...typed, ""])}>
            <Plus /> Add a folder
          </Button>

          <label htmlFor="auto-backup" className="mt-4 flex items-start gap-3 rounded-xl border bg-panel/60 p-3.5 select-none">
            <Checkbox id="auto-backup" className="mt-0.5" checked={autoNow} onCheckedChange={(value) => setAuto(value === true)} />
            <span>
              <span className="block font-medium">Back up after every successful build</span>
              <span className="block text-sm text-muted-foreground">Adds a little time to each build. If the drive is not connected the build still finishes and says the backup was skipped.</span>
            </span>
          </label>

          <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t pt-4">
            <Button variant="outline" disabled={busy || !changed} onClick={() => void save()}>
              {saving ? <LoaderCircle className="animate-spin" /> : <Save />} Save these settings
            </Button>
            <Button disabled={busy || !ready || changed} onClick={() => void start("backup")}>
              {job.running && mine && job.action === "backup" ? <LoaderCircle className="animate-spin" /> : <DatabaseBackup />} Back up now
            </Button>
            <Button variant="outline" disabled={busy || !ready || changed} onClick={() => void start("verify")}>
              <ShieldCheck /> Check every backed-up file
            </Button>
            <p className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground">
              {changed ? "Save the settings first." : ready ? `Generated media to back up: ${fileSize(state!.storage.cache)}.` : "Add a folder and save to switch backups on."}
            </p>
          </div>

          {backups.destinations.length > 0 && (
            <div className="mt-5 space-y-4 border-t pt-5">
              {backups.destinations.map((item) => (
                <div key={item.path}>
                  <p className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-sm">{item.path}</span>
                    {item.connected ? (
                      <Badge className={tone.success}>
                        <CircleCheck /> Drive connected
                      </Badge>
                    ) : (
                      <Badge className={tone.warning}>
                        <CircleAlert /> Drive not connected
                      </Badge>
                    )}
                  </p>
                  {item.history.length ? (
                    <ul className="mt-2 space-y-0.5 font-mono text-xs text-muted-foreground">
                      {item.history.map((line, index) => (
                        <li key={index} className="break-words">
                          {line}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">{item.connected ? "No backup has been made here yet." : "Its history shows when the drive is connected."}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>

        {mine && (
          <Panel icon={Hammer} title="Progress">
            <JobPanel job={job} name={STUDIO} estimate={undefined} busy={busy} onApprove={() => void refresh()} />
          </Panel>
        )}

        <Panel icon={Download} title="Take a whole video with you" hint="One file with the video's script, settings, records, your own images and music, and its finished files. Unzip it into the studio's projects folder on another computer to carry on there.">
          {state!.projects.length ? (
            <ul className="divide-y">
              {state!.projects.map((project) => (
                <li key={project.name} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="truncate font-medium">{project.title}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      v{project.version} · {project.status === "Released" ? "published" : project.status.toLowerCase()}
                    </p>
                  </div>
                  {project.status === "Released" && (
                    <Button asChild variant="outline" size="sm">
                      <a href={`#exports/${project.name}`}>Check the published copy</a>
                    </Button>
                  )}
                  <Button asChild variant="outline" size="sm">
                    <a href={`/download/${project.name}/project.zip`} download>
                      <Download /> Download .zip
                    </a>
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Download} title="No videos yet" />
          )}
          <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">
            To get a published version back, open it under Export Studio: every file can be downloaded from GitHub, and Check published copy confirms the published
            files still match the originals.
          </p>
        </Panel>
      </div>
    </>
  )
}
