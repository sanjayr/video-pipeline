import { useCallback, useEffect, useState } from "react"
import { Check, Download, FileText, LoaderCircle, MessageSquareText, Palette, RefreshCw, Send, TriangleAlert, Wand2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { api, type Job, type MockupState } from "@/lib/api"
import { cn } from "@/lib/utils"

/** The video's place on the Style and Mockup steps, read again whenever a job ends (`stamp` changes). */
export function useMockup(name: string, stamp: unknown) {
  const [mockup, setMockup] = useState<MockupState | null>(null)
  const refresh = useCallback(async () => {
    try {
      setMockup(await api.mockup(name))
    } catch {
      setMockup(null)
    }
  }, [name])
  useEffect(() => {
    void refresh()
  }, [refresh, stamp])
  return { mockup, setMockup, refresh }
}

const pdf = (name: string, file: string, stamp: number | string) => `/download/${encodeURIComponent(name)}/${file}?v=${stamp}`

/** A PDF shown in the page, with links to open it on its own and to save it. */
function PdfView({ name, file, stamp, title }: { name: string; file: string; stamp: number | string; title: string }) {
  return (
    <div className="mt-3 overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-4 py-2 text-sm">
        <span className="min-w-0 flex-1 font-medium">{title}</span>
        <a href={pdf(name, file, stamp)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-primary-soft underline underline-offset-2">
          <FileText className="size-4 text-brand" /> Open the PDF
        </a>
        <a href={pdf(name, file, stamp) + "&save=1"} className="inline-flex items-center gap-1.5 text-primary-soft underline underline-offset-2">
          <Download className="size-4 text-brand" /> Download
        </a>
      </div>
      <iframe title={title} src={pdf(name, file, stamp)} className="h-[70vh] w-full bg-media" />
    </div>
  )
}

/** Which job on this video is running, if any. */
function running(job: Job, name: string, action: string) {
  return job.running && job.project === name && job.action === action
}

/**
 * The Style step: once the script is approved, the studio draws a catalogue of every style it can make, with the
 * video's own opening scenes in each, as a PDF. The owner picks one; it becomes the video's look.
 */
export function StylePanel({
  name,
  mockup,
  job,
  busy,
  scriptApproved,
  onCatalogue,
  onChoose,
  onScript,
  onNext,
}: {
  name: string
  mockup: MockupState
  job: Job
  busy: boolean
  scriptApproved: boolean
  onCatalogue: () => void
  onChoose: (look: string) => void
  onScript: () => void
  onNext: () => void
}) {
  if (!scriptApproved)
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3">
        <TriangleAlert className="size-5 text-warning" />
        <p className="min-w-0 flex-1 basis-64 text-sm">
          <b>Approve the script first.</b> The style catalogue shows your own scenes in every style, so the words need to be settled.
        </p>
        <Button variant="outline" onClick={onScript}>
          <FileText className="text-brand" /> Go to the script
        </Button>
      </div>
    )
  const drawing = running(job, name, "styles")
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3">
        <Palette className="size-5 text-brand" />
        <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">
          <b className="text-foreground">Choose how the video will look.</b> The style catalogue shows every style the studio can make, with pictures of your
          video's opening scenes drawn in each, in your colours. It takes about half a minute and costs nothing.
        </p>
        <Button variant={mockup.styles ? "outline" : "default"} disabled={busy} onClick={onCatalogue}>
          {drawing ? <LoaderCircle className="animate-spin" /> : mockup.styles ? <RefreshCw className="text-brand" /> : <Palette />}
          {mockup.styles ? "Draw the catalogue again" : "Make the style catalogue"}
        </Button>
      </div>
      {mockup.styles && <PdfView name={name} file="styles.pdf" stamp={job.began ?? 0} title="Style catalogue" />}
      <h2 className="mt-5 mb-2 text-sm font-semibold">Pick a style</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {mockup.looks.map((look) => {
          const chosen = mockup.look === look.id
          return (
            <li key={look.id} className={cn("flex flex-col gap-2 rounded-xl border bg-card p-4", chosen && "border-success/60 bg-success/10")}>
              {look.pictures.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {look.pictures.map((picture) => (
                    <img
                      key={picture}
                      src={pdf(name, picture, job.began ?? 0)}
                      alt={`${look.name}: a sample scene of your video`}
                      className="aspect-video w-full rounded-lg border bg-media object-cover"
                    />
                  ))}
                </div>
              )}
              <span className="font-medium">{look.name}</span>
              <p className="text-sm text-muted-foreground">{look.about}</p>
              <p className="text-sm">
                <span className="text-muted-foreground">Suits:</span> {look.suits}
              </p>
              <div className="mt-auto pt-1">
                {chosen ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
                    <Check className="size-4" /> Chosen
                  </span>
                ) : (
                  <Button variant="outline" size="sm" disabled={busy || !mockup.styles} onClick={() => onChoose(look.id)}>
                    <Check className="text-brand" /> Choose {look.name}
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {!mockup.styles && <p className="mt-2 text-sm text-muted-foreground">Make the catalogue first, so you can see each style before choosing.</p>}
      {mockup.look && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-success/40 bg-success/10 px-4 py-3">
          <Check className="size-5 text-success" />
          <p className="min-w-0 flex-1 basis-64 text-sm">
            <b>{mockup.looks.find((look) => look.id === mockup.look)?.name} chosen.</b> Next, the studio makes a mockup of the whole video in this style for you to approve.
          </p>
          <Button onClick={onNext}>
            <FileText /> Go to the mockup
          </Button>
        </div>
      )}
    </>
  )
}

/**
 * The Mockup step: the whole video in the chosen style, one storyboard frame per scene with its narration, words,
 * motion and sound, as a PDF. The owner approves it, or writes what to change and gets the next version. The video is
 * produced only from an approved mockup.
 */
export function MockupPanel({
  name,
  mockup,
  job,
  busy,
  onMake,
  onRevise,
  onApprove,
  onStyle,
  onMakeAll,
}: {
  name: string
  mockup: MockupState
  job: Job
  busy: boolean
  onMake: () => void
  onRevise: (notes: string) => Promise<boolean>
  onApprove: (version: number) => void
  onStyle: () => void
  onMakeAll: () => void
}) {
  const [notes, setNotes] = useState("")
  if (!mockup.look)
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3">
        <TriangleAlert className="size-5 text-warning" />
        <p className="min-w-0 flex-1 basis-64 text-sm">
          <b>Choose a style first.</b> The mockup shows the whole video in the style you pick.
        </p>
        <Button variant="outline" onClick={onStyle}>
          <Palette className="text-brand" /> Go to the styles
        </Button>
      </div>
    )
  const making = running(job, name, "mockup")
  const style = mockup.looks.find((look) => look.id === mockup.look)
  const waiting = Boolean(mockup.file) && !mockup.approved && !mockup.stale
  return (
    <>
      {(!mockup.file || mockup.stale) && (
        <div className={cn("flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3", mockup.stale ? "border-warning/50 bg-warning/10" : "bg-card")}>
          {mockup.stale ? <TriangleAlert className="size-5 text-warning" /> : <FileText className="size-5 text-brand" />}
          <p className="min-w-0 flex-1 basis-64 text-sm">
            {mockup.stale ? (
              <>
                <b>The script, style or colours changed after the mockup was approved.</b> Make it again so you approve what will really be made.
              </>
            ) : (
              <>
                <b>Make a mockup of the whole video in {style?.name}.</b> Every scene as it will look, with its narration, words, motion and sound. About half a
                minute; nothing is animated yet.
              </>
            )}
          </p>
          <Button disabled={busy} onClick={onMake}>
            {making ? <LoaderCircle className="animate-spin" /> : <FileText />} {mockup.version ? "Make the mockup again" : "Make the mockup"}
          </Button>
        </div>
      )}
      {mockup.file && <PdfView name={name} file={mockup.file} stamp={mockup.version} title={`Mockup, version ${mockup.version} · ${style?.name}`} />}
      {waiting && (
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
            <p className="text-sm">
              <b>Happy with it?</b> Approving lets the studio produce the video from this mockup: animation, voice and every format.
            </p>
            <div>
              <Button disabled={busy} onClick={() => onApprove(mockup.version)}>
                <Check /> Approve version {mockup.version}
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-2 rounded-xl border bg-card p-4">
            <label htmlFor="mockup-notes" className="text-sm">
              <b>Want changes?</b> Say what to change: words, scenes, order, emphasis, style or colours. The writer changes the script and a new version is made.
            </label>
            <Textarea
              id="mockup-notes"
              className="min-h-24"
              maxLength={2000}
              value={notes}
              placeholder="For example: make scene 2 about the price, shorten the opening, use a darker blue."
              onChange={(event) => setNotes(event.target.value)}
            />
            <div>
              <Button
                variant="outline"
                disabled={busy || !notes.trim()}
                onClick={async () => {
                  if (await onRevise(notes)) setNotes("")
                }}
              >
                {making ? <LoaderCircle className="animate-spin" /> : <Send className="text-brand" />} Send and make version {mockup.version + 1}
              </Button>
            </div>
          </div>
        </div>
      )}
      {mockup.approved && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-success/40 bg-success/10 px-4 py-3">
          <Check className="size-5 text-success" />
          <p className="min-w-0 flex-1 basis-64 text-sm">
            <b>Mockup version {mockup.version} approved.</b> The studio animates every scene in {style?.name}, records the voice and builds the video. About five
            minutes a scene; you can stop it at any time. To go scene by scene instead, open the Scenes step.
          </p>
          <Button disabled={busy} onClick={onMakeAll}>
            <Wand2 /> Make the whole video
          </Button>
        </div>
      )}
      {mockup.rounds.length > 0 && (
        <section className="mt-5">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <MessageSquareText className="size-4 text-brand" /> Changes you asked for
          </h2>
          <ol className="space-y-2">
            {mockup.rounds.map((round) => (
              <li key={round.version} className="rounded-lg border bg-panel p-3 text-sm">
                <span className="font-medium">On version {round.version}:</span> {round.notes}
                {round.summary && <p className="mt-1 text-muted-foreground">The writer: {round.summary}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  )
}
