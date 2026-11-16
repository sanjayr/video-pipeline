import type { ReactNode } from "react"
import { Check, CloudUpload, Download, ExternalLink, FileText, History, ListChecks } from "lucide-react"

import { EmptyState, Panel } from "@/components/shared"
import { Button } from "@/components/ui/button"
import type { AppState, Project, ProjectDetails, Release } from "@/lib/api"
import { day, duration, fileSize, shape } from "@/lib/format"
import { cn } from "@/lib/utils"

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 truncate font-medium">{children}</dd>
    </div>
  )
}

/** The first tab of a project: what it is, how far it has got, and what to do next. */
export function ProjectOverview({
  draft,
  details,
  options,
  unsaved,
  onOpen,
}: {
  draft: Project
  details: ProjectDetails
  options: AppState["options"]
  unsaved: boolean
  onOpen: (tab: "scenes" | "voice" | "deliverables") => void
}) {
  const status = details.summary?.status ?? "Draft"
  const written = draft.scenes.filter((scene) => scene.narration.trim()).length
  const pictured = draft.scenes.filter((scene) => scene.visual.prompt?.trim() || scene.visual.file || scene.visual.design).length
  const built = details.files.filter((file) => file.exists)
  const failed = details.files.filter((file) => !file.exists || file.passed === false).length
  const testVoice = draft.voice.provider === "dryrun"
  const steps = [
    { title: "Script", done: written === draft.scenes.length && written > 0, note: `${written} of ${draft.scenes.length} scenes have narration`, tab: "scenes" as const },
    { title: "Pictures", done: pictured === draft.scenes.length && pictured > 0, note: `${pictured} of ${draft.scenes.length} scenes have a picture`, tab: "scenes" as const },
    {
      title: "Voiceover",
      done: !testVoice,
      note: testVoice ? "Free test tone, not a real voice yet" : `${options.voice[draft.voice.provider]?.label ?? draft.voice.provider} · ${draft.voice.model}`,
      tab: "voice" as const,
    },
    {
      title: "Build",
      done: status !== "Draft",
      note: built.length ? `${built.length} ${built.length === 1 ? "file" : "files"} built${failed ? `, ${failed} with problems` : ""}` : "Not built yet",
      tab: "deliverables" as const,
    },
    { title: "Publish", done: status === "Released", note: details.release ? `Published ${day(details.release.released)}` : "Not published", tab: "deliverables" as const },
  ]
  const next = steps.find((step) => !step.done)

  return (
    <div className="grid gap-5 wide:grid-cols-[minmax(0,1fr)_340px]">
      <Panel icon={ListChecks} title="Production progress" hint={details.summary?.next?.text && status !== "Released" ? `Next: ${details.summary.next.text}.` : next ? `Next: ${next.title.toLowerCase()}.` : "Everything is done for this version."}>
        <ol className="space-y-1">
          {steps.map((step, index) => (
            <li key={step.title}>
              <button
                type="button"
                onClick={() => onOpen(step.tab)}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full border font-mono text-xs",
                    step.done ? "border-success/40 bg-success/10 text-success" : step === next ? "border-primary text-primary-soft" : "text-muted-foreground",
                  )}
                >
                  {step.done ? <Check className="size-3.5" /> : index + 1}
                </span>
                <span className="w-24 shrink-0 font-medium">{step.title}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{step.note}</span>
              </button>
            </li>
          ))}
        </ol>
        {unsaved && <p className="mt-4 border-t pt-4 text-sm text-warning">This shows what is typed in now. Some of it is not saved yet.</p>}
      </Panel>

      <Panel icon={FileText} title="Summary">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
          <Fact label="Language">{options.languages[draft.language] || draft.language}</Fact>
          <Fact label="Version">v{draft.version}</Fact>
          <Fact label="Length">{details.summary?.duration != null ? duration(details.summary.duration) : "Not built"}</Fact>
          <Fact label="Scenes">{draft.scenes.length}</Fact>
          <Fact label="Formats">{draft.formats.map(shape).join(", ") || "None"}</Fact>
          <Fact label="Estimated cost">
            {[details.estimate?.total?.usd ? `$${details.estimate.total.usd}` : "", details.estimate?.total?.inr ? `₹${details.estimate.total.inr}` : ""]
              .filter(Boolean)
              .join(" + ") || "Free"}
          </Fact>
        </dl>
        <p className="mt-4 truncate border-t pt-4 font-mono text-xs text-muted-foreground" title={details.name}>
          {details.name}
        </p>
      </Panel>
    </div>
  )
}

/** Every published version of this video, newest first. */
export function ProjectHistory({ draft, releases, languages }: { draft: Project; releases: Release[]; languages: Record<string, string> }) {
  const prefix = `${draft.product}-${draft.cut}-v`
  const mine = releases.filter((release) => release.tag?.startsWith(prefix) && release.language === draft.language)
  return (
    <Panel icon={History} title="Published versions" hint="A published version is final. To change the video, raise the version on the Brief tab and publish again.">
      {mine.length ? (
        <ul className="divide-y">
          {mine.map((release) => (
            <li key={release.tag} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
              <CloudUpload className="size-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1 basis-48">
                <p className="font-medium">
                  Version {release.version} <span className="font-normal text-muted-foreground">· {languages[release.language] || release.language}</span>
                </p>
                <p className="truncate font-mono text-xs text-muted-foreground">
                  {release.tag} · {release.assets.length} files · {fileSize(release.assets.reduce((sum, asset) => sum + asset.bytes, 0))}
                </p>
              </div>
              <span className="text-sm text-muted-foreground">{day(release.released)}</span>
              <Button asChild variant="outline" size="sm">
                <a href={release.url} target="_blank" rel="noopener">
                  <Download /> Files <ExternalLink />
                </a>
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={CloudUpload} title="Nothing published yet">
          Build the video, then press Publish to GitHub on the Finished files tab.
        </EmptyState>
      )}
    </Panel>
  )
}
