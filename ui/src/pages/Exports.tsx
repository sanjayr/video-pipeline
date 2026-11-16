import type { ReactNode } from "react"
import { CircleAlert, CircleCheck, CloudUpload, Download, FileText, Film, Hammer, Image as ImageIcon, Layers, LoaderCircle, Music, Package, Send } from "lucide-react"
import { toast } from "sonner"

import { Field, FormatChecks } from "@/components/fields"
import { PublishBar } from "@/components/FinishedFiles"
import { JobPanel } from "@/components/JobPanel"
import { ProjectHistory } from "@/components/ProjectOverview"
import { Resolve } from "@/components/Resolve"
import { EmptyState, PageHeader, Panel, ProjectRow, tone } from "@/components/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { WorkspaceHeader, WorkspaceLoading, WorkspaceMissing } from "@/components/workspace"
import { api, type BuiltFile, type JobAction } from "@/lib/api"
import { useProjectDraft } from "@/lib/draft"
import { day, duration, fileSize, shape } from "@/lib/format"
import { useStudio } from "@/lib/studio"

/** What each format is called where it is used. */
const PRESET: Record<string, string> = { "16x9": "YouTube", "9x16": "Reels and Shorts", "4x5": "Instagram feed", "1x1": "Square post" }

export function Exports({ name }: { name: string | null }) {
  return name ? <VideoExports key={name} name={name} /> : <AllExports />
}

