import { useEffect, useState } from "react"
import { Check, Clapperboard, Columns2, Film, Hammer, History, Image as ImageIcon, LayoutPanelLeft, ListVideo, LoaderCircle, Lock, SlidersHorizontal, Sparkles, TriangleAlert, Upload, UsersRound } from "lucide-react"
import { toast } from "sonner"

import { Characters } from "@/components/Characters"
import { Field } from "@/components/fields"
import { JobPanel } from "@/components/JobPanel"
import { tone } from "@/components/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Column, PickProject, pictureKind, SceneList, ScenePicture, WorkspaceHeader, WorkspaceLoading, WorkspaceMissing } from "@/components/workspace"
import { api, DIRECTION_FIELDS, type Character, type ImageTake, type Project, type Scene, type SceneTake } from "@/lib/api"
import { useProjectDraft } from "@/lib/draft"
import { day, duration } from "@/lib/format"
import { spokenSeconds } from "@/lib/project"
import { useStudio } from "@/lib/studio"
import { cn } from "@/lib/utils"

export function SceneStudio({ name, scene }: { name: string | null; scene?: string }) {
  if (!name)
    return <PickProject page="scene-studio" title="Scene Studio" hint="Make and choose the AI clip for each scene, one scene at a time." />
  return <Studio key={name} name={name} wanted={scene} />
}

function takeLabel(take: SceneTake) {
  return take.provider === "file" ? "Your file" : `Attempt ${take.take ?? 1}`
}

function TakeVideo({ take, controls, className }: { take: SceneTake; controls?: boolean; className?: string }) {
  return (
    <video
      key={take.key}
      src={`/clip/${take.key}.mp4#t=0.1`}
      preload="metadata"
      muted
      playsInline
      controls={controls}
      className={cn("aspect-video w-full bg-media object-contain", className)}
    />
  )
}

