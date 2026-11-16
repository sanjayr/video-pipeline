import { useCallback, useEffect, useState } from "react"
import { CircleCheck, Download, FolderOpen, LoaderCircle, RefreshCw, Scissors, Trash2, TriangleAlert, Upload } from "lucide-react"
import { toast } from "sonner"

import { Panel, tone } from "@/components/shared"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { api, type EditedFile, type ResolveState } from "@/lib/api"
import { day, duration, fileSize, shape } from "@/lib/format"

/**
 * DaVinci Resolve as a place to finish a video: the studio writes a timeline Resolve opens (every scene and
 * voice line as its own clip), and takes the edited video back to sit with the other finished files.
 * `built` changes whenever the video is built again, so the "out of date" marks stay true.
 */
export function Resolve({ name, built, busy, published }: { name: string; built: string; busy: boolean; published: boolean }) {
  const [state, setState] = useState<ResolveState | null>(null)
  const [making, setMaking] = useState(false)
  const [percent, setPercent] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<EditedFile | null>(null)

  const refresh = useCallback(() => {
    api
      .resolve(name)
      .then(setState)
      .catch(() => setState({ installed: false, packages: [], edited: [] }))
  }, [name])
  useEffect(refresh, [refresh, built])

  if (!state) return null
  const made = state.packages.filter((item) => item.made)
  const stale = made.some((item) => !item.current) || made.length < state.packages.length

  async function make() {
    setMaking(true)
    const result = await api.makeResolve(name)
    setMaking(false)
    if (!result.ok) toast.error(result.problems.join(" "))
    else toast.success("The Resolve timeline is ready.")
    refresh()
  }

  async function open(format: string) {
    const result = await api.openResolve(name, format)
    if (!result.ok) toast.error(result.problems.join(" "))
    else toast.success(result.name === "resolve" ? "Folder opened and DaVinci Resolve is starting." : "Folder opened on this computer.")
  }

  async function add(file: File) {
    setPercent(0)
    const result = await api.addEdited(name, file, setPercent)
    setPercent(null)
    if (!result.ok) toast.error(result.problems.join(" "))
    else if (result.notes.length) toast.warning("Added. " + result.notes.join(" "))
    else toast.success("The edited video has been added.")
    refresh()
  }

  async function remove(file: EditedFile) {
    setDeleting(null)
    const result = await api.removeEdited(name, file.name)
    if (!result.ok) toast.error(result.problems.join(" "))
    refresh()
  }

  return (
    <Panel
      id="resolve"
      icon={Scissors}
      title="Edit in DaVinci Resolve"
      hint="Optional. Finish the video by hand in Resolve, then bring the result back."
      action={
        state.packages.length > 0 && (
          <Button variant={made.length && !stale ? "outline" : "default"} disabled={busy || making} onClick={() => void make()}>
            {making ? <LoaderCircle className="animate-spin" /> : made.length ? <RefreshCw /> : <Scissors />}
            {made.length ? "Make the timeline again" : "Make the Resolve timeline"}
          </Button>
        )
      }
    >
      {state.packages.length === 0 ? (
        <p className="text-sm text-muted-foreground">Build the video first. The Resolve timeline is made from the finished build.</p>
      ) : (
        <div className="space-y-5">
          {made.length > 0 && (
            <ul className="divide-y rounded-xl border">
              {made.map((item) => (
                <li key={item.format} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3.5 py-3">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {shape(item.format)} timeline
                      {item.current ? (
                        <Badge className={tone.success}>
                          <CircleCheck /> Matches the last build
                        </Badge>
                      ) : (
                        <Badge className={tone.warning}>
                          <TriangleAlert /> Older than the last build
                        </Badge>
                      )}
                    </p>
                    <p className="font-mono text-xs break-all text-muted-foreground">{item.folder}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => void open(item.format)}>
                      <FolderOpen /> {state.installed ? "Open in Resolve" : "Open folder"}
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <a href={`/download/${name}/resolve-${item.format}.zip`} download>
                        <Download /> Zip
                      </a>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <p className="text-sm text-muted-foreground">
            {made.length > 0 ? (
              <>
                In Resolve choose <b className="font-medium text-foreground">File › Import › Timeline</b> and pick the <span className="font-mono text-xs">.fcpxml</span> file.
                The folder's <span className="font-mono text-xs">READ ME FIRST.txt</span> has the steps.{" "}
              </>
            ) : (
              "The timeline is a folder Resolve opens: every scene and voice line as its own clip, in order, with the captions and logo beside them. "
            )}
            {!state.installed &&
              "Use Zip to take it to the computer that has Resolve."}
          </p>

          <div className="border-t pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium">Edited video</p>
                <p className="text-sm text-muted-foreground">
                  Export from Resolve as MP4 or MOV and add it here.
                </p>
              </div>
              <Button variant="outline" disabled={busy || percent !== null || published} asChild={percent === null && !busy && !published}>
                {percent !== null ? (
                  <span>
                    <LoaderCircle className="animate-spin" /> Adding… {percent}%
                  </span>
                ) : (
                  <label className="cursor-pointer">
                    <Upload /> Add the edited video
                    <input
                      type="file"
                      accept=".mp4,.mov,video/mp4,video/quicktime"
                      className="sr-only"
                      disabled={busy || published}
                      onChange={(event) => {
                        const chosen = event.target.files?.[0]
                        event.target.value = ""
                        if (chosen) void add(chosen)
                      }}
                    />
                  </label>
                )}
              </Button>
            </div>
            {published && state.edited.length === 0 && (
              <p className="mt-2 text-sm text-muted-foreground">This version is published. Raise the version number to add an edited video.</p>
            )}
            {state.edited.length > 0 && (
              <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4">
                {state.edited.map((file) => {
                  const url = `/edited/${name}/${encodeURIComponent(file.name)}`
                  const tall = (file.width ?? 16) < (file.height ?? 9)
                  return (
                    <div key={file.name} className="overflow-hidden rounded-xl border bg-panel">
                      <div className="grid h-64 place-items-center bg-media">
                        <video key={file.bytes} controls preload="metadata" playsInline src={`${url}?b=${file.bytes}#t=0.5`} className={tall ? "h-64" : "max-h-64 w-full"} />
                      </div>
                      <div className="space-y-2 p-3.5">
                        <div>
                          <p className="font-medium">{file.format ? shape(file.format) : "Video"} · edited</p>
                          <p className="text-sm text-muted-foreground">
                            {fileSize(file.bytes)}
                            {file.seconds ? " · " + duration(file.seconds) : ""} · added {day(file.added)}
                          </p>
                          {file.notes?.map((note) => (
                            <p key={note} className="mt-1 text-sm text-warning">
                              {note}
                            </p>
                          ))}
                        </div>
                        <div className="flex items-center gap-1">
                          <Button asChild variant="outline" size="sm">
                            <a href={url} download>
                              <Download /> Download
                            </a>
                          </Button>
                          <Button variant="ghost" size="sm" disabled={busy || published} onClick={() => setDeleting(file)}>
                            <Trash2 /> Delete
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this edited video?</AlertDialogTitle>
            <AlertDialogDescription>
              It is moved to the studio's trash folder, not destroyed. The video's own finished files and the Resolve timeline are not touched.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleting && void remove(deleting)}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  )
}