/** Export Studio without a video chosen: pick one, or look through everything published so far. */
function AllExports() {
  const { releases, options, projects } = useStudio().state!
  return (
    <>
      <PageHeader title="Export Studio" hint="Choose a video to export its files, or download any version you have published." />
      <div className="space-y-5">
        <Panel icon={Send} title="Export a video" hint="Formats, downloads, captions, thumbnails and publishing for one video.">
          {projects.length ? (
            <ul>
              {projects.map((project) => (
                <ProjectRow key={project.name} project={project} languages={options.languages} hash={`exports/${project.name}`} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={Film} title="No videos yet">
              Create a video first; its files appear here once it is built.
            </EmptyState>
          )}
        </Panel>

        <Panel icon={CloudUpload} title="Published versions" hint="Each one is stored on GitHub and cannot be changed afterwards.">
          {releases.length ? (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-muted-foreground">Video</TableHead>
                  <TableHead className="text-muted-foreground">Version</TableHead>
                  <TableHead className="text-muted-foreground">Language</TableHead>
                  <TableHead className="text-muted-foreground">Published</TableHead>
                  <TableHead className="text-muted-foreground">Formats</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {releases.map((release) => (
                  <TableRow key={release.tag || release.url}>
                    <TableCell className="py-3 font-medium whitespace-normal">{release.title}</TableCell>
                    <TableCell className="font-mono text-xs">v{release.version}</TableCell>
                    <TableCell>{options.languages[release.language] || release.language}</TableCell>
                    <TableCell>{day(release.released)}</TableCell>
                    <TableCell className="whitespace-normal">
                      <span className="flex max-w-md flex-wrap gap-1.5">
                        {release.assets
                          .filter((asset) => asset.format)
                          .map((asset) => (
                            <Badge key={asset.name} className={tone.muted}>
                              {shape(asset.format!)}
                              {asset.variant ? " " + (asset.variant === "whatsapp" ? "WhatsApp" : asset.variant) : ""}
                            </Badge>
                          ))}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="outline" size="sm">
                        <a href={release.url} target="_blank" rel="noopener">
                          <Download /> Download
                        </a>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState icon={CloudUpload} title="Nothing published yet">
              Choose a video above, build it, then press Publish to GitHub.
            </EmptyState>
          )}
        </Panel>
      </div>
    </>
  )
}

function fileLabel(file: BuiltFile) {
  return file.variant === "whatsapp" ? `WhatsApp (${shape(file.format)})` : `${PRESET[file.format] ?? "Video"} (${shape(file.format)})`
}

/** A row of the "also included" list: what it is, and its download buttons. */
function Extra({ icon: Icon, title, about, children }: { icon: typeof FileText; title: string; about: string; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{about}</p>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </li>
  )
}

function Get({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={href} download>
        <Download /> {children}
      </a>
    </Button>
  )
}

/** Export Studio for one video. */
function VideoExports({ name }: { name: string }) {
  const { state, job, watch } = useStudio()
  const { details, draft, built, unsaved, saving, problem, missing, setProject, save } = useProjectDraft(name)

  if (missing) return <WorkspaceMissing message={missing} />
  if (!draft || !details) return <WorkspaceLoading />

  const options = state!.options
  const busy = saving || job.running
  const mine = job.project === name && job.status !== "idle"
  const files = details.files
  const length = details.summary?.duration
  const madeFormats = new Set(files.filter((file) => file.exists && !file.variant).map((file) => file.format))
  const waiting = draft.formats.filter((format) => !madeFormats.has(format))
  const chosen = draft.thumbnail?.choice
  const thumbnails = details.thumbnails.filter((item) => item.exists && (!chosen || item.number === chosen))
  const media = (file: string) => `/media/${name}/${encodeURIComponent(file)}`
  const project = draft

  function toggle(list: "formats" | "whatsapp_formats", format: string, on: boolean) {
    if (list === "formats") {
      const next = options.formats.filter((item) => (item === format ? on : project.formats.includes(item)))
      setProject({
        formats: next,
        whatsapp_formats: project.whatsapp_formats.filter((item) => next.includes(item)),
        burned_captions: project.burned_captions.filter((item) => next.includes(item)),
      })
    } else setProject({ whatsapp_formats: project.formats.filter((item) => (item === format ? on : project.whatsapp_formats.includes(item))) })
  }

  async function run(action: JobAction, approve = false) {
    if (action === "build" && unsaved && !(await save())) return
    const result = await api.act(name, action, approve)
    if (!result.ok) toast.error(result.problems.join(" "))
    else watch(name, action)
  }

  return (
    <>
      <WorkspaceHeader page="exports" title="Export Studio" name={name} projectTitle={draft.title} unsaved={unsaved} saving={saving} problem={problem} busy={busy} onSave={() => void save()}>
        <Button variant="outline" asChild>
          <a href={`#video-editor/${name}`}>
            <Film /> Video Editor
          </a>
        </Button>
      </WorkspaceHeader>

      <div className="space-y-5">
        <Panel
          icon={Layers}
          title="Formats"
          action={
            <Button disabled={busy || !draft.formats.length} onClick={() => void run("build")}>
              {job.running && mine ? <LoaderCircle className="animate-spin" /> : <Hammer />} {unsaved ? "Save and build" : "Build"}
            </Button>
          }
        >
          <div className="space-y-5">
            <p className="flex flex-wrap items-center gap-2">
              {draft.formats.map((format) => (
                <Badge key={format} className={tone.muted}>
                  {PRESET[format] ?? "Video"} ({shape(format)})
                </Badge>
              ))}
              <a href={`#make/${name}/build`} className="text-sm text-primary-soft underline underline-offset-2">
                Change on the Build step
              </a>
            </p>
            <Field label="Also make a WhatsApp version (under 16 MB) of">
              <FormatChecks formats={draft.formats} chosen={draft.whatsapp_formats} onToggle={(format, on) => toggle("whatsapp_formats", format, on)} empty="Choose at least one format above first." />
            </Field>
            {waiting.length > 0 && files.length > 0 && (
              <p className="text-sm text-warning">
                Not built yet: {waiting.map(shape).join(", ")}. Press {unsaved ? "Save and build" : "Build"}.
              </p>
            )}
          </div>
        </Panel>

        {mine && (
          <Panel icon={Hammer} title="Progress">
            <JobPanel job={job} name={name} estimate={details.estimate?.total} busy={busy} onApprove={() => void run("build", true)} />
          </Panel>
        )}

        <Panel
          icon={Film}
          title={`Videos · version ${draft.version}`}
          hint="MP4. Every file is checked before it is offered here."
        >
          {files.length ? (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-muted-foreground">For</TableHead>
                  <TableHead className="text-muted-foreground">Resolution</TableHead>
                  <TableHead className="text-muted-foreground">Length</TableHead>
                  <TableHead className="text-muted-foreground">Size</TableHead>
                  <TableHead className="text-muted-foreground">Checks</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {files.map((file) => (
                  <TableRow key={file.name}>
                    <TableCell className="py-3 whitespace-normal">
                      <span className="font-medium">{fileLabel(file)}</span>
                      <span className="block font-mono text-xs break-all text-muted-foreground">{file.name}</span>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {file.width} × {file.height}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{length != null ? duration(length) : "–"}</TableCell>
                    <TableCell className="font-mono text-xs">{fileSize(file.bytes)}</TableCell>
                    <TableCell>
                      {file.exists && file.passed !== false ? (
                        <Badge className={tone.success}>
                          <CircleCheck /> Passed
                        </Badge>
                      ) : (
                        <Badge className={tone.danger}>
                          <CircleAlert /> {Object.keys(file.problems).join(", ") || "Not built"}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">{file.exists && <Get href={media(file.name)}>Download</Get>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState icon={Film} title="Nothing built yet">
              Tick the formats above and press Build. The files appear here when the build finishes.
            </EmptyState>
          )}
          {files.length > 0 && (
            <p className="mt-4 text-sm text-muted-foreground">
              Building again replaces these files. A published version is never replaced.
            </p>
          )}
        </Panel>

        {files.length > 0 && (
          <Panel icon={Package} title="Also included">
            <ul className="divide-y">
              {details.captions.length > 0 && (
                <Extra icon={FileText} title="Caption files" about="SRT and WebVTT, for uploading with the video to YouTube or LinkedIn.">
                  {details.captions.map((caption) => (
                    <Get key={caption} href={media(caption)}>
                      {caption.split(".").pop()!.toUpperCase()}
                    </Get>
                  ))}
                </Extra>
              )}
              {thumbnails.length > 0 && (
                <Extra
                  icon={ImageIcon}
                  title={chosen ? `Thumbnail ${chosen}` : "Sample thumbnails"}
                  about={chosen ? "The thumbnail chosen for this video." : "None is chosen yet; choose one on the video's Thumbnails tab."}
                >
                  {thumbnails.map((item) => (
                    <Get key={item.number} href={media(item.name)}>
                      {chosen ? "JPG" : item.number}
                    </Get>
                  ))}
                </Extra>
              )}
              {built?.mix && (
                <Extra icon={Music} title="Soundtrack" about="The narration (and music, if any) exactly as mixed for the video, as a WAV file.">
                  <Get href={`/download/${name}/soundtrack.wav`}>WAV</Get>
                </Extra>
              )}
              <Extra icon={FileText} title="Project record" about="The video's settings and script, and the record of what the last build made, with checksums.">
                <Get href={`/download/${name}/project.yaml`}>Settings</Get>
                <Get href={`/download/${name}/manifest.json`}>Build record</Get>
              </Extra>
            </ul>
            <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">
              Each line's voice recording can be downloaded on its own in{" "}
              <a href={`#voice-studio/${name}`} className="text-primary-soft underline underline-offset-2">
                Voice Studio
              </a>
              .
            </p>
          </Panel>
        )}

        {files.length > 0 && (
          <Resolve name={name} built={files.map((file) => `${file.name}:${file.bytes}`).join()} busy={busy} published={Boolean(details.release)} />
        )}

        {files.length > 0 && (
          <Panel icon={CloudUpload} title="Publish" hint="Uploads this version's videos, captions and thumbnail to GitHub, where they are kept for good.">
            <PublishBar details={details} busy={busy} unsaved={unsaved} onPublish={() => void run("publish")} onVerify={() => void run("verify")} />
          </Panel>
        )}

        <ProjectHistory draft={draft} releases={state!.releases} languages={options.languages} />
      </div>
    </>
  )
}