function Studio({ name, wanted }: { name: string; wanted?: string }) {
  const { state, job, watch } = useStudio()
  const { details, draft, clips, images, portraits, unsaved, saving, problem, undo, redo, missing, setScene, setProject, save } = useProjectDraft(name)
  const [uploading, setUploading] = useState(false)
  const [previewKey, setPreviewKey] = useState<string | null>(null)
  const [imageKey, setImageKey] = useState<string | null>(null)
  const [compare, setCompare] = useState(false)

  const sceneId = draft ? (draft.scenes.find((item) => item.id === wanted) ?? draft.scenes[0]).id : null
  // Another scene, or a newly made clip: show the take in use again.
  const inUseKey = sceneId ? (clips[sceneId]?.in_use ?? null) : null
  useEffect(() => {
    setPreviewKey(null)
    setCompare(false)
  }, [sceneId, inUseKey])
  // Another scene, or a newly made image: show the newest image again.
  const imageCount = sceneId ? (images[sceneId]?.takes.length ?? 0) : 0
  useEffect(() => setImageKey(null), [sceneId, imageCount])

  if (missing) return <WorkspaceMissing message={missing} />
  if (!draft || !details || !sceneId) return <WorkspaceLoading />

  const scenes = draft.scenes
  const index = scenes.findIndex((item) => item.id === sceneId)
  const scene = scenes[index]
  const kind = pictureKind(scene)
  const locked = Boolean(scene.approved)
  const made = clips[scene.id] ?? { seconds: null, in_use: null, takes: [] }
  const takes = made.takes
  const inUse = takes.find((take) => take.key === made.in_use) ?? null
  const preview = takes.find((take) => take.key === previewKey && take.exists) ?? inUse ?? [...takes].reverse().find((take) => take.exists) ?? null
  const saved = (details.project.scenes as Scene[] | undefined)?.find((item) => item.id === scene.id)
  // The takes on screen belong to the saved description; typing a new one makes them "earlier" takes once saved.
  const edited = !saved || JSON.stringify([saved.visual.prompt, saved.direction ?? {}]) !== JSON.stringify([scene.visual.prompt, scene.direction ?? {}])
  const busy = saving || job.running
  const mine = job.project === name && job.status !== "idle"

  const provider = draft.picture.provider
  // Google Flow: an image is made and approved first, then turned into the clip.
  const imageFirst = state!.options.needs_still.includes(provider)
  const pictures = images[scene.id] ?? { takes: [], approved: null }
  const shownImage = pictures.takes.find((take) => take.key === imageKey && take.exists) ?? pictures.takes.find((take) => take.key === pictures.approved) ?? [...pictures.takes].reverse().find((take) => take.exists) ?? null
  const approvedFile = scene.visual.still
  const waiting = scenes.filter((item) => pictureKind(item) === "ai" && !item.visual.still).length
  const paid = provider !== "dryrun" && !imageFirst
  const seconds = made.seconds ?? Math.max(spokenSeconds(scene.narration), scene.min_duration ?? 0)
  const price = state!.options.prices.fal[draft.picture.model]
  const cost = imageFirst ? "free (counts against Flow's daily allowance)" : paid && price != null ? `about $${(price * seconds).toFixed(2)}` : paid ? "paid" : "free"
  const direction = DIRECTION_FIELDS.filter(([key]) => scene.direction?.[key]?.trim())

  const select = (id: string) => {
    window.location.hash = `scene-studio/${name}/${id}`
  }
  const withScene = (patch: Partial<Scene>): Project => ({ ...draft, scenes: scenes.map((item) => (item.id === scene.id ? { ...item, ...patch } : item)) })

  async function start(approve: boolean) {
    const result = await api.act(name, "clips", approve)
    if (!result.ok) toast.error(result.problems.join(" "))
    else watch(name, "clips")
  }

  /** A first clip for this description, or one more take of it. Older takes are kept. */
  async function generate() {
    const again = inUse !== null && !edited
    const highest = Math.max(0, ...takes.filter((take) => take.same).map((take) => take.take ?? 1))
    if (!(await save(again ? withScene({ picture_take: highest + 1 }) : draft))) return
    await start(false)
  }

  /** Asks Google Flow for a still image: of this scene (one more take), or of every scene that has none approved. */
  async function makeImages(all: boolean) {
    if (unsaved && !(await save())) return
    const result = await api.makeImages(name, all ? null : [scene.id], !all)
    if (!result.ok) toast.error(result.problems.join(" "))
    else watch(name, "images")
  }

  /** The chosen image becomes the one this scene's clip is made from. */
  async function approve(take: ImageTake, asStill = false) {
    const copied = await api.approveStill(name, take.key)
    if (!copied.ok) {
      toast.error(copied.problems.join(" "))
      return
    }
    // Without animating: the image is used like the owner's own picture, with a slow zoom.
    const visual = asStill ? { prompt: scene.visual.prompt, file: copied.file } : { ...scene.visual, still: copied.file }
    if (await save(withScene({ visual })))
      toast.success(asStill ? "The image will be used with a slow zoom" : "Image approved", {
        description: asStill ? undefined : "Now turn it into the scene's clip.",
      })
  }

  /** An image the owner made themselves (in Flow or anywhere else) becomes the scene's approved image. */
  async function ownImage(file: File | undefined) {
    if (!file) return
    setUploading(true)
    const sent = await api.upload(name, file, () => {})
    setUploading(false)
    if (!sent.ok || sent.kind !== "image") {
      toast.error(sent.ok ? "Please choose an image (PNG, JPG or WebP)." : sent.problems.join(" "))
      return
    }
    if (await save(withScene({ visual: { ...scene.visual, still: sent.file } }))) toast.success("Your image is approved for this scene", { description: "Now turn it into the scene's clip." })
  }

  /** Makes, in Google Flow, every character that has not been made with its present description. */
  async function makeCharacters() {
    if (unsaved && !(await save())) return
    const result = await api.makeCharacters(name, null)
    if (!result.ok) toast.error(result.problems.join(" "))
    else watch(name, "characters")
  }

  async function useTake(take: SceneTake) {
    if (await save(withScene({ picture_take: take.take ?? 1 }))) toast.success(`${takeLabel(take)} will be used in the next build`)
  }

  return (
    <>
      <WorkspaceHeader
        page="scene-studio"
        title="Scene Studio"
        name={name}
        projectTitle={draft.title}
        unsaved={unsaved}
        saving={saving} problem={problem} undo={undo} redo={redo}
        busy={busy}
        onSave={() => void save()}
      >
        <Button variant="outline" asChild>
          <a href={`#storyboard/${name}/${scene.id}`}>
            <LayoutPanelLeft /> Storyboard
          </a>
        </Button>
        {imageFirst && (
          <Button variant="outline" disabled={busy || waiting === 0} onClick={() => void makeImages(true)}>
            <ImageIcon /> {waiting ? `Make images for ${waiting === 1 ? "the scene" : `all ${waiting} scenes`} without one` : "Every scene has an image"}
          </Button>
        )}
      </WorkspaceHeader>

      {imageFirst && (
        <p className="mb-4 flex items-start gap-2 rounded-lg border bg-card px-3.5 py-2.5 text-sm text-muted-foreground">
          <ImageIcon className="mt-0.5 size-4 shrink-0" />
          <span>
            This video uses Google Flow: each scene first gets an image, you approve the one you like, and it is then turned into the scene's clip. Flow works in
            your own browser, so keep the Chrome window with flow.google.com open, signed in and visible on screen while it runs (not minimised or covered).
          </span>
        </p>
      )}

      <div className="grid items-start gap-4 wide:grid-cols-[290px_minmax(0,1fr)_330px]">
        <Column icon={ListVideo} title="Scenes">
          <SceneList
            project={name}
            scenes={scenes}
            clips={clips}
            selected={scene.id}
            onSelect={select}
            extra={(item) =>
              pictureKind(item) === "ai" && !clips[item.id]?.in_use ? (
                <span title="No clip yet for this description" className="mr-1 size-2 shrink-0 rounded-full bg-warning" aria-label="No clip yet" />
              ) : null
            }
          />
          <p className="mt-3 text-[0.82rem] text-muted-foreground">An amber dot means the scene has no clip yet for its description.</p>
          {imageFirst && (
            <div className="mt-4 border-t pt-4">
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <UsersRound className="size-4 text-muted-foreground" /> Characters
              </h3>
              <Characters
                characters={draft.characters ?? []}
                portraits={portraits}
                saved={(details.project.characters as Character[] | undefined) ?? []}
                busy={busy}
                making={job.running && mine && job.action === "characters"}
                onChange={(characters) => setProject({ characters })}
                onMake={() => void makeCharacters()}
              />
            </div>
          )}
        </Column>

        <div className="min-w-0 space-y-4">
          {imageFirst && kind === "ai" && (
            <Column
              icon={ImageIcon}
              title={`Step 1 · Image for scene ${index + 1}`}
              action={pictures.takes.length ? <span className="font-mono text-xs text-muted-foreground">{pictures.takes.length} made</span> : undefined}
            >
              {shownImage ? (
                <>
                  <img src={`/image/${shownImage.key}.jpg`} alt={`Image ${shownImage.take} for scene ${index + 1}`} className="aspect-video w-full rounded-lg bg-media object-contain" />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <p className="font-mono text-xs text-muted-foreground">
                      Image {shownImage.take} · {shownImage.model} · {day(shownImage.created)}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {shownImage.key === pictures.approved ? (
                        <Badge className={tone.success}>
                          <Check /> Approved
                        </Badge>
                      ) : (
                        <Button size="sm" disabled={busy || locked || unsaved} onClick={() => void approve(shownImage)}>
                          <Check /> Approve this image
                        </Button>
                      )}
                      <Button variant="outline" size="sm" disabled={busy || locked || unsaved} title="Skip the video step: the image itself is shown, slowly zooming in" onClick={() => void approve(shownImage, true)}>
                        <ImageIcon /> Use it without animating
                      </Button>
                    </div>
                  </div>
                  {!shownImage.same && <p className="mt-2 text-sm text-muted-foreground">Made from an earlier description: {shownImage.prompt}</p>}
                  {pictures.takes.length > 1 && (
                    <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-2">
                      {pictures.takes.map((take) => (
                        <li key={take.key}>
                          <button
                            type="button"
                            disabled={!take.exists}
                            aria-pressed={shownImage.key === take.key}
                            aria-label={`Show image ${take.take}`}
                            onClick={() => setImageKey(take.key)}
                            className={cn(
                              "relative w-full overflow-hidden rounded-md border outline-none hover:border-primary/70 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50",
                              shownImage.key === take.key && "border-primary",
                            )}
                          >
                            {take.exists ? <img src={`/image/${take.key}.jpg`} alt="" loading="lazy" className="aspect-video w-full bg-media object-cover" /> : <span className="grid aspect-video place-items-center bg-media text-xs text-media-foreground">File gone</span>}
                            {take.key === pictures.approved && <span className="absolute top-1 left-1 rounded bg-success px-1 text-[0.65rem] font-medium text-white">Approved</span>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {approvedFile ? "This scene has an approved image from earlier." : "No image yet. Check the description on the right, then make one."}
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-3 border-t pt-3">
                <Button variant={shownImage ? "outline" : "default"} disabled={busy || locked || !scene.visual.prompt?.trim()} onClick={() => void makeImages(false)}>
                  {job.running && mine && job.action === "images" ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
                  {pictures.takes.length ? "Make another image" : "Make an image"}
                </Button>
                <label className={cn("inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border bg-background px-3.5 text-sm font-medium hover:bg-muted", (busy || locked || unsaved || uploading) && "pointer-events-none opacity-50")}>
                  {uploading ? <LoaderCircle className="size-4 animate-spin" /> : <Upload className="size-4" />} Use my own image
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    disabled={busy || locked || unsaved || uploading}
                    onChange={(event) => {
                      void ownImage(event.target.files?.[0])
                      event.target.value = ""
                    }}
                  />
                </label>
                <p className="min-w-0 flex-1 basis-48 text-[0.82rem] text-muted-foreground">
                  {unsaved ? "Your changes are saved first. " : ""}One image takes about a minute and counts against Flow's daily allowance. Every image is kept. An
                  image you made yourself in Flow can be used instead.
                </p>
              </div>
              {approvedFile && !pictures.approved && (
                <p className="mt-3 flex items-center gap-2 text-sm text-success">
                  <Check className="size-4" /> Approved: your own image ({approvedFile.split("/").pop()}).
                </p>
              )}
            </Column>
          )}

          <Column
            icon={Film}
            title={`${imageFirst && kind === "ai" ? "Step 2 · Clip for scene" : "Scene"} ${index + 1}${preview && kind === "ai" ? " · " + takeLabel(preview) : ""}`}
            action={
              kind === "ai" && preview && inUse && preview.key !== inUse.key ? (
                <Button variant={compare ? "default" : "outline"} size="sm" aria-pressed={compare} onClick={() => setCompare(!compare)}>
                  <Columns2 /> Compare with the one in use
                </Button>
              ) : undefined
            }
          >
            {kind !== "ai" ? (
              <>
                <ScenePicture project={name} scene={scene} controls className="rounded-lg" />
                {scene.visual.design?.code && (
                  <p className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                    This scene is an animation. Watch it, ask for a change or approve it on the Scenes step.
                    <Button asChild size="sm">
                      <a href={`#make/${name}/scenes`}>Open the Scenes step</a>
                    </Button>
                  </p>
                )}
                <p className={cn("mt-3 text-sm text-muted-foreground", scene.visual.design?.code && "hidden")}>
                  This scene uses {kind === "file" ? "your own image or video" : "a designed scene"}, so there is no AI clip to make. To use an AI clip
                  instead, choose "Describe it" for this scene in the{" "}
                  <a href={`#storyboard/${name}/${scene.id}`} className="text-primary-soft underline underline-offset-2">
                    Storyboard
                  </a>
                  .
                </p>
              </>
            ) : preview ? (
              compare && inUse && preview.key !== inUse.key ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {[inUse, preview].map((take, at) => (
                    <figure key={take.key}>
                      <TakeVideo take={take} controls className="rounded-lg" />
                      <figcaption className="mt-1.5 text-sm text-muted-foreground">{at === 0 ? `In use · ${takeLabel(take)}` : takeLabel(take)}</figcaption>
                    </figure>
                  ))}
                </div>
              ) : (
                <TakeVideo take={preview} controls className="rounded-lg" />
              )
            ) : (
              <ScenePicture project={name} scene={scene} controls className="rounded-lg" />
            )}

            {kind === "ai" && preview && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0 font-mono text-xs text-muted-foreground">
                  {[preview.model, duration(preview.seconds), day(preview.created), preview.cost.usd ? `$${preview.cost.usd}` : "free"].filter(Boolean).join(" · ")}
                </p>
                {preview.key === made.in_use ? (
                  <Badge className={tone.success}>
                    <Check /> Used in the next build
                  </Badge>
                ) : preview.same && !edited ? (
                  <Button size="sm" disabled={busy || locked} onClick={() => void useTake(preview)}>
                    <Check /> Use this attempt
                  </Button>
                ) : (
                  <Badge className={tone.muted}>From an earlier description</Badge>
                )}
              </div>
            )}
            {kind === "ai" && preview && !preview.same && preview.prompt && (
              <p className="mt-3 rounded-lg border bg-panel px-3 py-2 text-sm">
                <span className="text-muted-foreground">It was made from: </span>
                {preview.prompt}
              </p>
            )}
          </Column>

          {kind === "ai" && (
            <Column icon={History} title="Attempts" action={<span className="font-mono text-xs text-muted-foreground">{takes.length}</span>}>
              {takes.length ? (
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
                  {takes.map((take) => (
                    <li key={take.key}>
                      <button
                        type="button"
                        disabled={!take.exists}
                        aria-pressed={preview?.key === take.key}
                        onClick={() => setPreviewKey(take.key)}
                        className={cn(
                          "w-full overflow-hidden rounded-lg border text-left outline-none hover:border-primary/70 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
                          preview?.key === take.key && "border-primary",
                        )}
                      >
                        {take.exists ? (
                          <TakeVideo take={take} />
                        ) : (
                          <span className="grid aspect-video place-items-center bg-media text-xs text-media-foreground">File no longer on this computer</span>
                        )}
                        <span className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-sm">
                          <span className="font-medium">{takeLabel(take)}</span>
                          {take.key === made.in_use ? (
                            <span className="text-xs text-success">In use</span>
                          ) : !take.same ? (
                            <span className="text-xs text-muted-foreground">Earlier</span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No clip has been made for this scene yet. Describe it on the right and press Generate.</p>
              )}
            </Column>
          )}

          {mine && (
            <Column icon={Hammer} title="Progress">
              <JobPanel job={job} name={name} estimate={details.estimate?.total} busy={busy} onApprove={() => void start(true)} />
            </Column>
          )}
        </div>

        <Column icon={SlidersHorizontal} title="Generate">
          {locked && (
            <p className="mb-4 flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
              <Lock className="size-4 shrink-0" /> Approved and locked. Unlock it in the Storyboard to change it.
            </p>
          )}
          <fieldset disabled={locked || kind !== "ai"} className={cn("m-0 min-w-0 space-y-4 border-0 p-0", (locked || kind !== "ai") && "opacity-60")}>
            <Field label="Description" htmlFor="studio-prompt" hint="What the viewer sees. No on-screen text or speech: the studio adds captions and voice itself.">
              <Textarea
                id="studio-prompt"
                className="min-h-32"
                value={scene.visual.prompt ?? ""}
                onChange={(event) => setScene(scene.id, { visual: { ...scene.visual, prompt: event.target.value } })}
              />
            </Field>
            {direction.length > 0 && (
              <div className="rounded-lg border bg-panel px-3 py-2.5 text-sm">
                <p className="mb-1 font-medium">Direction from the Storyboard (added to the description)</p>
                <ul className="space-y-0.5 text-muted-foreground">
                  {direction.map(([key, label]) => (
                    <li key={key}>
                      {label}: {scene.direction![key]}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </fieldset>

          {imageFirst && kind === "ai" && (draft.characters ?? []).some((person) => person.name.trim()) && (
            <fieldset disabled={locked} className="m-0 mt-4 min-w-0 border-0 border-t p-0 pt-4">
              <legend className="float-left mb-2 w-full text-sm font-medium">Who appears in this scene</legend>
              <div className="flex flex-wrap gap-2">
                {(draft.characters ?? [])
                  .filter((person) => person.name.trim())
                  .map((person) => {
                    const on = (scene.cast ?? []).includes(person.name)
                    return (
                      <label key={person.name} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border bg-panel/60 px-2.5 py-1.5 text-sm select-none", on && "border-primary bg-primary/10")}>
                        <input
                          type="checkbox"
                          className="accent-primary"
                          checked={on}
                          onChange={(event) => setScene(scene.id, { cast: event.target.checked ? [...(scene.cast ?? []), person.name] : (scene.cast ?? []).filter((item) => item !== person.name) })}
                        />
                        <span className="font-mono text-xs">{person.name}</span>
                      </label>
                    )
                  })}
              </div>
              <p className="mt-2 text-[0.82rem] text-muted-foreground">Mention them in the description the way they look ("the woman in the navy blazer"). Changing who appears makes a new image.</p>
            </fieldset>
          )}

          <dl className="mt-4 space-y-2 border-t pt-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Model</dt>
              <dd className="truncate font-mono text-xs">{state!.options.picture[provider]?.label ?? provider} · {draft.picture.model}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Clip length</dt>
              <dd className="font-mono text-xs">{made.seconds != null ? duration(made.seconds) : "~" + duration(seconds)} (follows the narration)</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">One new clip</dt>
              <dd className="font-mono text-xs">{cost}</dd>
            </div>
          </dl>
          <p className="mt-2 text-[0.82rem] text-muted-foreground">
            The model is the same for every scene of a video. Change it on the video's{" "}
            <a href={`#p/${name}/scenes`} className="text-primary-soft underline underline-offset-2">
              Scenes
            </a>{" "}
            tab.
          </p>

          {kind === "ai" && (
            <>
              <Button size="lg" className="mt-4 w-full" disabled={busy || locked || !scene.visual.prompt?.trim() || (imageFirst && !approvedFile)} onClick={() => void generate()}>
                {job.running && mine && job.action === "clips" ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
                {imageFirst ? (inUse && !edited ? "Make another clip from the image" : "Turn the approved image into a clip") : inUse && !edited ? "Generate another attempt" : "Generate clip"}
              </Button>
              <p className="mt-2 text-[0.82rem] text-muted-foreground">
                {imageFirst
                  ? approvedFile
                    ? "Google Flow animates the approved image; a clip takes a few minutes. "
                    : "Approve an image for this scene first (step 1). "
                  : paid
                    ? "You are shown the cost and asked to approve before anything is spent. "
                    : "The free test option draws a colour card instead of a real clip. "}
                Earlier attempts are kept, and any other scene that {imageFirst ? "has an approved image but" : "has"} no clip yet is made in the same run.
              </p>
              {edited && takes.length > 0 && (
                <p className="mt-3 flex items-start gap-2 text-[0.82rem] text-warning">
                  <TriangleAlert className="mt-0.5 size-3.5 shrink-0" /> The description has changed, so the next build needs a new clip for this scene.
                </p>
              )}
            </>
          )}
          {kind !== "ai" && (
            <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
              <Clapperboard className="mt-0.5 size-4 shrink-0" /> Nothing to generate for this scene.
            </p>
          )}
        </Column>
      </div>
    </>
  )
}
