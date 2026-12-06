import { useEffect, useRef, useState, type ReactNode } from "react"
import { ConfirmRun } from "@/components/ConfirmRun"
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, CircleAlert, Clapperboard, Hammer, LoaderCircle, Mic, Pause, Pencil, Play, Plus, Scissors, Sparkles, Trash2, TriangleAlert, Wand2 } from "lucide-react"
import { toast } from "sonner"

import { Characters } from "@/components/Characters"
import { DesignedScene } from "@/components/DesignedScene"
import { Field, FormatChecks, Pick } from "@/components/fields"
import { FinishedFiles } from "@/components/FinishedFiles"
import { PhoneReview } from "@/components/PhoneReview"
import { SocialPost } from "@/components/SocialPost"
import { JobPanel } from "@/components/JobPanel"
import { MiniGuide } from "@/components/MiniGuide"
import { QuickPreview } from "@/components/QuickPreview"
import { SceneAnimation } from "@/components/SceneAnimation"
import { MockupPanel, StylePanel, useMockup } from "@/components/StyleMockup"
import { noFullFor, VersionChoices, versionsFor } from "@/components/Versions"
import { ScenePlanFields, ScriptPlanCard } from "@/components/ScriptPlan"
import { EmptyState, PageHeader, ProjectRow, tone } from "@/components/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { pictureKind, ScenePicture, WorkspaceHeader, WorkspaceLoading, WorkspaceMissing } from "@/components/workspace"
import { api, type Character, type Design, type FlowStatus, type Job, type JobAction, type Project, type Scene } from "@/lib/api"
import { useProjectDraft } from "@/lib/draft"
import { duration, shape } from "@/lib/format"
import { blankScene, spokenSeconds } from "@/lib/project"
import { go, useStudio } from "@/lib/studio"
import { cn } from "@/lib/utils"

type StepId = "script" | "style" | "mockup" | "scenes" | "characters" | "images" | "clips" | "voice" | "build" | "publish"

export function Make({ name, step }: { name: string | null; step?: string }) {
  const { state } = useStudio()
  if (name) return <Guided key={name} name={name} wanted={step} />
  const projects = state!.projects
  return (
    <>
      <PageHeader title="Make a video" hint="Pick up a video where you left it, or start a new one.">
        <MiniGuide id="make" />
        <Button size="lg" onClick={() => go("new")}>
          <Plus /> New video
        </Button>
      </PageHeader>
      {projects.length ? (
        <section className="max-w-3xl">
          <h2 className="mb-2 border-b pb-2 text-sm font-semibold">Carry on with</h2>
          <ul>
            {projects.map((project) => (
              <ProjectRow key={project.name} project={project} languages={state!.options.languages} hash={`make/${project.name}`} note={project.next.text} />
            ))}
          </ul>
        </section>
      ) : (
        <EmptyState icon={Clapperboard} title="No videos yet" action={<Button onClick={() => go("new")}><Plus /> Start your first video</Button>}>
          It takes a title, a language and your scenes.
        </EmptyState>
      )}
    </>
  )
}

/** What a designed scene shows, in a line: "Headline: Stop fraud in seconds". */
function onScreen(design: Design): string {
  if (design.template === "bullets") return `${design.heading || "A list"}: ${(design.items ?? []).filter(Boolean).join(" · ") || "no points yet"}`
  if (design.template === "stat") return `${design.value || "A number"} ${design.label ?? ""}`.trim()
  if (design.template === "screenshot") return `A picture of your screen${design.caption ? ": " + design.caption : ""}`
  return [design.headline || "A headline (empty)", design.subline].filter(Boolean).join(" — ")
}

/** How far a Google Flow or clip job has got, read from what it has printed so far. */
function progressOf(job: Job, sceneCount: number): { done: number; total: number } | null {
  if (!job.running || !job.action) return null
  if (job.action === "images" || job.action === "characters") {
    const plan = job.log.findIndex((line) => /^plan\s+\d+ to make/.test(line))
    if (plan < 0) return null
    return { total: Number(/\d+/.exec(job.log[plan])![0]), done: job.log.slice(plan).filter((line) => /^(image|character)\s+(MISS|HIT)/.test(line)).length }
  }
  if (job.action === "clips") return { total: sceneCount, done: job.log.filter((line) => /^picture\s/.test(line)).length }
  return null
}

