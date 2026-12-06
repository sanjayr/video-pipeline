import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowLeft,
  Captions,
  CircleAlert,
  Clapperboard,
  FileQuestion,
  Hammer,
  Info,
  ListVideo,
  LoaderCircle,
  Lock,
  Mic,
  Palette,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react"
import { toast } from "sonner"

import { Colour, DEFAULT_ACCENT, DEFAULT_BACKGROUND, EndCardPreview, kitLogo, LogoPicker } from "@/components/brand"
import { Field, FormatChecks, NumberInput, Pick } from "@/components/fields"
import { FinishedFiles } from "@/components/FinishedFiles"
import { shape } from "@/lib/format"
import { ImportScenes } from "@/components/ImportScenes"
import { JobPanel } from "@/components/JobPanel"
import { LanguageVersion } from "@/components/LanguageVersion"
import { MusicBlock } from "@/components/MusicBlock"
import { SceneVisual } from "@/components/SceneVisual"
import { ScriptWriter } from "@/components/ScriptWriter"
import { Thumbnails } from "@/components/Thumbnails"
import { noFullFor, versionsFor, versionWords } from "@/components/Versions"
import { ProjectOverview } from "@/components/ProjectOverview"
import { EmptyState, PageHeader, Panel, StatusBadge } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { api, type DraftScript, type JobAction, type Project, type ProjectDetails, type Scene } from "@/lib/api"
import { blankProject, blankScene, clean, fileWord, designProblems, endCardWith, fromRows, fromSaved, ownEndCard, renumber, toRows, type PronunciationRow } from "@/lib/project"
import { go, useStudio } from "@/lib/studio"

const NO_KIT = "none"
const BLANK_ROW: PronunciationRow = { written: "", spoken: "" }

function withBlank(rows: PronunciationRow[]) {
  return rows.length ? rows : [{ ...BLANK_ROW }]
}

/** The project's tabs. A video that has never been saved only has the four it can fill in. */
const TABS = [
  { id: "overview", label: "Overview", saved: true },
  { id: "brief", label: "Brief", saved: false },
  { id: "scenes", label: "Scenes", saved: false },
  { id: "voice", label: "Voiceover", saved: false },
  { id: "finish", label: "Captions & branding", saved: false },
  { id: "thumbnails", label: "Thumbnails", saved: false },
  { id: "deliverables", label: "Finished files", saved: true },
] as const
type Tab = (typeof TABS)[number]["id"]

