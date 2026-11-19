import { useCallback, useEffect, useState } from "react"
import { CircleAlert, CircleCheck, Cloud, DatabaseBackup, Download, Hammer, HardDrive, LoaderCircle, Plus, Save, ShieldCheck, Trash2, Usb } from "lucide-react"
import { toast } from "sonner"

import { JobPanel } from "@/components/JobPanel"
import { EmptyState, PageHeader, Panel, tone } from "@/components/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { api, STUDIO, type BackupPlace, type Backups as BackupState } from "@/lib/api"
import { fileSize } from "@/lib/format"
import { useStudio } from "@/lib/studio"
import { cn } from "@/lib/utils"

/** Space a backup leaves free on the drive it writes to (the same rule as pipeline/backup.py). */
const KEEP_FREE = 5 * 1024 ** 3

/** What a saved backup place is, in words: "Google Drive", "OneDrive", or "Folder or drive". */
function kindOf(path: string, places: BackupPlace[]): BackupPlace | null {
  const folder = path.toLowerCase()
  return places.find((place) => place.folder && folder === place.folder.toLowerCase()) ?? null
}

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
        <PageHeader label="Manage" title="Backups" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </>
    )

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
  const chosen = (folder: string) => typed.some((path) => path.trim().toLowerCase() === folder.toLowerCase())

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

  async function start(action: "backup" | "verify") {
    const result = await api.studioJob(action)
    if (!result.ok) toast.error(result.problems.join(" "))
    else watch(STUDIO, action === "verify" ? "backup-check" : action)
  }

  return (
    <>
      <PageHeader label="Manage" title="Backups" hint="Keep a second copy of your work off this computer, and get it back when you need it." />
      <div className="space-y-5">
        <Panel icon={ShieldCheck} title="What a backup keeps">
          <ul className="grid gap-x-8 gap-y-3 md:grid-cols-2">
            {[
              ["Everything the studio has made", "Voice lines, images, clips and every build: the part that costs time or money to make again."],
              ["Each video's script, settings and records", "Included in every backup, along with your own images, video and music."],
              ["Nothing is ever deleted there", "A backup only adds what is new, and checks every copied file against the original."],
              ["One video to take elsewhere", "Download it as a single .zip at the foot of this page."],
            ].map(([what, where]) => (
              <li key={what}>
                <p className="font-medium">{what}</p>
                <p className="text-sm text-muted-foreground">{where}</p>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          icon={Cloud}
          title="Where to keep backups"
          hint="Choose one or more. Cloud services work through their own app on this computer: the studio copies into its folder and the app uploads it, so no password passes through the studio."
        >
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {backups.places.map((place) => {
              const tight = place.folder && place.free != null && place.free - storage.cache < KEEP_FREE
              const added = place.folder ? chosen(place.folder) : false
              return (
                <li key={place.id} className="flex flex-col gap-3 rounded-xl border bg-panel/50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium">{place.name}</p>
                    {place.folder ? (
                      <Badge className={tone.success}>
                        <CircleCheck /> Ready
                      </Badge>
                    ) : place.installed ? (
                      <Badge className={tone.warning}>
                        <CircleAlert /> Not signed in
                      </Badge>
                    ) : (
                      <Badge className={tone.muted}>Not installed</Badge>
                    )}
                  </div>
                  <p className="flex-1 text-sm break-words text-muted-foreground">{place.note}</p>
                  {tight && (
                    <p className="text-sm text-warning">
                      Only {fileSize(place.free!)} free on {place.local_drive}, which also holds the copy waiting to upload. The backup will skip it if it would leave less than {fileSize(KEEP_FREE)}.
                    </p>
                  )}
                  {place.folder && (
                    <Button variant={added ? "secondary" : "outline"} size="sm" className="self-start" disabled={added} onClick={() => setFolders([...typed, place.folder!])}>
                      {added ? <CircleCheck /> : <Plus />} {added ? "Added below" : `Use ${place.name}`}
                    </Button>
                  )}
                </li>
              )
            })}
            <li className="flex flex-col gap-3 rounded-xl border bg-panel/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">External drive or folder</p>
                <Usb className="text-brand size-4" />
              </div>
              <p className="flex-1 text-sm text-muted-foreground">A disk you plug in, or any folder on another drive. Best kept unplugged between backups.</p>
              <Button variant="outline" size="sm" className="self-start" onClick={() => setFolders([...typed, ""])}>
                <Plus /> Add a folder
              </Button>
            </li>
          </ul>

          <h3 className="label-mono mt-7 mb-3">Backing up to</h3>
          {backups.from_settings.length + typed.length === 0 && <p className="text-sm text-muted-foreground">Nothing chosen yet. Pick a place above, then save.</p>}
          <ul className="space-y-2">
            {backups.destinations
              .filter((item) => backups.from_settings.includes(item.path))
              .map((item) => (
                <li key={item.path} className="flex items-center gap-3 rounded-lg border bg-panel/60 px-3 py-2">
                  <span className="min-w-0 flex-1 truncate font-mono text-sm">{item.path}</span>
                  <span className="text-xs text-muted-foreground">set in settings.yaml</span>
                </li>
              ))}
            {typed.map((path, index) => {
              const place = kindOf(path.trim(), backups.places)
              return (
                <li key={index} className="flex items-center gap-2">
                  <span className="w-28 shrink-0 text-sm font-medium">{place ? place.name : "Folder"}</span>
                  <Input
                    aria-label={`Backup place ${index + 1}`}
                    className="font-mono"
                    placeholder="E:\KnoblyStudioBackup"
                    value={path}
                    readOnly={Boolean(place)}
                    onChange={(event) => setFolders(typed.map((item, at) => (at === index ? event.target.value : item)))}
                  />
                  <Button variant="ghost" size="icon" aria-label="Remove this place" className="shrink-0 text-muted-foreground hover:text-destructive" onClick={() => setFolders(typed.filter((_, at) => at !== index))}>
                    <Trash2 />
                  </Button>
                </li>
              )
            })}
          </ul>

          <label htmlFor="auto-backup" className="mt-4 flex items-start gap-3 rounded-xl border bg-panel/60 p-3.5 select-none">
            <Checkbox id="auto-backup" className="mt-0.5" checked={autoNow} onCheckedChange={(value) => setAuto(value === true)} />
            <span>
              <span className="block font-medium">Back up after every successful build</span>
              <span className="block text-sm text-muted-foreground">Adds a little time to each build. If a drive is not connected the build still finishes and says the backup was skipped.</span>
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
              {changed ? "Save the settings first." : ready ? `To back up: ${fileSize(storage.cache)} of generated media.` : "Choose a place and save to switch backups on."}
            </p>
          </div>

          {backups.destinations.length > 0 && (
            <div className="mt-5 space-y-4 border-t pt-5">
              {backups.destinations.map((item) => (
                <div key={item.path}>
                  <p className="flex flex-wrap items-center gap-2.5">
                    <span className="font-medium">{kindOf(item.path, backups.places)?.name ?? "Folder"}</span>
                    <span className="font-mono text-sm text-muted-foreground">{item.path}</span>
                    {item.connected ? (
                      <Badge className={tone.success}>
                        <CircleCheck /> Connected
                      </Badge>
                    ) : (
                      <Badge className={tone.warning}>
                        <CircleAlert /> Not connected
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

        <Panel icon={HardDrive} title="Space on this computer" hint="The studio keeps everything it makes, so that nothing has to be made, or paid for, twice.">
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
            <div>
              <dt className="text-sm text-muted-foreground">Made by the studio</dt>
              <dd className="mt-0.5 font-medium">{fileSize(storage.cache)}</dd>
              <dd className="text-sm text-muted-foreground">Voice lines, images, clips and every build</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Free on the studio's drive</dt>
              <dd className={cn("mt-0.5 font-medium", lowSpace && "text-warning")}>{fileSize(storage.free)}</dd>
              <dd className="text-sm text-muted-foreground">{lowSpace ? "Nearly full: free some space before the next build" : "Plenty of room for new videos"}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Size of the drive</dt>
              <dd className="mt-0.5 font-medium">{fileSize(storage.total)}</dd>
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
        </Panel>
      </div>
    </>
  )
}