function Guided({ name, wanted }: { name: string; wanted?: string }) {
  const { state, job, watch, finished } = useStudio()
  const { details, draft, clips, voices, images, portraits, unsaved, saving, problem, undo, redo, missing, setScene, setScenes, setProject, save, reopen } = useProjectDraft(name)
  const { mockup, setMockup } = useMockup(name, finished)
  const [flow, setFlow] = useState<FlowStatus | null>(null)
  const [shown, setShown] = useState<Record<string, number>>({})
  const [confirmAll, setConfirmAll] = useState(false)
  const [speaking, setSpeaking] = useState<number | null>(null)
  /** The scene whose narration is open for typing on the Voice step. */
  const [retyping, setRetyping] = useState<string | null>(null)
  /** The scene whose on-screen design is open for changing. */
  const [editing, setEditing] = useState<string | null>(null)
  /** The scene whose script notes (purpose, shot, sound…) are open. */
  const [detail, setDetail] = useState<string | null>(null)
  const voice = useRef<HTMLAudioElement | null>(null)
  /** True while the studio is making the music style that was just chosen. */
  const [makingMusic, setMakingMusic] = useState(false)

  const provider = draft?.picture.provider ?? ""
  const imageFirst = state!.options.needs_still.includes(provider)
  const footageScenes = (draft?.scenes ?? []).some((scene) => scene.made_with === "flow" || scene.made_with === "veo")
  const flowJob = job.running && job.project === name && (job.action === "images" || job.action === "characters" || job.action === "clips" || job.action === "footage")
  const flowStep = wanted === "characters" || wanted === "images" || wanted === "clips" || (wanted === "scenes" && footageScenes)

  // Google Flow only works while its browser tab is on screen: keep an eye on it whenever it is needed.
  useEffect(() => {
    if (!(imageFirst || footageScenes) || !(flowJob || flowStep)) return
    let alive = true
    const check = () =>
      api
        .flow()
        .then((status) => alive && setFlow(status))
        .catch(() => undefined)
    void check()
    const timer = window.setInterval(() => !document.hidden && void check(), flowJob ? 12000 : 30000)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [imageFirst, footageScenes, flowJob, flowStep])

  // A build that finishes while its step is on screen moves on to the finished files, by itself.
  const building = job.running && job.project === name && job.action === "build"
  const wasBuilding = useRef(false)
  useEffect(() => {
    if (wasBuilding.current && !building && job.project === name && job.action === "build" && job.status === "done" && (!wanted || wanted === "build")) {
      toast.success("Build finished. Every file passed its checks.")
      window.location.hash = `make/${name}/publish`
      window.scrollTo({ top: 0 })
    }
    wasBuilding.current = building
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [building, job.status])

  // Lines of voice played one after another.
  useEffect(() => {
    if (speaking === null || !draft) return
    const take = voices[draft.scenes[speaking]?.id]?.in_use
    const next = () => {
      const later = draft.scenes.findIndex((scene, index) => index > speaking && voices[scene.id]?.in_use)
      setSpeaking(later < 0 ? null : later)
    }
    if (!take) {
      next()
      return
    }
    const sound = new Audio(`/voice/${take}.wav`)
    voice.current = sound
    sound.onended = next
    sound.onerror = next
    void sound.play().catch(next)
    return () => sound.pause()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speaking])

  if (missing) return <WorkspaceMissing message={missing} />
  if (!draft || !details) return <WorkspaceLoading />

  const options = state!.options
  /** A tester has no publishing, social posting, phone link or Google Flow: those use the owner's own accounts. */
  const owner = state!.role !== "tester"
  const scenes = draft.scenes
  const ai = scenes.filter((scene) => pictureKind(scene) === "ai")
  const busy = saving || job.running
  const mine = job.project === name && job.status !== "idle"
  const status = details.summary?.status ?? "Draft"
  const characters = draft.characters ?? []
  const waitingImages = ai.filter((scene) => !scene.visual.still)
  const waitingClips = ai.filter((scene) => !clips[scene.id]?.in_use)
  const unrecorded = scenes.filter((scene) => !voices[scene.id]?.in_use)
  const testVoice = draft.voice.provider === "dryrun"
  const designedScenes = scenes.filter((scene) => scene.visual.design)
  const notFinal = designedScenes.some((scene) => scene.visual.design?.code || scene.made_with) ? scenes.filter((scene) => !scene.final) : []
  const usesFlow = scenes.some((scene) => scene.made_with === "flow" || scene.made_with === "veo")

  const steps: { id: StepId; name: string; done: boolean; note: string }[] = [
    {
      id: "script",
      name: "Script",
      done: scenes.every((scene) => scene.narration.trim() && (scene.visual.prompt?.trim() || scene.visual.file || scene.visual.design)),
      note: `${scenes.length} ${scenes.length === 1 ? "scene" : "scenes"}`,
    },
    // A video the studio draws goes through a style and an approved mockup before anything is produced.
    ...(mockup?.needed || mockup?.approved
      ? [
          { id: "style" as const, name: "Style", done: Boolean(mockup.look), note: mockup.look ? (mockup.looks.find((look) => look.id === mockup.look)?.name ?? mockup.look) : "not chosen" },
          {
            id: "mockup" as const,
            name: "Mockup",
            done: mockup.approved,
            note: mockup.approved ? `version ${mockup.version} approved` : mockup.stale ? "make it again" : mockup.file ? `version ${mockup.version} to approve` : "not made",
          },
        ]
      : []),
    ...(designedScenes.length
      ? [
          {
            id: "scenes" as const,
            name: "Scenes",
            done: designedScenes.every((scene) => (scene.visual.design?.code || (scene.made_with && scene.visual.file)) && scene.final),
            note: `${designedScenes.filter((scene) => scene.final).length} of ${designedScenes.length} final`,
          },
        ]
      : []),
    ...(imageFirst
      ? [
          {
            id: "characters" as const,
            name: "Characters",
            done: characters.length > 0 && characters.every((person) => portraits[person.name]),
            note: characters.length ? `${characters.filter((person) => portraits[person.name]).length} of ${characters.length} made` : "optional",
          },
          { id: "images" as const, name: "Images", done: ai.length > 0 && waitingImages.length === 0, note: ai.length ? `${ai.length - waitingImages.length} of ${ai.length} approved` : "none needed" },
        ]
      : []),
    ...(ai.length
      ? [{ id: "clips" as const, name: imageFirst ? "Clips" : "Pictures", done: waitingClips.length === 0, note: `${ai.length - waitingClips.length} of ${ai.length} made` }]
      : []),
    { id: "voice", name: "Voice", done: unrecorded.length === 0 && !testVoice, note: testVoice ? "test tone" : `${scenes.length - unrecorded.length} of ${scenes.length} recorded` },
    { id: "build", name: "Build", done: status !== "Draft", note: status === "Draft" ? "not built" : "built" },
    { id: "publish", name: "Share", done: false, note: status === "Draft" ? "not yet" : "watch, download, post" },
  ]
  const optional = (id: StepId) => id === "characters" && characters.length === 0
  const firstOpen = steps.find((item) => !item.done && !optional(item.id)) ?? steps[steps.length - 1]
  const current = steps.find((item) => item.id === wanted) ?? firstOpen
  const index = steps.indexOf(current)
  const open = (id: StepId) => {
    window.location.hash = `make/${name}/${id}`
    window.scrollTo({ top: 0 })
  }
  const withScene = (id: string, patch: Partial<Scene>): Project => ({ ...draft, scenes: scenes.map((item) => (item.id === id ? { ...item, ...patch } : item)) })
  const number = (scene: Scene) => scenes.indexOf(scene) + 1

  async function start(action: JobAction, approve = false) {
    if (unsaved && !(await save())) return
    const result = await api.act(name, action, approve)
    if (!result.ok) toast.error(result.problems.join(" "))
    else watch(name, action)
  }
  async function makeImages(only: string | null) {
    if (unsaved && !(await save())) return
    const result = await api.makeImages(name, only ? [only] : null, only !== null)
    if (!result.ok) toast.error(result.problems.join(" "))
    else watch(name, "images")
  }
  async function makeCharacters() {
    if (unsaved && !(await save())) return
    const result = await api.makeCharacters(name, null)
    if (!result.ok) toast.error(result.problems.join(" "))
    else watch(name, "characters")
  }
  async function animate(scene: string, note: string) {
    if (unsaved && !(await save())) return
    const result = await api.animate(name, scene, note)
    if (!result.ok) toast.error(result.problems.join(" "))
    else watch(name, "animate")
  }
  async function makeStyles() {
    if (unsaved && !(await save())) return
    const result = await api.makeStyles(name)
    if (!result.ok) toast.error(result.problems.join(" "))
    else watch(name, "styles")
  }
  async function chooseStyle(look: string) {
    if (unsaved && !(await save())) return
    const result = await api.chooseStyle(name, look)
    if (!result.ok) return toast.error(result.problems.join(" "))
    setMockup(result.mockup)
    await reopen()  // the video's look changed on disk
  }
  async function makeMockup(notes = "") {
    if (unsaved && !(await save())) return false
    const result = await api.makeMockup(name, notes)
    if (!result.ok) {
      toast.error(result.problems.join(" "))
      return false
    }
    watch(name, "mockup")
    return true
  }
  async function approveMockup(version: number) {
    if (unsaved && !(await save())) return
    const result = await api.approveMockup(name, version)
    if (!result.ok) return toast.error(result.problems.join(" "))
    setMockup(result.mockup)
    toast.success("Mockup approved. The video can now be made.")
  }
  /** The rest of the video in one go: every scene without an animation is animated, then the video is built. */
  /** Asks first: the whole video takes a long time, so the owner sees the time before anything starts. */
  function askAll() {
    setConfirmAll(true)
  }
  async function makeAll() {
    if (unsaved && !(await save())) return
    const result = await api.animate(name, "all", "", "build")
    if (!result.ok) toast.error(result.problems.join(" "))
    else {
      watch(name, "animate")
      window.location.hash = `make/${name}/scenes`
    }
  }
  async function makeFootage(scene: string, maker: "flow" | "veo", prompt: string) {
    if (unsaved && !(await save())) return
    const result = await api.footage(name, scene, maker, prompt)
    if (!result.ok) toast.error(result.problems.join(" "))
    else watch(name, "footage")
  }
  /** The owner's own clips: one file for the scene, or several for that scene and the ones after it, in file-name order. */
  async function ownClips(scene: string, files: File[] | null, back = "") {
    if (unsaved && !(await save())) return
    const ids = draft!.scenes.map((item) => item.id)
    const from = ids.indexOf(scene)
    const sorted = files ? [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })) : [null]
    const tooMany = sorted.length - (ids.length - from)
    let added = 0
    for (const [at, file] of sorted.slice(0, ids.length - from).entries()) {
      const result = await api.ownClip(name, ids[from + at], file, back)
      if (!result.ok) {
        toast.error(`${file ? file.name + ": " : ""}${result.problems.join(" ")}`)
        break
      }
      added += 1
    }
    await reopen()
    if (files && added > 1) toast.success(`${added} clips added, one to each scene in file-name order.`)
    if (files && tooMany > 0) toast.message(`${tooMany} ${tooMany === 1 ? "file was" : "files were"} left over: there are no more scenes after this one.`)
  }
  async function postSocial(posts: { platform: string; file: string }[], title: string, text: string, privacy: string) {
    const result = await api.postSocial(name, posts, title, text, privacy)
    if (!result.ok) toast.error(result.problems.join(" "))
    else watch(name, "social")
  }
  async function chooseMusic(style: string) {
    if (style === "own") return
    if (style === "none") return setProject({ music: undefined })
    setMakingMusic(true)  // a style is made the first time it is chosen: a few seconds
    const result = await api.studioMusic(name, style)
    setMakingMusic(false)
    if (!result.ok) toast.error(result.problems.join(" "))
    else setProject({ music: { ...draft!.music, file: result.file } })
  }
  async function setPicture(what: "logo" | "thumbnail", file: File | null) {
    if (unsaved && !(await save())) return
    const result = await api.picture(name, what, file)
    if (!result.ok) toast.error(result.problems.join(" "))
    else await reopen()
  }
  async function approve(scene: Scene, key: string) {
    const copied = await api.approveStill(name, key)
    if (!copied.ok) toast.error(copied.problems.join(" "))
    else await save(withScene(scene.id, { visual: { ...scene.visual, still: copied.file } }))
  }

  const made = progressOf(job, ai.length)
  const elapsed = job.began ? Date.now() / 1000 - job.began : 0
  const left = made && made.done > 0 && made.total > made.done ? Math.round(((elapsed / made.done) * (made.total - made.done)) / 60) : null
  const flowTrouble = (imageFirst || (usesFlow && current.id === "scenes")) && flow && !flow.connected && !flow.asleep

  // ---- the panel of the step that is open -----------------------------------------------------------------
  let panel: ReactNode = null
  if (current.id === "script")
    panel = (
      <>
        {draft.script && (
          <ScriptPlanCard
            name={name}
            plan={draft.script}
            specs={[
              [
                "Duration",
                details.summary?.duration != null && !unsaved
                  ? `${duration(details.summary.duration)} as built`
                  : `about ${Math.round(scenes.reduce((sum, scene) => sum + spokenSeconds(scene.narration), 0))} seconds, from the narration`,
              ],
              ["Shape and size", draft.formats.map((format) => `${shape(format)} (${(options.sizes[format] as number[] | undefined)?.join("×") ?? "?"})`).join(", ")],
              ["Language", options.languages[draft.language] || draft.language],
            ]}
            onChange={(script) => setProject({ script })}
          />
        )}
        <ol className="space-y-3">
          {scenes.map((scene, at) => (
            <li key={scene.id} className="rounded-xl border bg-card p-3.5">
              <div className="mb-2 flex items-center gap-2.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted font-mono text-xs">{at + 1}</span>
                <p className="min-w-0 flex-1 truncate text-sm font-medium">
                  {scene.plan?.title || `Scene ${at + 1}`}
                  <span className="ml-2 font-normal text-muted-foreground" title="About how long this scene lasts, from its narration">
                    {clips[scene.id]?.seconds != null ? Math.round(clips[scene.id].seconds!) : Math.round(spokenSeconds(scene.narration))} seconds
                  </span>
                </p>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove scene ${at + 1}`}
                  disabled={scenes.length === 1 || scene.approved}
                  className="size-8 text-muted-foreground hover:text-destructive"
                  onClick={() => {
                    const before = scenes
                    setScenes((old) => old.filter((item) => item.id !== scene.id))
                    toast(`Scene ${at + 1} removed`, { duration: 12000, action: { label: "Put it back", onClick: () => setScenes(() => before) } })
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
              <Textarea
                id={`make-say-${scene.id}`}
                aria-label={`What is said in scene ${at + 1}`}
                lang={draft.language}
                disabled={scene.approved}
                className="min-h-16"
                value={scene.narration}
                onChange={(event) => setScene(scene.id, { narration: event.target.value })}
              />
              {pictureKind(scene) === "file" && (
                <div className="mt-2 flex items-center gap-3 text-sm text-muted-foreground">
                  <ScenePicture project={name} scene={scene} className="w-32 rounded-md" />
                  Your own file
                </div>
              )}
              {pictureKind(scene) !== "file" && !scene.visual.design && (
                <div className="mt-3">
                  <Field label="What is seen" htmlFor={`make-see-${scene.id}`}>
                    <Textarea
                      id={`make-see-${scene.id}`}
                      disabled={scene.approved}
                      className="min-h-16"
                      value={scene.visual.prompt ?? ""}
                      onChange={(event) => setScene(scene.id, { visual: { ...scene.visual, prompt: event.target.value } })}
                    />
                  </Field>
                </div>
              )}
              {scene.visual.design && (
                <div className="mt-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-sm">
                    <span className="text-muted-foreground">On screen:</span>
                    <span className="min-w-0 flex-1 truncate">{onScreen(scene.visual.design)}</span>
                    <button
                      type="button"
                      aria-expanded={editing === scene.id}
                      disabled={scene.approved}
                      onClick={() => setEditing(editing === scene.id ? null : scene.id)}
                      className="rounded text-primary-soft underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                    >
                      {editing === scene.id ? "Done" : "Change"}
                    </button>
                    <button
                      type="button"
                      aria-expanded={detail === scene.id}
                      onClick={() => setDetail(detail === scene.id ? null : scene.id)}
                      className="rounded text-primary-soft underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {detail === scene.id ? "Hide details" : "Details"}
                    </button>
                  </div>
                  {detail !== scene.id && (scene.plan?.content || scene.plan?.animation || scene.plan?.continuity) && (
                    <dl className="mt-2 grid gap-2 rounded-lg border bg-panel p-3 text-sm">
                      {([["content", "Content"], ["animation", "Animation"], ["continuity", "Continuity"]] as const).map(([field, label]) =>
                        scene.plan?.[field] ? (
                          <div key={field}>
                            <dt className="font-medium">{label}</dt>
                            <dd className="text-muted-foreground">{scene.plan[field]}</dd>
                          </div>
                        ) : null,
                      )}
                    </dl>
                  )}
                  {detail === scene.id && (
                    <div className="mt-3 space-y-3">
                      <Field label="Scene instructions" htmlFor={`make-see-${scene.id}`} hint="What the animation should show. The studio follows this when it makes the scene.">
                        <Textarea
                          id={`make-see-${scene.id}`}
                          disabled={scene.approved}
                          className="min-h-20"
                          value={scene.visual.prompt ?? ""}
                          onChange={(event) => setScene(scene.id, { visual: { ...scene.visual, prompt: event.target.value } })}
                        />
                      </Field>
                      <ScenePlanFields id={scene.id} plan={scene.plan ?? {}} disabled={Boolean(scene.approved)} onChange={(plan) => setScene(scene.id, { plan })} />
                    </div>
                  )}
                  {editing === scene.id && (
                    <div className="mt-2">
                      <DesignedScene
                        index={at}
                        design={scene.visual.design}
                        narration={scene.narration}
                        language={draft.language}
                        project={name}
                        onChange={(design) => setScene(scene.id, { visual: { ...scene.visual, design } })}
                      />
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
        {draft.script && (
          <div className={cn("mt-4 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3", scenes.every((scene) => scene.approved) ? "border-success/40 bg-success/10" : "bg-card")}>
            {scenes.every((scene) => scene.approved) ? (
              <>
                <Check className="size-5 text-success" />
                <p className="min-w-0 flex-1 basis-64 text-sm">
                  <b>Script approved.</b> Every scene is locked against changes. Go on to Voice, or unlock it to edit.
                </p>
                <Button variant="outline" onClick={() => setScenes((old) => old.map((scene) => ({ ...scene, approved: false })))}>
                  Unlock the script
                </Button>
              </>
            ) : (
              <>
                <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">Happy with the words? Approving locks the script against accidental changes.</p>
                <Button onClick={() => setScenes((old) => old.map((scene) => ({ ...scene, approved: true })))}>
                  <Check /> Approve the script
                </Button>
              </>
            )}
          </div>
        )}
        {mockup?.needed && !mockup.approved && (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3">
            <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">
              <b className="text-foreground">Before the video is made:</b> once the script is approved, choose a style from the catalogue, then approve a mockup of
              the whole video in that style. Nothing is animated until you approve the mockup.
            </p>
            <Button disabled={!scenes.every((scene) => scene.approved)} onClick={() => open("style")}>
              Next: Style <ArrowRight />
            </Button>
          </div>
        )}
        {draft.script && !(mockup?.needed && !mockup.approved) && scenes.every((scene) => scene.visual.design && !["flow", "veo"].includes(scene.made_with ?? "")) && (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3">
            <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">
              <b className="text-foreground">Let the studio make the whole video.</b> It chooses how each scene is best drawn, animates every scene,
              records the voice and builds the video. About five minutes a scene; you can stop it at any time and change any scene afterwards.
            </p>
            <Button disabled={job.running} onClick={askAll}>
              <Wand2 /> Make the whole video
            </Button>
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={() =>
              // In a video made of designed scenes, a new scene is a designed one too.
              setScenes((old) => [...old, old.every((item) => item.visual.design) ? { ...blankScene(old), visual: { prompt: "", design: { template: "title", headline: "" } } } : blankScene(old)])
            }
          >
            <Plus /> Add a scene
          </Button>
          <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">
            To reorder scenes, open the{" "}
            <a href={`#storyboard/${name}`} className="text-primary-soft underline underline-offset-2">
              Storyboard
            </a>
            .
          </p>
        </div>
      </>
    )
  else if (current.id === "style" && mockup)
    panel = (
      <StylePanel
        name={name}
        mockup={mockup}
        job={job}
        busy={busy}
        scriptApproved={scenes.every((scene) => scene.approved)}
        onCatalogue={() => void makeStyles()}
        onChoose={(look) => void chooseStyle(look)}
        onScript={() => open("script")}
        onNext={() => open("mockup")}
      />
    )
  else if (current.id === "mockup" && mockup)
    panel = (
      <MockupPanel
        name={name}
        mockup={mockup}
        job={job}
        busy={busy}
        onMake={() => void makeMockup()}
        onRevise={(notes) => makeMockup(notes)}
        onApprove={(version) => void approveMockup(version)}
        onStyle={() => open("style")}
        onMakeAll={askAll}
      />
    )
  else if (current.id === "scenes")
    panel = (
      <SceneAnimation
        name={name}
        project={draft}
        job={job}
        busy={busy}
        minutes={options.scene_minutes ?? 5}
        stamp={finished}
        onAnimate={(scene, note) => void animate(scene, note)}
        onFootage={(scene, maker, prompt) => void makeFootage(scene, maker, prompt)}
        onMaker={(maker) =>
          // One choice for the whole video. A scene whose maker changes has to be watched and approved again.
          void save({
            ...draft,
            scenes: scenes.map((scene) => {
              if (scene.made_with === "own") return scene // a clip you uploaded stays until you remove it
              const now = scene.made_with === "flow" || scene.made_with === "veo" ? scene.made_with : "claude"
              return now === maker ? scene : { ...scene, made_with: maker === "claude" ? undefined : maker, final: false }
            }),
          })
        }
        onFinal={(id, final) => void save(withScene(id, { final }))}
        onOwn={(scene, files, back) => ownClips(scene, files, back)}
        footage={owner}
        looks={options.looks}
        onBackdrop={async (scene, file) => {
          if (unsaved && !(await save())) return
          const result = await api.backdrop(name, scene, file)
          if (!result.ok) toast.error(result.problems.join(" "))
          await reopen()
        }}
      />
    )
  else if (current.id === "characters")
    panel = (
      <div className="max-w-3xl rounded-xl border bg-card p-4">
        <p className="mb-3 text-sm text-muted-foreground">
          Add the people who appear in more than one scene, so their face and clothes stay the same. This step is optional: skip it if your video has no recurring
          people.
        </p>
        <Characters
          characters={characters}
          portraits={portraits}
          saved={(details.project.characters as Character[] | undefined) ?? []}
          busy={busy}
          making={job.running && mine && job.action === "characters"}
          onChange={(people) => setProject({ characters: people })}
          onMake={() => void makeCharacters()}
        />
      </div>
    )
  else if (current.id === "images")
    panel = ai.length ? (
      <>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Button disabled={busy || waitingImages.filter((scene) => !images[scene.id]?.takes.length).length === 0} onClick={() => void makeImages(null)}>
            {job.running && mine && job.action === "images" ? <LoaderCircle className="animate-spin" /> : <Sparkles />} Make an image for every scene without one
          </Button>
          <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">About a minute each on Flow's free plan, one at a time. Then approve the ones you like; redo the rest.</p>
        </div>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-4">
          {ai.map((scene) => {
            const takes = (images[scene.id]?.takes ?? []).filter((take) => take.exists)
            const approvedKey = images[scene.id]?.approved ?? null
            const position = Math.min(shown[scene.id] ?? (approvedKey ? takes.findIndex((take) => take.key === approvedKey) : takes.length - 1), takes.length - 1)
            const take = takes[position] ?? null
            const approved = Boolean(scene.visual.still)
            return (
              <li key={scene.id} className={cn("overflow-hidden rounded-xl border bg-card", approved && "border-success/50")}>
                <div className="relative aspect-video bg-media">
                  {take ? (
                    <img src={`/image/${take.key}.jpg`} alt={`Image for scene ${number(scene)}`} loading="lazy" className="size-full object-contain" />
                  ) : scene.visual.still ? (
                    <ScenePicture project={name} scene={scene} className="size-full" />
                  ) : (
                    <span className="grid size-full place-items-center text-sm text-media-foreground">No image yet</span>
                  )}
                  <span className="absolute top-2 left-2 rounded bg-black/65 px-1.5 py-0.5 font-mono text-xs text-white">Scene {number(scene)}</span>
                  {takes.length > 1 && (
                    <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded bg-black/65 px-1 py-0.5 text-xs text-white">
                      <button type="button" disabled={position <= 0} onClick={() => setShown({ ...shown, [scene.id]: position - 1 })} className="inline-flex items-center gap-0.5 disabled:opacity-40">
                        <ChevronLeft className="size-4" /> Earlier
                      </button>
                      {position + 1} / {takes.length}
                      <button type="button" disabled={position >= takes.length - 1} onClick={() => setShown({ ...shown, [scene.id]: position + 1 })} className="inline-flex items-center gap-0.5 disabled:opacity-40">
                        Later <ChevronRight className="size-4" />
                      </button>
                    </span>
                  )}
                </div>
                <div className="space-y-2.5 p-3">
                  <Textarea
                    aria-label={`What is seen in scene ${number(scene)}`}
                    disabled={scene.approved}
                    className="min-h-16 text-sm"
                    value={scene.visual.prompt ?? ""}
                    onChange={(event) => setScene(scene.id, { visual: { ...scene.visual, prompt: event.target.value } })}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    {take && take.key === approvedKey ? (
                      <Badge className={tone.success}>
                        <Check /> Approved
                      </Badge>
                    ) : take ? (
                      <Button size="sm" disabled={busy || scene.approved} onClick={() => void approve(scene, take.key)}>
                        <Check /> {approved ? "Use this one instead" : "Approve"}
                      </Button>
                    ) : approved ? (
                      <Badge className={tone.success}>
                        <Check /> Approved (your own image)
                      </Badge>
                    ) : (
                      <Badge className={tone.muted}>Waiting for an image</Badge>
                    )}
                    <Button variant="outline" size="sm" disabled={busy || scene.approved || !scene.visual.prompt?.trim()} onClick={() => void makeImages(scene.id)}>
                      <Sparkles /> {takes.length ? "Redo" : "Make"}
                    </Button>
                    <a href={`#scene-studio/${name}/${scene.id}`} className="ml-auto text-sm text-primary-soft underline underline-offset-2">
                      More
                    </a>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </>
    ) : (
      <EmptyState icon={Clapperboard} title="No scene needs an image">
        Every scene uses your own file or a designed scene.
      </EmptyState>
    )
  else if (current.id === "clips")
    panel = (
      <>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Button disabled={busy || waitingClips.length === 0 || (imageFirst && waitingClips.every((scene) => !scene.visual.still))} onClick={() => void start("clips")}>
            {job.running && mine && job.action === "clips" ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
            {waitingClips.length ? `Make ${waitingClips.length === 1 ? "the clip" : `the ${waitingClips.length} clips`} still missing` : "Every clip is made"}
          </Button>
          <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">
            {imageFirst
              ? "Google Flow turns each approved image into a moving clip as long as its narration. A few minutes each."
              : provider === "dryrun"
                ? "The free test option draws a colour card for each scene. Choose Google Flow on the video's Scenes tab for real pictures."
                : "You are shown the cost and asked to approve before anything is spent."}
          </p>
        </div>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-4">
          {scenes.map((scene) => {
            const kind = pictureKind(scene)
            const clip = clips[scene.id]?.in_use
            return (
              <li key={scene.id} className="overflow-hidden rounded-xl border bg-card">
                <ScenePicture project={name} scene={scene} clipKey={clip} controls={Boolean(clip)} className="w-full" />
                <div className="flex items-center justify-between gap-2 p-2.5 text-sm">
                  <span className="font-medium">Scene {number(scene)}</span>
                  {kind !== "ai" ? (
                    <span className="text-muted-foreground">{kind === "file" ? "Your own file" : "Designed scene"}</span>
                  ) : clip ? (
                    <a href={`#scene-studio/${name}/${scene.id}`} className="text-primary-soft underline underline-offset-2">
                      Try another
                    </a>
                  ) : imageFirst && !scene.visual.still ? (
                    <span className="text-warning">Needs an approved image</span>
                  ) : (
                    <span className="text-warning">Not made yet</span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </>
    )
  else if (current.id === "voice")
    panel = (
      <div className="max-w-4xl">
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          {unrecorded.length ? (
            <Button disabled={busy} onClick={() => void start("voice")}>
              {job.running && mine && job.action === "voice" ? <LoaderCircle className="animate-spin" /> : <Mic />}
              {`Record ${unrecorded.length === 1 ? "the line" : `the ${unrecorded.length} lines`} still missing`}
            </Button>
          ) : (
            <span className="flex items-center gap-1.5 pr-2 text-sm font-medium text-success">
              <Check className="size-4" /> Every line is recorded
            </span>
          )}
          <Button variant="outline" disabled={unrecorded.length === scenes.length} onClick={() => setSpeaking(speaking === null ? scenes.findIndex((scene) => voices[scene.id]?.in_use) : null)}>
            {speaking === null ? <Play /> : <Pause />} {speaking === null ? "Play them all" : "Stop"}
          </Button>
          <Button variant="outline" asChild>
            <a href={`#voice-studio/${name}`}>Choose the voice and fix pronunciations</a>
          </Button>
        </div>
        {testVoice && (
          <p className="mb-4 flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <span>
              This video still uses the free test tone, not a real voice.{" "}
              {(options.builtin_voices[draft.language] ?? []).length ? (
                <button
                  type="button"
                  className="font-medium underline underline-offset-2"
                  onClick={() => setProject({ voice: { provider: "kokoro", model: options.voice.kokoro?.models[0] ?? "kokoro-v1" } })}
                >
                  Use the built-in voice
                </button>
              ) : (
                "Choose Sarvam AI in Voice Studio when its key is in place."
              )}
            </span>
          </p>
        )}
        <ol className="divide-y rounded-xl border bg-card">
          {scenes.map((scene, at) => {
            const take = voices[scene.id]?.in_use
            return (
              <li key={scene.id} className={cn("flex items-start gap-3 px-3.5 py-3", speaking === at && "bg-primary/10")}>
                <button
                  type="button"
                  disabled={!take}
                  aria-label={speaking === at ? `Stop line ${at + 1}` : `Play line ${at + 1}`}
                  onClick={() => setSpeaking(speaking === at ? null : at)}
                  className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:bg-muted disabled:text-muted-foreground"
                >
                  {speaking === at ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 translate-x-px fill-current" />}
                </button>
                <div className="min-w-0 flex-1">
                  {retyping === scene.id ? (
                    <>
                      <Textarea
                        id={`make-voice-say-${scene.id}`}
                        aria-label={`What is said in line ${at + 1}`}
                        lang={draft.language}
                        autoFocus
                        className="min-h-20"
                        value={scene.narration}
                        onChange={(event) => setScene(scene.id, { narration: event.target.value })}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") setRetyping(null)
                        }}
                      />
                      <div className="mt-2 flex flex-wrap items-center gap-2.5">
                        <Button size="sm" onClick={() => setRetyping(null)}>
                          <Check /> Done
                        </Button>
                        <span className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground">
                          Saved as you type. A changed line needs recording again.
                          {scene.tts_text?.trim() ? " This line also has its own spoken wording in Voice Studio: change that too." : ""}
                        </span>
                      </div>
                    </>
                  ) : (
                    <p lang={draft.language}>{scene.narration || <span className="text-muted-foreground">No narration yet</span>}</p>
                  )}
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    Line {at + 1} · {take ? "recorded" : "not recorded"}
                    {clips[scene.id]?.seconds != null ? ` · ${duration(clips[scene.id].seconds!)}` : ""}
                  </p>
                </div>
                {retyping !== scene.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setSpeaking(null)
                      setRetyping(scene.id)
                    }}
                    className="flex shrink-0 items-center gap-1 text-sm text-primary-soft underline underline-offset-2"
                  >
                    <Pencil className="text-brand size-3.5" /> Edit
                  </button>
                )}
                <a href={`#voice-studio/${name}/${scene.id}`} className="shrink-0 text-sm text-primary-soft underline underline-offset-2">
                  Redo
                </a>
              </li>
            )
          })}
        </ol>
      </div>
    )
  else if (current.id === "build")
    panel = (
      <div className="grid items-start gap-5 wide:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
        <section className="rounded-xl border bg-card p-4">
          <h2 className="mb-3 text-sm font-semibold">Quick preview</h2>
          <QuickPreview name={name} project={draft} clips={clips} voices={voices} pause={options.timing.voice_pad} />
        </section>
        <section className="space-y-5 rounded-xl border bg-card p-4">
          <Field label="Formats to make">
            <FormatChecks
              formats={options.formats}
              chosen={draft.formats}
              onToggle={(format, on) => {
                const next = options.formats.filter((item) => (item === format ? on : draft.formats.includes(item)))
                const whatsapp_formats = draft.whatsapp_formats.filter((item) => next.includes(item))
                const versions = versionsFor(draft.versions, next)
                setProject({ formats: next, whatsapp_formats, versions, no_full: noFullFor({ formats: next, whatsapp_formats, versions, no_full: draft.no_full }), burned_captions: draft.burned_captions.filter((item) => next.includes(item)) })
              }}
            />
          </Field>
          <Field label="Sizes of each format" hint="Tick the sizes you want as finished files. If you only want a lighter copy or the WhatsApp version, tick it and untick Full HD.">
            <VersionChoices project={draft} sizes={options.sizes} offered={options.versions ?? {}} onChange={setProject} />
          </Field>
          <Field label="Between scenes" htmlFor="make-transition">
            <Pick
              id="make-transition"
              value={draft.transition ?? "cut"}
              onChange={(value) => setProject({ transition: value === "dip" ? "dip" : undefined })}
              options={[
                ["cut", "Straight cut"],
                ["dip", "Dip through black"],
              ]}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Music"
              htmlFor="make-music"
              hint={
                makingMusic ? (
                  "Making the music… a few seconds."
                ) : (
                <>
                  Made by the studio and kept low under the voice. Your own file and the volume are under{" "}
                  <a href={`#p/${name}/finish`} className="text-primary-soft underline underline-offset-2">
                    All settings
                  </a>
                  .
                </>
                )
              }
            >
              <Pick
                id="make-music"
                value={!draft.music?.file ? "none" : (/music-studio-([a-z]+)\.wav$/.exec(draft.music.file)?.[1] ?? "own")}
                disabled={busy || makingMusic}
                onChange={(value) => void chooseMusic(value)}
                options={[
                  ["none", "No music"],
                  ...options.music_styles,
                  ...(draft.music?.file && !/music-studio-/.test(draft.music.file) ? ([["own", "Your own file"]] as [string, string][]) : []),
                ]}
              />
            </Field>
            <Field label="Sound effects" htmlFor="make-effects" hint="Alerts, whooshes and chimes where the script's scene notes ask for them.">
              <Pick
                id="make-effects"
                value={draft.sound_effects ? "script" : "none"}
                onChange={(value) => setProject({ sound_effects: value === "script" ? true : undefined })}
                options={[
                  ["script", "As the script says"],
                  ["none", "None"],
                ]}
              />
            </Field>
            {(
              [
                ["logo", "Brand logo", draft.logo, "Shown in the top corner of the video."],
                ["thumbnail", "Thumbnail image", draft.thumbnail?.file, "Optional. Without one, the studio draws five to choose from."],
              ] as const
            ).map(([what, label, file, hint]) => (
              <Field key={what} label={label} hint={hint}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  {file ? (
                    <img src={`/asset/${name}/${file.replace(/^assets\//, "")}`} alt="" className="h-12 max-w-24 rounded border bg-media object-contain" />
                  ) : (
                    <span className="grid h-12 w-16 place-items-center rounded border border-dashed text-xs text-muted-foreground">None</span>
                  )}
                  <Button variant="outline" size="sm" disabled={busy} asChild>
                    <label className="cursor-pointer">
                      {file ? "Replace" : "Upload"}
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp"
                        className="sr-only"
                        onChange={(event) => {
                          const chosen = event.target.files?.[0]
                          event.target.value = ""
                          if (chosen) void setPicture(what, chosen)
                        }}
                      />
                    </label>
                  </Button>
                  {file && (
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => void setPicture(what, null)}>
                      <Trash2 /> Remove
                    </Button>
                  )}
                </div>
              </Field>
            ))}
          </div>
          {draft.thumbnail?.file && (
            <label className="flex items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-[var(--primary)]"
                checked={Boolean(draft.thumbnail.in_video)}
                onChange={(event) => setProject({ thumbnail: { ...draft.thumbnail, in_video: event.target.checked } })}
              />
              Show the thumbnail for a moment at the start of the video
            </label>
          )}
          <div>
            {notFinal.length > 0 && (
              <p className="mb-3 flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                <span>
                  {notFinal.length === 1 ? "One scene is" : `${notFinal.length} scenes are`} not marked final yet. You can build to see the whole video; approve
                  each scene once you are happy with it.{" "}
                  <button type="button" className="font-medium underline underline-offset-2" onClick={() => open("scenes")}>
                    Go to Scenes
                  </button>
                </span>
              </p>
            )}
            <Button size="lg" className="w-full" disabled={busy || !draft.formats.length} onClick={() => void start("build")}>
              {job.running && mine && job.action === "build" ? <LoaderCircle className="animate-spin" /> : <Hammer />} Build the video
            </Button>
            <p className="mt-2 text-sm text-muted-foreground">
              Makes and checks every format. Captions and branding are on{" "}
              <a href={`#p/${name}/finish`} className="text-primary-soft underline underline-offset-2">
                the video's own page
              </a>
              .
            </p>
          </div>
        </section>
      </div>
    )
  else
    panel = details.files.length ? (
      <>
        <FinishedFiles details={details} busy={busy} />
        {status !== "Draft" && owner && (
          <SocialPost
            name={name}
            files={details.files}
            title={draft.title}
            suggestion={(["key_message", "cta"] as const)
              .map((field) => (draft.script?.messaging as Record<string, string> | undefined)?.[field])
              .filter(Boolean)
              .join("\n\n")}
            busy={busy}
            stamp={finished}
            onPost={(posts, title, text, privacy) => void postSocial(posts, title, text, privacy)}
          />
        )}
        {status !== "Draft" && owner && <PhoneReview name={name} />}
        <p className="mt-3 text-sm text-muted-foreground">
          Want to finish it by hand?{" "}
          <a href={`#exports/${name}`} className="inline-flex items-center gap-1 text-primary-soft underline underline-offset-2">
            <Scissors className="text-brand size-3.5" /> Edit in DaVinci Resolve
          </a>
        </p>
      </>
    ) : (
      <EmptyState icon={Clapperboard} title="Nothing built yet" action={<Button onClick={() => open("build")}>Go to Build <ArrowRight /></Button>}>
        Build the video first; its files then appear here to watch, download and share.
      </EmptyState>
    )

  return (
    <>
      <ConfirmRun
        open={confirmAll}
        onOpenChange={setConfirmAll}
        title={`Animate ${scenes.filter((scene) => !scene.visual.design?.code).length} scenes and build the video?`}
        minutes={scenes.filter((scene) => !scene.visual.design?.code).length * (options.scene_minutes ?? 5) + 5}
        action="Start"
        onConfirm={() => void makeAll()}
      >
        The studio chooses how each scene is drawn, animates every scene that has none, records the voice and builds the video.{" "}
      </ConfirmRun>
      <WorkspaceHeader page="make" title="Make a video" name={name} projectTitle={draft.title} unsaved={unsaved} saving={saving} problem={problem} undo={undo} redo={redo} busy={busy} onSave={() => void save()}>
        <Button variant="outline" asChild>
          <a href={`#p/${name}/brief`} title="Formats, captions, logo, music, end card, thumbnails and everything else">
            All settings
          </a>
        </Button>
      </WorkspaceHeader>

      <nav aria-label="Steps" className="mb-5 overflow-x-auto">
        <ol className="flex min-w-max items-stretch gap-1.5">
          {steps.map((item, at) => (
            <li key={item.id} className="flex items-center gap-1.5">
              <button
                type="button"
                aria-current={item.id === current.id ? "step" : undefined}
                onClick={() => open(item.id)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border bg-card px-3 py-2 text-left outline-none hover:border-primary/60 focus-visible:ring-3 focus-visible:ring-ring/50",
                  item.id === current.id && "border-primary bg-primary/10",
                )}
              >
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full border font-mono text-xs",
                    item.done ? "border-success/40 bg-success/10 text-success" : item.id === firstOpen.id ? "border-primary text-primary-soft" : "text-muted-foreground",
                  )}
                >
                  {item.done ? <Check className="size-3.5" /> : at + 1}
                </span>
                <span>
                  <span className="block text-sm leading-tight font-medium">{item.name}</span>
                  <span className="block text-xs leading-tight text-muted-foreground">{item.note}</span>
                </span>
              </button>
              {at < steps.length - 1 && <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" aria-hidden="true" />}
            </li>
          ))}
        </ol>
      </nav>

      {flowTrouble && (
        <p role="alert" className="mb-4 flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-warning">
          <CircleAlert className="mt-0.5 size-5 shrink-0" />
          <span>
            {flow!.installed
              ? `Google Flow is not ready, so nothing can be made right now. ${flow!.text}`
              : "Google Flow is not set up on this computer: the Flow tool is not installed."}
          </span>
        </p>
      )}
      {made && mine && (
        <div role="status" className="mb-4 rounded-xl border border-primary/40 bg-primary/10 px-4 py-3">
          <p className="flex items-center gap-2.5 font-medium">
            <LoaderCircle className="size-4 animate-spin text-primary-soft" />
            {made.done} of {made.total} done
            {left !== null && <span className="font-normal text-muted-foreground">· about {left < 1 ? "a minute" : `${left} ${left === 1 ? "minute" : "minutes"}`} left</span>}
          </p>
          <div className="mt-2 flex gap-1" aria-hidden="true">
            {Array.from({ length: made.total }, (_, at) => (
              <span key={at} className={cn("h-1.5 flex-1 rounded-full", at < made.done ? "bg-primary" : at === made.done ? "animate-pulse bg-primary/50" : "bg-muted-foreground/25")} />
            ))}
          </div>
        </div>
      )}

      <section aria-label={current.name}>{panel}</section>

      {mine && current.id !== "publish" && (
        <section className="mt-5 rounded-xl border bg-card p-4">
          <JobPanel job={job} name={name} estimate={details.estimate?.total} busy={busy} onApprove={() => void start(job.action === "clips" ? "clips" : "build", true)} />
        </section>
      )}
      {mine && current.id === "publish" && job.action === "social" && (
        <section className="mt-5 rounded-xl border bg-card p-4">
          <JobPanel job={job} name={name} estimate={details.estimate?.total} busy={busy} onApprove={() => undefined} />
        </section>
      )}

      <div className="mt-6 flex items-center justify-between gap-3 border-t pt-4">
        <Button variant="outline" disabled={index === 0} onClick={() => open(steps[index - 1].id)}>
          <ArrowLeft /> {index > 0 ? steps[index - 1].name : "Back"}
        </Button>
        {index < steps.length - 1 && (
          <Button onClick={() => open(steps[index + 1].id)}>
            Next: {steps[index + 1].name} <ArrowRight />
          </Button>
        )}
      </div>
    </>
  )
}