export function Editor({ name, openTab }: { name: string | null; openTab?: string }) {
  const { state, job, finished, refresh, watch } = useStudio()
  const options = state!.options
  const isNew = !name

  const [details, setDetails] = useState<ProjectDetails | null>(null)
  const [draft, setDraft] = useState<Project>(blankProject)
  const [rows, setRows] = useState<PronunciationRow[]>(() => withBlank([]))
  const [baseline, setBaseline] = useState(() => JSON.stringify(clean(blankProject())))
  const [logoData, setLogoData] = useState<string | null>(null)
  const [stamp, setStamp] = useState(() => Date.now())
  const [problems, setProblems] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [missing, setMissing] = useState<string | null>(null)
  /** Goes up when a written script replaces the scenes, so each scene's picture box starts afresh. */
  const [scriptCount, setScriptCount] = useState(0)
  // A saved video keeps its open tab in the address (#p/<name>/<tab>), so Back and Reload return to it.
  const [newTab, setNewTab] = useState<Tab>("brief")
  const tab: Tab = name ? (TABS.find((item) => item.id === openTab)?.id ?? "overview") : newTab
  const setTab = useCallback(
    (next: Tab) => {
      if (name) window.location.hash = "p/" + name + (next === "overview" ? "" : "/" + next)
      else setNewTab(next)
    },
    [name],
  )

  const top = useRef<HTMLDivElement>(null)
  const jobBox = useRef<HTMLDivElement>(null)
  const brands = state!.brands
  const findKit = (id: string | undefined) => (id ? (brands.find((brand) => brand.id === id) ?? null) : null)

  const load = useCallback(
    async (resetForm: boolean) => {
      if (!name) return
      try {
        const loaded = await api.project(name)
        setDetails(loaded)
        if (resetForm) {
          const project = fromSaved(loaded.project)
          setDraft(project)
          setRows(withBlank(toRows(project.pronunciation)))
          setBaseline(JSON.stringify(clean(project, findKit(project.brand_kit))))
          setLogoData(null)
          setStamp(Date.now())
        }
      } catch (error) {
        if (resetForm) setMissing((error as Error).message || "This video could not be opened.")
      }
    },
    [name],
  )

  useEffect(() => {
    void load(true)
  }, [load])

  // A job ended: fetch the new files and status, but keep whatever is typed in the form.
  const seen = useRef(finished)
  useEffect(() => {
    if (finished !== seen.current) {
      seen.current = finished
      void load(false)
    }
  }, [finished, load])

  const current = useMemo(() => ({ ...draft, pronunciation: fromRows(rows) }), [draft, rows])
  const kit = findKit(draft.brand_kit)
  const unsaved = JSON.stringify(clean(current, kit)) !== baseline || logoData !== null
  const busy = job.running || saving
  const otherJob = job.running && job.project !== name
  const mine = !!name && job.project === name && job.status !== "idle"

  // A saved video saves itself a moment after the last change. A newly chosen logo waits for the Save button,
  // because it is sent as part of that save.
  const [autoProblem, setAutoProblem] = useState<string | null>(null)
  const loaded = details !== null
  useEffect(() => {
    if (!name || !loaded || !unsaved || saving || job.running || logoData !== null) return
    const timer = window.setTimeout(async () => {
      if (designProblems(current).length) return
      const body = clean(current, kit)
      const result = await api.save(name, body, null)
      if (!result.ok) {
        setAutoProblem(result.problems[0] ?? null)
        return
      }
      setBaseline(JSON.stringify(body))
      setAutoProblem(null)
      setProblems([])
      void load(false)
    }, 2000)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, unsaved, saving, job.running, logoData, name, loaded])

  const set = (patch: Partial<Project>) => setDraft((old) => ({ ...old, ...patch }))

  function toggle(list: "formats" | "whatsapp_formats" | "burned_captions", format: string, on: boolean) {
    setDraft((old) => {
      const next = { ...old, [list]: options.formats.filter((f) => (f === format ? on : old[list].includes(f))) }
      if (list === "formats") {
        next.whatsapp_formats = next.whatsapp_formats.filter((f) => next.formats.includes(f))
        next.versions = versionsFor(next.versions, next.formats)
        next.no_full = noFullFor(next)
        next.burned_captions = next.burned_captions.filter((f) => next.formats.includes(f))
      }
      return next
    })
  }

  /** Changes save themselves, so a removed scene gets a way back straight away. */
  function removeScene(index: number) {
    const before = draft.scenes
    set({ scenes: before.filter((_, i) => i !== index) })
    toast(`Scene ${index + 1} removed`, { duration: 12000, action: { label: "Put it back", onClick: () => set({ scenes: before }) } })
  }

  function provider(kind: "voice" | "picture", value: string) {
    set({ [kind]: { provider: value, model: options[kind][value]?.models[0] ?? "" } })
  }

  function setScene(index: number, patch: { narration?: string; visual?: Scene["visual"] }) {
    setDraft((old) => ({ ...old, scenes: old.scenes.map((scene, i) => (i !== index ? scene : { ...scene, ...patch })) }))
  }

  /** "Use this script": new scenes, the title only if there is none, and pronunciations the table does not have yet. */
  function applyScript(script: DraftScript) {
    setDraft((old) => ({
      ...old,
      title: old.title.trim() ? old.title : script.title,
      scenes: renumber(script.scenes.map((scene) => ({ id: "", narration: scene.narration, visual: { prompt: scene.visual.prompt } }))),
      // An import can bring the people it describes: new names are added, existing ones are left as they are.
      ...(script.characters?.length
        ? { characters: [...(old.characters ?? []), ...script.characters.filter((person) => !(old.characters ?? []).some((known) => known.name === person.name))] }
        : {}),
    }))
    setRows((old) => {
      const kept = old.filter((row) => row.written.trim() || row.spoken.trim())
      const known = new Set(kept.map((row) => row.written.trim()))
      const added = Object.entries(script.pronunciation ?? {})
        .filter(([written, spoken]) => written.trim() && spoken.trim() && !known.has(written.trim()))
        .map(([written, spoken]) => ({ written: written.trim(), spoken: spoken.trim() }))
      return withBlank([...kept, ...added])
    })
    setScriptCount((count) => count + 1)
    toast.success("Script added to your scenes", { description: "Read it through and edit any line, then press Save." })
  }

  function showProblems(list: string[]) {
    setProblems(list)
    toast.error(list.length === 1 ? list[0] : `${list.length} things need fixing`, {
      description: list.length === 1 ? undefined : "They are listed at the top of the page.",
    })
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  /** Returns the project's folder name once saved, or null when the back end refused it. */
  async function save(): Promise<string | null> {
    // A half-filled designed scene is caught here, in the owner's words, before anything is sent.
    const unfinished = designProblems(current)
    if (unfinished.length) {
      showProblems(unfinished)
      return null
    }
    setSaving(true)
    const result = await api.save(name, clean(current, kit), logoData)
    setSaving(false)
    if (!result.ok) {
      showProblems(result.problems)
      return null
    }
    setProblems([])
    return result.name ?? name
  }

  async function onSave() {
    const saved = await save()
    if (!saved) return
    toast.success("Saved")
    if (name) await load(true)
    else go("p/" + saved)
    void refresh()
  }

  async function run(action: JobAction, approve = false) {
    let target = name
    if (action === "build") {
      target = await save()
      if (!target) return
    }
    if (!target) return
    const result = await api.act(target, action, approve)
    if (!result.ok) {
      showProblems(result.problems)
      if (!name) go("p/" + target)
      return
    }
    watch(target, action)
    if (!name) {
      go("p/" + target)
      return
    }
    if (action === "build") await load(true)
    setTab("deliverables")
    window.setTimeout(() => jobBox.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 50)
  }

  if (missing)
    return (
      <EmptyState
        icon={FileQuestion}
        title="This video could not be opened"
        action={
          <Button onClick={() => go("projects")}>
            <ArrowLeft /> Back to projects
          </Button>
        }
      >
        {missing}
      </EmptyState>
    )

  if (name && !details)
    return (
      <div className="space-y-5" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    )

  const voiceModels = options.voice[draft.voice.provider]?.models ?? []
  const pictureModels = options.picture[draft.picture.provider]?.models ?? []
  const keyNote = (connected: boolean) => (connected ? "" : " (key needed)")
  const ownLogo = logoData || (name && draft.logo ? `/asset/${name}/${encodeURIComponent(draft.logo.split("/").pop()!)}?${stamp}` : null)
  const logoShown = ownLogo || kitLogo(kit, stamp)
  const speaker = typeof draft.voice.params?.speaker === "string" ? draft.voice.params.speaker : ""
  // The chosen brand kit fills whatever this video leaves empty.
  const colours = { ...kit?.colours, ...draft.brand }
  const background = colours.background || DEFAULT_BACKGROUND
  const accent = colours.accent || DEFAULT_ACCENT
  const kitCard = kit?.end_card ?? {}
  const card = endCardWith(draft.end_card, kit)
  const ownColours = Boolean(draft.brand.background || draft.brand.accent)
  // Only Sarvam (voice) and fal (clips) cost money; the test options, the built-in voice and Google Flow are free.
  const paid = draft.voice.provider === "sarvam" || (draft.picture.provider === "fal" && draft.scenes.some((scene) => !scene.visual.design && !scene.visual.file))
  const locked = (
    <span className="inline-flex items-center gap-1">
      <Lock className="size-3" /> Fixed after the first save
    </span>
  )

  return (
    <div ref={top} className="scroll-mt-28">
      <PageHeader
        title={
          <>
            <span className="min-w-0 break-words">{isNew ? "Create Video" : draft.title || "Untitled video"}</span>
            {details?.summary && <StatusBadge status={details.summary.status} className="h-6 px-2.5 text-sm" />}
          </>
        }
        hint={
          isNew
            ? "Fill in each tab, then press Save and build video."
            : `Version ${draft.version} · ${options.languages[draft.language] || draft.language} · ${draft.scenes.length} ${draft.scenes.length === 1 ? "scene" : "scenes"} · ${
                unsaved ? "changes not saved" : "saved"
              }`
        }
      >
        {name && (
          <Button variant="outline" asChild>
            <a href={`#make/${name}`}>
              <ListVideo /> Back to the simple steps
            </a>
          </Button>
        )}
        {details && details.files.length > 0 && (
          <Button variant="outline" onClick={() => setTab("deliverables")}>
            <Clapperboard /> Finished files
          </Button>
        )}
      </PageHeader>

      <div role="tablist" aria-label="Project sections" className="mb-5 flex gap-1 overflow-x-auto border-b">
        {TABS.filter((item) => !isNew || !item.saved).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={"tab-" + item.id}
            aria-selected={tab === item.id}
            aria-controls={"panel-" + item.id}
            onClick={() => setTab(item.id)}
            className={
              "-mb-px shrink-0 rounded-t-md border-b-2 px-3.5 py-2.5 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 " +
              (tab === item.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")
            }
          >
            {item.label}
            {item.id === "scenes" && <span className="ml-1.5 font-mono text-xs text-muted-foreground">{draft.scenes.length}</span>}
            {item.id === "deliverables" && mine && job.running && <LoaderCircle className="ml-1.5 inline size-3.5 animate-spin text-primary-soft" />}
          </button>
        ))}
      </div>

      {problems.length > 0 && (
        <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-destructive/50 bg-destructive/10 p-4">
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Please fix {problems.length === 1 ? "this" : "these"} before saving:</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              {problems.map((problem, index) => (
                <li key={index} className="break-words">
                  {problem}
                </li>
              ))}
            </ul>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setProblems([])}>
            <X /> Hide this message
          </Button>
        </div>
      )}

      {/* Every tab stays on the page (hidden) so nothing typed or half-uploaded is lost when switching. */}
      {details && (
        <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" hidden={tab !== "overview"}>
          <ProjectOverview draft={current} details={details} options={options} unsaved={unsaved} onOpen={setTab} />
        </div>
      )}

      <div role="tabpanel" id="panel-brief" aria-labelledby="tab-brief" hidden={tab !== "brief"}>
        <Panel icon={Info} title="About this video">
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-6">
            <Field label="Title" htmlFor="title" className="sm:col-span-2 lg:col-span-6">
              <Input id="title" value={draft.title} placeholder="FinShield launch promo" onChange={(e) => set({ title: e.target.value })} />
            </Field>
            <Field
              label="Product"
              htmlFor="product"
              className="lg:col-span-2"
              hint={
                isNew ? (
                  fileWord(draft.product || draft.title, 24) ? (
                    <>
                      File names will use <span className="font-mono text-foreground">{fileWord(draft.product || draft.title, 24)}</span>
                      {draft.product.trim() ? "" : " (from the title)"}.
                    </>
                  ) : (
                    "The product this video is for. Leave it empty to use the title."
                  )
                ) : (
                  locked
                )
              }
            >
              <Input id="product" value={draft.product} disabled={!isNew} placeholder="FinShield" onChange={(e) => set({ product: e.target.value })} />
            </Field>
            <Field
              label="Edit name"
              htmlFor="cut"
              className="lg:col-span-2"
              hint={
                isNew ? (
                  <>
                    A short name for this edit, such as Promo 60. File names will use{" "}
                    <span className="font-mono text-foreground">{fileWord(draft.cut, 16) || "main"}</span>.
                  </>
                ) : (
                  locked
                )
              }
            >
              <Input id="cut" value={draft.cut} disabled={!isNew} placeholder="Promo 60" onChange={(e) => set({ cut: e.target.value })} />
            </Field>
            <Field label="Language" htmlFor="language" hint={isNew ? undefined : locked}>
              {isNew ? (
                <Pick id="language" value={draft.language} onChange={(language) => set({ language })} options={Object.entries(options.languages)} />
              ) : (
                <Input id="language" disabled value={options.languages[draft.language] || draft.language} />
              )}
            </Field>
            <Field label="Version" htmlFor="version" hint="Raise it when you make a new version of this video.">
              <NumberInput id="version" whole min={1} value={draft.version} onChange={(version) => set({ version })} />
            </Field>
          </div>

          <div className="mt-6 space-y-5">
            {name ? (
              <Field label="Formats">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span>
                    {draft.formats.map(shape).join(", ") || "None chosen"}
                    {versionWords(draft, options.versions ?? {}) && ` · ${versionWords(draft, options.versions ?? {})}`}
                  </span>
                  <a href={`#make/${name}/build`} className="text-primary-soft underline underline-offset-2">
                    Change formats and sizes on the Build step
                  </a>
                </p>
              </Field>
            ) : (
              <Field label="Formats to make">
                <FormatChecks rich formats={options.formats} chosen={draft.formats} onToggle={(f, on) => toggle("formats", f, on)} />
              </Field>
            )}
          </div>

          <LanguageVersion
            name={name}
            language={draft.language}
            languages={options.languages}
            blocked={
              isNew
                ? "Save the video once first."
                : unsaved
                  ? "Save your changes first: the copy is made from the saved video."
                  : saving
                    ? "Saving…"
                    : null
            }
            onCreated={() => void refresh()}
          />
        </Panel>
      </div>

      <div role="tabpanel" id="panel-voice" aria-labelledby="tab-voice" hidden={tab !== "voice"}>
        <Panel icon={Mic} title="Voiceover" hint="Who speaks the narration. The free test option makes a tone instead of a voice and costs nothing.">
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
            <Field label="Voice" htmlFor="voice">
              <Pick
                id="voice"
                value={draft.voice.provider}
                onChange={(value) => provider("voice", value)}
                options={Object.entries(options.voice).map(([key, option]) => [
                  key,
                  option.label + (key === "sarvam" ? keyNote(state!.integrations.sarvam) : ""),
                ])}
              />
            </Field>
            <details className="sm:col-span-2">
              <summary className="cursor-pointer text-sm text-primary-soft underline underline-offset-2">Advanced: voice model</summary>
              <div className="mt-3 max-w-sm">
                <Field label="Voice model" htmlFor="voice-model">
                  <Pick
                    id="voice-model"
                    value={draft.voice.model}
                    onChange={(model) => set({ voice: { ...draft.voice, model } })}
                    options={voiceModels.map((model) => [model, model])}
                  />
                </Field>
              </div>
            </details>
            {draft.voice.provider === "sarvam" && (
              <Field
                label="Speaker"
                htmlFor="speaker"
                className="sm:col-span-2"
                hint={
                  name ? (
                    <>
                      The name of the Sarvam voice.{" "}
                      <a href={`#voice-studio/${name}`} className="text-primary-soft underline underline-offset-2">
                        Voice Studio
                      </a>{" "}
                      lists the voices for this language, with speed and expressiveness, and lets you listen to and re-record each line.
                    </>
                  ) : (
                    "The name of the Sarvam voice, for example shubh_en_narration. After the first save, Voice Studio lists the voices to choose from."
                  )
                }
              >
                <Input
                  id="speaker"
                  value={speaker}
                  placeholder="shubh_en_narration"
                  onChange={(e) => set({ voice: { ...draft.voice, params: { ...draft.voice.params, speaker: e.target.value } } })}
                />
              </Field>
            )}
            <Field
              label="Spending limit for one build: rupees (voice)"
              htmlFor="inr"
              className="sm:col-span-2 sm:max-w-sm"
              hint="A build stops rather than spend more than this. Leave it at 0 for the free test voice."
            >
              <NumberInput id="inr" min={0} step={1} value={draft.budget.inr} onChange={(inr) => set({ budget: { ...draft.budget, inr } })} />
            </Field>
          </div>

          <div className="mt-6">
            <Field
              label="Pronunciation"
              hint="For words the voice gets wrong. Captions keep the written form; the voice says the spoken form."
            >
              <div className="rounded-xl border bg-panel/60">
                <div className="hidden grid-cols-[1fr_1fr_2.5rem] gap-3 border-b px-3.5 py-2 text-sm text-muted-foreground sm:grid">
                  <span>Written</span>
                  <span>Spoken as</span>
                </div>
                <ul className="divide-y">
                  {rows.map((row, index) => (
                    <li key={index} className="grid grid-cols-[1fr_2.5rem] items-center gap-x-3 gap-y-2 p-2.5 sm:grid-cols-[1fr_1fr_2.5rem]">
                      <Input
                        aria-label="Written"
                        placeholder="GST"
                        value={row.written}
                        onChange={(e) => setRows(rows.map((r, i) => (i === index ? { ...r, written: e.target.value } : r)))}
                      />
                      <Input
                        aria-label="Spoken as"
                        placeholder="gee ess tee"
                        className="max-sm:row-start-2"
                        value={row.spoken}
                        onChange={(e) => setRows(rows.map((r, i) => (i === index ? { ...r, spoken: e.target.value } : r)))}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => setRows(withBlank(rows.filter((_, i) => i !== index)))}
                      >
                        <Trash2 /> Remove
                      </Button>
                    </li>
                  ))}
                </ul>
                <div className="border-t p-2.5">
                  <Button variant="ghost" size="sm" onClick={() => setRows([...rows, { ...BLANK_ROW }])}>
                    <Plus /> Add a word
                  </Button>
                </div>
              </div>
            </Field>
          </div>
        </Panel>
      </div>

      <div role="tabpanel" id="panel-scenes" aria-labelledby="tab-scenes" hidden={tab !== "scenes"} className="space-y-5">
        <Panel
          icon={Clapperboard}
          title="AI video"
          hint={
            options.needs_still.includes(draft.picture.provider) ? (
              <>
                Google Flow makes an image for each scene first; you approve it and it is then turned into the clip. That is done in{" "}
                {name ? (
                  <a href={`#scene-studio/${name}`} className="text-primary-soft underline underline-offset-2">
                    Scene Studio
                  </a>
                ) : (
                  "Scene Studio"
                )}
                {name ? "" : " (save the video once first)"}. It is free and runs in your own Chrome window, which must stay visible.
              </>
            ) : (
              "What makes the picture for scenes that do not use your own file or a designed scene. The free test option draws colour cards."
            )
          }
        >
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-3">
            <Field label="Pictures from" htmlFor="picture">
              <Pick
                id="picture"
                value={draft.picture.provider}
                onChange={(value) => provider("picture", value)}
                options={Object.entries(options.picture).map(([key, option]) => [
                  key,
                  option.label + (key === "fal" ? keyNote(state!.integrations.fal) : ""),
                ])}
              />
            </Field>
            <details className="sm:col-span-1">
              <summary className="cursor-pointer text-sm text-primary-soft underline underline-offset-2">Advanced: picture model</summary>
              <div className="mt-3">
                <Field label="Picture model" htmlFor="picture-model">
                  <Pick
                    id="picture-model"
                    value={draft.picture.model}
                    onChange={(model) => set({ picture: { ...draft.picture, model } })}
                    options={pictureModels.map((model) => [model, model])}
                  />
                </Field>
              </div>
            </details>
            <Field label="Spending limit for one build (US dollars)" htmlFor="usd" hint="A build stops rather than spend more than this.">
              <NumberInput id="usd" min={0} step={0.5} value={draft.budget.usd} onChange={(usd) => set({ budget: { ...draft.budget, usd } })} />
            </Field>
          </div>
        </Panel>

        <Panel
          icon={ListVideo}
          title="Scenes"
          hint="Each scene is one spoken line with one picture. They play in this order."
          action={<span className="text-sm text-muted-foreground">{draft.scenes.length} {draft.scenes.length === 1 ? "scene" : "scenes"}</span>}
        >
          <ScriptWriter
            language={draft.language}
            languageName={options.languages[draft.language] || draft.language}
            filled={draft.scenes.filter((scene) => scene.narration.trim() || scene.visual.prompt?.trim() || scene.visual.file || scene.visual.design).length}
            ownFiles={draft.scenes.filter((scene) => scene.visual.file).length}
            onUse={applyScript}
          />
          <ImportScenes
            languageName={options.languages[draft.language] || draft.language}
            filled={draft.scenes.filter((scene) => scene.narration.trim() || scene.visual.prompt?.trim() || scene.visual.file || scene.visual.design).length}
            onUse={applyScript}
          />
          <ol className="space-y-4">
            {draft.scenes.map((scene, index) => (
              <li key={scene.id} className="rounded-xl border bg-panel/60 p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2.5 font-semibold">
                    <span className="grid size-7 place-items-center rounded-full bg-primary/20 text-sm text-primary-soft">{index + 1}</span>
                    Scene {index + 1}
                    {scene.approved && (
                      <span className="inline-flex items-center gap-1 text-sm font-normal text-success">
                        <Lock className="size-3.5" /> Approved in the Storyboard
                      </span>
                    )}
                  </p>
                  {draft.scenes.length > 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => removeScene(index)}
                    >
                      <Trash2 /> Remove
                    </Button>
                  )}
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="What is said" htmlFor={`narration-${index}`}>
                    <Textarea
                      id={`narration-${index}`}
                      className="min-h-24"
                      value={scene.narration}
                      onChange={(e) => setScene(index, { narration: e.target.value })}
                    />
                  </Field>
                  <SceneVisual
                    key={`${scene.id}-${scriptCount}`}
                    index={index}
                    visual={scene.visual}
                    narration={scene.narration}
                    language={draft.language}
                    project={name}
                    onChange={(visual) => setScene(index, { visual })}
                  />
                </div>
              </li>
            ))}
          </ol>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => set({ scenes: [...draft.scenes, blankScene(draft.scenes)] })}
          >
            <Plus /> Add scene
          </Button>
          {name && (
            <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">
              To reorder, direct and approve scenes use the{" "}
              <a href={`#storyboard/${name}`} className="text-primary-soft underline underline-offset-2">
                Storyboard
              </a>
              ; to make and compare attempts at an AI clip use{" "}
              <a href={`#scene-studio/${name}`} className="text-primary-soft underline underline-offset-2">
                Scene Studio
              </a>
              . Save your changes here first.
            </p>
          )}
        </Panel>
      </div>

      <div role="tabpanel" id="panel-finish" aria-labelledby="tab-finish" hidden={tab !== "finish"}>
        <Panel icon={Captions} title="Captions, logo, music and end card" hint="All optional. Leave them empty for a plain video.">
          <div className="space-y-5">
            <Field label="Draw captions on the video for" hint="Subtitle files are always made as well.">
              <FormatChecks
                formats={draft.formats}
                chosen={draft.burned_captions}
                onToggle={(f, on) => toggle("burned_captions", f, on)}
                empty="Choose at least one format on the Brief tab first."
              />
            </Field>
            <Field label="Caption style" htmlFor="caption-style" className="max-w-md">
              <Pick
                id="caption-style"
                value={draft.caption_style || "plain"}
                onChange={(value) => set({ caption_style: value as Project["caption_style"] })}
                options={[
                  ["plain", "Whole caption at once"],
                  ["highlight", "Highlight each word as it is spoken"],
                ]}
              />
            </Field>

            <Field
              label="Brand kit"
              htmlFor="brand-kit"
              className="max-w-md"
              hint={
                brands.length ? (
                  "A saved logo, colours and end card for one product."
                ) : (
                  <>
                    None saved yet. Make one on the{" "}
                    <a href="#brands" className="text-primary-soft underline underline-offset-2">
                      Brand kits
                    </a>{" "}
                    page.
                  </>
                )
              }
            >
              <Pick
                id="brand-kit"
                value={draft.brand_kit || NO_KIT}
                onChange={(value) => set({ brand_kit: value === NO_KIT ? undefined : value })}
                options={[[NO_KIT, "None"], ...brands.map((brand) => [brand.id, brand.name] as [string, string])]}
              />
            </Field>
            {kit && (
              <p className="flex items-start gap-2.5 rounded-xl border border-primary/40 bg-primary/10 px-3.5 py-3 text-sm">
                <Palette className="mt-0.5 size-4 shrink-0 text-primary-soft" />
                <span>Using the {kit.name} brand kit. Fill a field here only to override it for this video.</span>
              </p>
            )}
            {draft.brand_kit && !kit && (
              <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-3 text-sm text-warning">
                <CircleAlert className="mt-0.5 size-4 shrink-0" />
                <span>The brand kit "{draft.brand_kit}" no longer exists. Choose another one or None before building.</span>
              </p>
            )}

            <Field label="Logo" hint="Shown top-right on the video and on the end card.">
              {name ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-panel/60 p-3">
                  {logoShown ? (
                    <img src={logoShown} alt="" className="h-12 max-w-40 rounded bg-media object-contain" />
                  ) : (
                    <span className="text-sm text-muted-foreground">No logo</span>
                  )}
                  {!ownLogo && kit?.logo && <span className="text-sm text-muted-foreground">From the {kit.name} brand kit</span>}
                  <a href={`#make/${name}/build`} className="text-sm text-primary-soft underline underline-offset-2">
                    {logoShown ? "Change on the Build step" : "Add one on the Build step"}
                  </a>
                  {draft.logo && kit?.logo && (
                    <Button variant="ghost" onClick={() => set({ logo: undefined })}>
                      <Palette /> Use the brand kit's logo
                    </Button>
                  )}
                </div>
              ) : (
                <LogoPicker shown={logoShown} pending={logoData !== null} onPick={setLogoData} onUndo={() => setLogoData(null)}>
                  {!ownLogo && kit?.logo && <span className="text-sm text-muted-foreground">From the {kit.name} brand kit</span>}
                </LogoPicker>
              )}
            </Field>

            <Field
              label="Background music"
              hint="The music repeats to fit the video's length, lowers itself while someone is speaking and fades out at the end. Only use music you have the right to use."
            >
              <MusicBlock music={draft.music} project={name} onChange={(music) => set({ music })} />
            </Field>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="grid content-start gap-x-4 gap-y-5 sm:grid-cols-2">
                <Field
                  label="End card headline"
                  htmlFor="headline"
                  className="sm:col-span-2"
                  hint={kitCard.headline ? "Leave empty to use the brand kit's end card." : "Leave empty for no end card."}
                >
                  <Input
                    id="headline"
                    value={draft.end_card.headline}
                    placeholder={kitCard.headline || "Book a free demo"}
                    onChange={(e) => set({ end_card: { ...draft.end_card, headline: e.target.value } })}
                  />
                </Field>
                <Field label="End card second line" htmlFor="subline">
                  <Input id="subline" value={draft.end_card.subline || ""} placeholder={kitCard.subline} onChange={(e) => set({ end_card: { ...draft.end_card, subline: e.target.value } })} />
                </Field>
                <Field label="End card button text" htmlFor="cta">
                  <Input
                    id="cta"
                    value={draft.end_card.cta || ""}
                    placeholder={kitCard.cta || "sales@knobly.in"}
                    onChange={(e) => set({ end_card: { ...draft.end_card, cta: e.target.value } })}
                  />
                </Field>
                <Field label="End card length (seconds)" htmlFor="seconds" hint="Between 1 and 10.">
                  <NumberInput
                    id="seconds"
                    min={1}
                    max={10}
                    step={0.5}
                    value={card.seconds || 3}
                    onChange={(seconds) => set({ end_card: { ...draft.end_card, seconds } })}
                  />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Colour label="Background" id="background" value={background} onChange={(value) => set({ brand: { ...draft.brand, background: value } })} />
                  <Colour label="Button colour" id="accent" value={accent} onChange={(value) => set({ brand: { ...draft.brand, accent: value } })} />
                </div>
                {kit && (ownColours || ownEndCard(draft.end_card)) && (
                  <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                    {ownEndCard(draft.end_card) && (
                      <Button variant="outline" size="sm" onClick={() => set({ end_card: { headline: "" } })}>
                        Use the brand kit's end card
                      </Button>
                    )}
                    {ownColours && (
                      <Button variant="outline" size="sm" onClick={() => set({ brand: draft.brand.text ? { text: draft.brand.text } : {} })}>
                        Use the brand kit's colours
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div className="max-w-sm lg:max-w-none">
                <p className="mb-2 text-sm font-medium text-foreground/85">End card preview</p>
                <EndCardPreview card={card} colours={colours} logo={logoShown} />
                <p className="mt-2 text-[0.82rem] text-muted-foreground">A rough guide only. The real end card is drawn when you build.</p>
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <div role="tabpanel" id="panel-thumbnails" aria-labelledby="tab-thumbnails" hidden={tab !== "thumbnails"}>
        <Thumbnails name={name} draft={current} details={details} cta={card.cta ?? ""} busy={busy} onChange={(thumbnail) => set({ thumbnail })} />
      </div>

      {details && (
        <div role="tabpanel" id="panel-deliverables" aria-labelledby="tab-deliverables" hidden={tab !== "deliverables"} className="space-y-5">
          {mine && (
            <div ref={jobBox} className="scroll-mt-20">
              <Panel icon={Hammer} title="Progress">
                <JobPanel job={job} name={name} estimate={details.estimate?.total} busy={busy} onApprove={() => void run("build", true)} />
              </Panel>
            </div>
          )}
          <FinishedFiles details={details} busy={busy} />
          {!mine && details.files.length === 0 && (
            <EmptyState icon={Clapperboard} title="Nothing built yet">
              Press Save and build video below. Every format, the caption files and the checks appear here.
            </EmptyState>
          )}
        </div>
      )}

      {/* Always in reach at the bottom of the window. */}
      <div className="sticky bottom-0 z-20 -mx-4 mt-5 border-t bg-background/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 side:-mx-8 side:px-8">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground">
            {otherJob ? (
              "Another video is being worked on. Saving and building are available when it finishes."
            ) : job.running ? (
              "Working… the buttons come back when it finishes."
            ) : unsaved ? (
              name && logoData === null ? (
                autoProblem ? (
                  <span className="text-warning">Not saved yet: {autoProblem}</span>
                ) : (
                  "Saving your changes…"
                )
              ) : (
                <span className="text-warning">You have changes that are not saved yet. Press Save.</span>
              )
            ) : details?.up_to_date ? (
              <span className="text-success">Up to date. The finished files match these words, designs and settings.</span>
            ) : paid ? (
              "Paid options are selected. You are shown the cost and asked to approve before anything is spent."
            ) : (
              "Changes save themselves. Unchanged scenes are reused, so a rebuild only redoes what you edited."
            )}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="outline" size="lg" disabled={busy} onClick={() => void onSave()}>
              {saving ? <LoaderCircle className="animate-spin" /> : <Save />} Save
            </Button>
            <Button size="lg" disabled={busy} onClick={() => void run("build")}>
              {job.running && !otherJob ? <LoaderCircle className="animate-spin" /> : <Hammer />} {details?.up_to_date && !unsaved ? "Build again" : "Save and build video"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
