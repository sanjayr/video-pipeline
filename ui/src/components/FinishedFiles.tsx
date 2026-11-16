import { useState } from "react"
import { CircleAlert, CircleCheck, CloudUpload, Download, Ellipsis, ExternalLink, FileText, Film, Pencil, Scissors, ShieldCheck, Trash2 } from "lucide-react"
import { DropdownMenu } from "radix-ui"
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { api, type BuiltFile, type ProjectDetails } from "@/lib/api"
import { fileSize, FORMAT_INFO, shape } from "@/lib/format"
import { go, useStudio } from "@/lib/studio"

const item =
  "flex cursor-default items-center gap-2.5 rounded-md px-2.5 py-2 text-sm outline-none select-none data-[disabled]:opacity-50 data-[highlighted]:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground"

function label(file: BuiltFile) {
  return shape(file.format) + (file.variant ? " · " + (file.variant === "whatsapp" ? "WhatsApp" : file.variant) : "")
}

function Failure({ file }: { file: BuiltFile }) {
  const problems = Object.entries(file.problems)
  return (
    <div role="alert" className="flex gap-3 rounded-xl border border-destructive/50 bg-destructive/10 p-4">
      <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
      <div className="min-w-0">
        <p className="font-medium">{label(file)} failed its checks</p>
        {problems.length ? (
          <ul className="mt-1 space-y-0.5 text-sm break-words">
            {problems.map(([check, result]) => (
              <li key={check}>
                {check}: {typeof result === "string" ? result : JSON.stringify(result)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm">Not built</p>
        )}
      </div>
    </div>
  )
}

export function FinishedFiles({
  details,
  busy,
  unsaved,
  onPublish,
  onVerify,
}: {
  details: ProjectDetails
  busy: boolean
  unsaved: boolean
  onPublish: () => void
  onVerify: () => void
}) {
  const { name, files, captions } = details
  /** Publishing to GitHub is the owner's: a tester only watches and downloads. */
  const owner = useStudio().state?.role !== "tester"
  /** The finished file the owner has asked to delete, until they confirm or cancel. */
  const [deleting, setDeleting] = useState<BuiltFile | null>(null)
  if (!files.length) return null
  const published = Boolean(details.release)
  const onlyFormat = new Set(files.map((file) => file.format)).size === 1

  async function remove(file: BuiltFile) {
    setDeleting(null)
    const result = await api.removeFile(name, file.name)
    if (!result.ok) toast.error(result.problems.join(" "))
    else window.location.reload() // the video itself changed (one format fewer): show it afresh
  }

  return (
    <Panel id="files" icon={Film} title="Finished files" hint="Play a video here, or download it to share.">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-4">
        {files.map((file) => {
          if (!file.exists) return <Failure key={file.name} file={file} />
          const url = `/media/${name}/${encodeURIComponent(file.name)}`
          return (
            <div key={file.name} className="overflow-hidden rounded-xl border bg-panel">
              <div className="grid h-80 place-items-center bg-media">
                {/* #t=0.5 makes the browser show a frame from the video instead of a black box. */}
                <video
                  key={file.bytes}
                  controls
                  preload="metadata"
                  playsInline
                  src={`${url}?b=${file.bytes}#t=0.5`}
                  className={(FORMAT_INFO[file.format]?.ratio ?? 1) >= 1 ? "max-h-80 w-full" : "h-80"}
                  style={{ aspectRatio: FORMAT_INFO[file.format]?.ratio }}
                />
              </div>
              <div className="flex items-center justify-between gap-3 p-3.5">
                <div className="min-w-0">
                  <p className="font-medium">{label(file)}</p>
                  <p className="text-sm text-muted-foreground">
                    {fileSize(file.bytes)}
                  </p>
                  {file.passed === false && (
                    <p className="mt-1 text-sm text-destructive">
                      Failed its checks{Object.keys(file.problems).length ? ": " + Object.keys(file.problems).join(", ") : ""}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button asChild variant="outline" size="sm">
                    <a href={url} download>
                      <Download /> Download
                    </a>
                  </Button>
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`Options for the ${label(file)} file`} className="size-8 text-muted-foreground">
                        <Ellipsis />
                      </Button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content align="end" sideOffset={4} className="z-50 min-w-52 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md">
                        <DropdownMenu.Item className={item} onSelect={() => go(`make/${name}/script`)}>
                          <Pencil /> Edit the script
                        </DropdownMenu.Item>
                        <DropdownMenu.Item className={item} onSelect={() => go(`video-editor/${name}`)}>
                          <Scissors /> Edit order and timing
                        </DropdownMenu.Item>
                        <DropdownMenu.Separator className="my-1 h-px bg-border" />
                        <DropdownMenu.Item
                          className={item + " text-destructive [&_svg]:text-destructive"}
                          disabled={busy || published || (onlyFormat && file.variant !== "whatsapp")}
                          onSelect={() => setDeleting(file)}
                        >
                          <Trash2 /> Delete this file
                        </DropdownMenu.Item>
                        {(published || (onlyFormat && file.variant !== "whatsapp")) && (
                          <p className="max-w-52 px-2.5 pb-1.5 text-xs text-muted-foreground">
                            {published ? "A published version is kept exactly as it is." : "The only format. Delete the whole video from the Videos page."}
                          </p>
                        )}
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {captions.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Caption files:</span>
          {captions.map((caption) => (
            <Button key={caption} asChild variant="outline" size="sm" className="max-w-full">
              <a href={`/media/${name}/${encodeURIComponent(caption)}`} download title={caption}>
                <FileText /> {caption.split(".").pop()!.toUpperCase()}
              </a>
            </Button>
          ))}
        </div>
      )}

      {owner && (
        <div className="mt-6 border-t pt-5">
          <PublishBar details={details} busy={busy} unsaved={unsaved} onPublish={onPublish} onVerify={onVerify} />
        </div>
      )}

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete the {deleting ? label(deleting) : ""} file?</AlertDialogTitle>
            <AlertDialogDescription>
              The video will no longer be made in this {deleting?.variant === "whatsapp" ? "WhatsApp version" : "format"}, and the file leaves this page. It is
              moved to the studio's trash folder on this computer, not destroyed. You can switch the format on again under Build and rebuild.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => deleting && void remove(deleting)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  )
}

/** Publish this version to GitHub, or, once it is published, open it and check the published copy. */
export function PublishBar({
  details,
  busy,
  unsaved,
  onPublish,
  onVerify,
}: {
  details: ProjectDetails
  busy: boolean
  unsaved: boolean
  onPublish: () => void
  onVerify: () => void
}) {
  const { release, summary } = details
  const version = (details.project.version as number) ?? summary?.version
  const ready = summary?.status === "Built"
  return (
      <div className="flex flex-wrap items-center gap-3">
        {release ? (
          <>
            <Badge className={tone.success}>
              <CircleCheck /> Published
            </Badge>
            <Button asChild variant="outline">
              <a href={release.url} target="_blank" rel="noopener">
                Open on GitHub <ExternalLink />
              </a>
            </Button>
            <Button variant="outline" disabled={busy} onClick={onVerify}>
              <ShieldCheck /> Check published copy
            </Button>
            <p className="basis-full text-sm text-muted-foreground">
              The check downloads the published files and confirms they match the ones on this computer.
            </p>
          </>
        ) : (
          <>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="lg" disabled={busy || !ready || unsaved}>
                  <CloudUpload /> Publish to GitHub
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Publish version {version}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Every file is uploaded to GitHub as version {version}. A published version cannot be changed or removed. To change
                    the video later, you raise the version number and publish again.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Not yet</AlertDialogCancel>
                  <AlertDialogAction onClick={onPublish}>Publish</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">
              {unsaved
                ? "You have changes that are not saved. Press Save and build video first, then publish."
                : ready
                  ? `Uploads every file as version ${version}. A published version cannot be changed.`
                  : "Publishing is available once every file has been built and has passed its checks."}
            </p>
          </>
        )}
      </div>
  )
}
