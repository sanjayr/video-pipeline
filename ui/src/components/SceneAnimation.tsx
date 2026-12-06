import { useEffect, useRef, useState } from "react"
import { Check, ChevronLeft, ChevronRight, Clapperboard, ImagePlus, LoaderCircle, Lock, LockOpen, PencilLine, RotateCcw, Sparkles, Trash2, TriangleAlert, Upload, Wand2, X } from "lucide-react"

import { Field, Pick } from "@/components/fields"
import { tone } from "@/components/shared"
import { Badge } from "@/components/ui/badge"
import { ConfirmRun } from "@/components/ConfirmRun"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { api, type Job, type Project, type Scene } from "@/lib/api"
import { spokenSeconds } from "@/lib/project"
import { cn } from "@/lib/utils"

type Maker = "claude" | "flow" | "veo"
/** What a scene's picture comes from: one of the makers, or a clip the owner made elsewhere and uploaded. */
type From = Maker | "own"
const MAKERS: [Maker, string][] = [
  ["claude", "Animation, written by the studio"],
  ["flow", "Footage from Google Flow"],
  ["veo", "Footage from Google Veo"],
]
const NAMES = { claude: "Knobly Studio", flow: "Google Flow", veo: "Google Veo", own: "Your own clip" }
const isPicture = (file?: string) => /\.(png|jpe?g|webp)$/i.test(file ?? "")

/** The colours of the film itself; the same in the light and the dark theme, as a strip of film would be. */

/** The row of sprocket holes along one edge of a frame: one fixed colour, so they show in the dark theme too. */
function Holes() {
  return (
    <div className="flex h-[18px] items-center justify-around px-1.5" aria-hidden="true">
      {Array.from({ length: 7 }, (_, at) => (
        <span key={at} className="h-[9px] w-[13px] rounded-[2.5px] bg-muted" />
      ))}
    </div>
  )
}

/**
 * The Scenes step, laid out as a roll of film: every scene is a frame on the strip, side by side in order, and
 * the frame that is picked opens below to be made, watched, corrected and approved. Each scene's picture is
 * made by the one maker chosen for the video: Claude Code writes an animation; Google Flow and Google Veo make
 * footage in the owner's own signed-in Chrome. Only a video whose every scene is final is published.
 */
export function SceneAnimation({
  name,
  project,
  job,
  busy,
  stamp,
  onAnimate,
  onFootage,
  onMaker,
  onFinal,
  onOwn,
  footage: footageAllowed,
  looks,
  minutes,
  onBackdrop,
}: {
  name: string
  project: Project
  job: Job
  busy: boolean
  /** Changes whenever a job ends, so a redrawn preview is fetched afresh. */
  stamp: number
  onAnimate: (scene: string, note: string) => void
  onFootage: (scene: string, maker: "flow" | "veo", prompt: string) => void
  /** The one choice for the whole video: what makes every scene's picture. */
  onMaker: (maker: Maker) => void
  onFinal: (id: string, final: boolean) => void
  /** False for a tester: footage from Google Flow or Veo is made in the owner's own Chrome. */
  footage: boolean
  /** About how many minutes one animated scene takes (for the confirm dialogs). */
  minutes: number
  /** The styles a film can have ([id, plain name, what it is like]), to show the chosen one by name. */
  looks: [string, string, string][]
  /** A picture to fill the frame behind one scene's animation; null takes it away. */
  onBackdrop: (scene: string, file: File | null) => Promise<void>
  /** The owner's own clip for a scene (several files fill the scenes after it too); null takes it off again. */
  onOwn: (scene: string, files: File[] | null, back?: string) => Promise<void>
}) {
  const scenes = project.scenes.filter((scene) => scene.visual.design)
  const [tall, setTall] = useState(false)
  /** The frame that is open below the strip. */
  const [picked, setPicked] = useState<string | null>(() => (scenes.find((scene) => !scene.final) ?? scenes[0])?.id ?? null)
  /** Whether the "ask for a change" box is open, and what has been typed in it. */
  const [changing, setChanging] = useState(false)
  const [note, setNote] = useState("")
  /** The scene the running job is working on (or "all"). */
  const [working, setWorking] = useState<string | null>(null)
  /** What each footage scene should show, as typed here and not yet sent. */
  const [prompts, setPrompts] = useState<Record<string, string>>({})
  const strip = useRef<HTMLDivElement>(null)
  /** The scene an own clip is being added to right now. */
  const [adding, setAdding] = useState<string | null>(null)
  /**
   * How far along each animated scene's small clip is. A studio set up from the repository has none of them and
   * draws them one by one, most of a minute each: until one is there its frame says so, never a broken picture.
   */
  const [drawn, setDrawn] = useState<Record<string, Record<string, { clip: string; still: boolean }>>>({})
  /** The animation techniques the studio chose for each scene, by name. */
  const [techniques, setTechniques] = useState<Record<string, string[]>>({})
  const drawing = Object.values(drawn).some((shapes) => Object.values(shapes).some((shape) => shape.clip === "drawing"))
  useEffect(() => {
    let live = true
    const ask = () =>
      api
        .previews(name, tall)
        .then((answer) => {
          if (!live) return
          setDrawn(answer.scenes ?? {})
          setTechniques(answer.techniques ?? {})
        })
        .catch(() => undefined)
    void ask()
    const again = drawing ? window.setInterval(() => !document.hidden && void ask(), 6000) : undefined
    return () => {
      live = false
      window.clearInterval(again)
    }
  }, [name, stamp, tall, drawing])

  const makerOf = (scene: Scene): From => (scene.made_with === "flow" || scene.made_with === "veo" || scene.made_with === "own" ? scene.made_with : "claude")
  const clipOf = (scene: Scene) => (makerOf(scene) === "claude" ? scene.visual.design?.code : scene.visual.file)
  /** The video's one maker is read from the scenes that are not the owner's own clips. */
  const videoMaker: Maker = scenes.map(makerOf).find((maker): maker is Maker => maker !== "own") ?? "claude"
  const waiting = scenes.filter((scene) => makerOf(scene) === "claude" && !scene.visual.design?.code)
  /** Animated scenes that are not final: they can be written again from nothing, in the look now chosen. */
  const redoable = scenes.filter((scene) => makerOf(scene) === "claude" && scene.visual.design?.code && !scene.final)
  const animating = job.running && job.project === name && (job.action === "animate" || job.action === "footage")
  const logged = /^(?:animate|footage)\s+(s\d+)/.exec([...job.log].reverse().find((line) => /^(animate|footage)\s+s\d+/.test(line)) ?? "")?.[1]
  const current = animating ? (logged ?? working) : null
  /** Scenes being written together in one sitting (named in the job's log), until each is ready to watch. */
  const sitting = /in one sitting: (.+)$/.exec([...job.log].reverse().find((line) => line.includes("in one sitting: ")) ?? "")?.[1].split(", ") ?? []
  const liveOf = (scene: Scene) =>
    animating &&
    (current === scene.id ||
      (sitting.includes(scene.id) && !job.log.some((line) => new RegExp(`^animate\\s+${scene.id}\\s+ready to watch`).test(line))) ||
      (current === "all" && makerOf(scene) === "claude" && !clipOf(scene)) ||
      (current === "redo" && redoable.includes(scene) && !logged))
  /** What is known about an animated scene's clip in one shape; nothing yet, or footage, counts as there. */
  const drawnOf = (scene: Scene, shape: "wide" | "tall") => (makerOf(scene) === "claude" ? drawn[scene.id]?.[shape] : undefined) ?? { clip: "ready", still: true }
  const hasTall = project.formats.some((format) => format !== "16x9" && format !== "1x1")
  /** A still picture of a scene's clip: shown in the film strip and before the player starts. */
  const posterOf = (scene: Scene, shape: "wide" | "tall") => `/poster/${name}/${scene.id}-${makerOf(scene) === "claude" ? shape : "footage"}.jpg?v=${stamp}`
  const sourceOf = (scene: Scene, shape: "wide" | "tall") =>
    makerOf(scene) === "claude"
      ? `/film/${name}/${scene.id}-${shape}.mp4?v=${stamp}`
      : `/asset/${name}/${(scene.visual.file ?? "").replace(/^assets\//, "")}?v=${stamp}`

  const scene = scenes.find((item) => item.id === picked) ?? scenes[0]
  const at = scene ? scenes.indexOf(scene) : -1

  // The frame that is open is always in view on the strip.
  useEffect(() => {
    strip.current?.querySelector<HTMLElement>(`[data-frame="${scene?.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" })
  }, [scene?.id])

  const open = (id: string) => {
    setPicked(id)
    setChanging(false)
    setNote("")
  }
  const [confirmRun, setConfirmRun] = useState<"all" | "redo" | null>(null)
  const start = (id: string, words: string) => {
    setWorking(id)
    setChanging(false)
    setNote("")
    onAnimate(id, words)
  }
  if (!scene) return null

  const from = makerOf(scene)
  const own = from === "own"
  /** What makes this scene when it is not the owner's own clip. */
  const maker: Maker = from === "own" ? videoMaker : from
  const footage = from !== "claude"
  const picture = own && isPicture(scene.visual.file)
  const addOwn = async (files: File[]) => {
    setAdding(scene.id)
    await onOwn(scene.id, files)
    setAdding(null)
  }
  /** The quiet way in for a clip made elsewhere; shown on every scene that is not final. */
  const ownButton = (label: string) => (
    <Button variant="ghost" disabled={busy || adding !== null} asChild>
      <label className={cn("cursor-pointer", (busy || adding !== null) && "pointer-events-none opacity-50")}>
        {adding === scene.id ? <LoaderCircle className="animate-spin" /> : <Upload />} {adding === scene.id ? "Adding…" : label}
        <input
          type="file"
          multiple
          className="sr-only"
          accept=".mp4,.mov,.webm,.mkv,.png,.jpg,.jpeg,.webp"
          disabled={busy || adding !== null}
          onChange={(event) => {
            const files = Array.from(event.target.files ?? [])
            event.target.value = ""
            if (files.length) void addOwn(files)
          }}
        />
      </label>
    </Button>
  )
  const clip = clipOf(scene)
  const live = liveOf(scene)
  const shown = drawnOf(scene, tall ? "tall" : "wide")
  const number = project.scenes.indexOf(scene) + 1
  const words = prompts[scene.id] ?? scene.plan?.prompt ?? scene.visual.prompt ?? ""
  const finals = scenes.filter((item) => item.final).length

  return (
    <>
      <ConfirmRun
        open={confirmRun !== null}
        onOpenChange={(open) => !open && setConfirmRun(null)}
        title={confirmRun === "redo" ? `Write ${redoable.length} scenes again?` : `Animate ${waiting.length} scenes?`}
        minutes={(confirmRun === "redo" ? redoable.length : waiting.length) * minutes}
        action={confirmRun === "redo" ? "Write them again" : "Animate them"}
        onConfirm={() => {
          const which = confirmRun
          setConfirmRun(null)
          if (which) start(which, "")
        }}
      >
        {confirmRun === "redo"
          ? "The animation of these scenes that are not final is written again from nothing, in the chosen style. The earlier versions are kept. "
          : "The studio writes an animation for each scene that has none yet. "}
      </ConfirmRun>
      <div className="mb-5 flex flex-wrap items-end gap-4 rounded-xl border bg-card p-4">
        <div className="w-72 max-w-full">
          <Field label="Make this video's scenes with" htmlFor="scene-maker">
            <Pick id="scene-maker" value={videoMaker} disabled={busy} onChange={(value) => onMaker(value as Maker)} options={footageAllowed ? MAKERS : MAKERS.filter(([maker]) => maker === "claude" || maker === videoMaker)} />
          </Field>
        </div>
        {videoMaker === "claude" && (
          <p className="w-full text-sm">
            <span className="text-muted-foreground">Style: </span>
            <span className="font-medium">{looks.find(([look]) => look === project.look)?.[1] ?? "not chosen yet"}</span>{" "}
            <a href={`#make/${name}/style`} className="text-primary-soft underline underline-offset-2">Change style</a>
          </p>
        )}
        <p className="min-w-0 flex-1 basis-72 text-sm text-muted-foreground">
          {videoMaker === "claude"
            ? (looks.find(([look]) => look === project.look)?.[2] ?? "The studio writes an animation for each scene.") + " Each scene takes a few minutes."
            : `${NAMES[videoMaker]} makes footage for each scene in Flow's own Chrome window. Keep that window open while a scene is being made.`}
        </p>
        {waiting.length > 1 && (
          <Button variant="outline" disabled={busy} onClick={() => setConfirmRun("all")}>
            <Sparkles /> Animate all {waiting.length} remaining
          </Button>
        )}
        {videoMaker === "claude" && project.look && redoable.length > 1 && (
          <Button variant="outline" disabled={busy} onClick={() => setConfirmRun("redo")}>
            <RotateCcw /> Redo {redoable.length} scenes in this look
          </Button>
        )}
      </div>

      {/* The roll: every scene a frame, side by side, with the film's edge markings above and sprocket holes along both edges. */}
      <div className="rounded-xl bg-media p-0 shadow-sm">
        <div className="flex items-center justify-between px-4 pt-2 font-mono text-[10px] tracking-[0.25em] text-primary-soft uppercase" aria-hidden="true">
          <span>Scenes</span>
          <span>
            {finals} of {scenes.length} final
          </span>
        </div>
        <div ref={strip} role="listbox" aria-label="Scenes, in order" aria-orientation="horizontal" className="flex overflow-x-auto pb-2 [scrollbar-color:var(--border)_transparent]">
          {scenes.map((item, index) => {
            const made = Boolean(clipOf(item))
            const chosen = item.id === scene.id
            return (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={chosen}
                data-frame={item.id}
                onClick={() => open(item.id)}
                className="group w-60 shrink-0 bg-media text-left outline-none first:pl-1.5 last:pr-1.5 sm:w-64"
              >
                <Holes />
                <div className="px-1.5">
                  <div
                    className={cn(
                      "relative grid aspect-video place-items-center overflow-hidden rounded-[3px] bg-black ring-2 ring-transparent transition group-focus-visible:ring-ring",
                      chosen && "ring-primary",
                    )}
                  >
                    {made && drawnOf(item, "wide").still ? (
                      <img key={`${item.id}-${makerOf(item)}-${stamp}-${drawnOf(item, "wide").clip}`} alt="" loading="lazy" src={posterOf(item, "wide")} className="size-full object-cover" />
                    ) : made ? (
                      <span className="flex flex-col items-center gap-1.5 px-3 text-center text-xs text-white/55" title={drawnOf(item, "wide").clip === "drawing" ? undefined : drawnOf(item, "wide").clip}>
                        {drawnOf(item, "wide").clip === "drawing" ? <LoaderCircle className="size-5 animate-spin" /> : <TriangleAlert className="size-5" />}
                        {drawnOf(item, "wide").clip === "drawing" ? "Drawing the picture…" : "Picture could not be drawn"}
                      </span>
                    ) : (
                      <span className="flex flex-col items-center gap-1.5 text-xs text-white/55">
                        {liveOf(item) ? <LoaderCircle className="size-5 animate-spin" /> : <Clapperboard className="size-5" />}
                        {liveOf(item) ? "Being made…" : "Not made yet"}
                      </span>
                    )}
                    {made && liveOf(item) && (
                      <span className="absolute inset-0 grid place-items-center bg-black/55 text-xs text-white">
                        <LoaderCircle className="size-5 animate-spin" />
                      </span>
                    )}
                    {item.final && (
                      <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-success text-white" title="Final">
                        <Lock className="size-3.5" />
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-baseline gap-2 px-2.5 pt-1 font-mono text-[11px] text-primary-soft">
                  <span className="font-semibold">{String(index + 1).padStart(2, "0")}</span>
                  <span className="min-w-0 flex-1 truncate font-sans text-xs text-white/80">{item.plan?.title || item.narration}</span>
                  <span className="opacity-80">{Math.round(spokenSeconds(item.narration))}s</span>
                </div>
                <Holes />
              </button>
            )
          })}
        </div>
      </div>

      {/* The frame that is open. */}
      <section aria-label={`Scene ${number}`} className={cn("mt-5 overflow-hidden rounded-xl border bg-card lg:grid lg:grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)]", scene.final && "border-success/50")}>
        <div className={cn("grid place-items-center bg-media", tall && !footage ? "h-[30rem]" : "aspect-video")}>
          {clip && picture ? (
            <img alt="" src={sourceOf(scene, "wide")} className="size-full object-contain" />
          ) : clip && shown.clip !== "ready" ? (
            <div className="relative grid size-full place-items-center">
              {shown.still && <img alt="" src={posterOf(scene, tall ? "tall" : "wide")} className="absolute inset-0 size-full object-contain opacity-40" />}
              <span className="relative flex max-w-md flex-col items-center gap-2 px-6 py-16 text-center text-sm text-media-foreground">
                {shown.clip === "drawing" ? <LoaderCircle className="size-8 animate-spin opacity-80" /> : <TriangleAlert className="size-8 opacity-80" />}
                {shown.clip === "drawing"
                  ? "This scene's clip is being drawn on this computer, one scene at a time. It plays here by itself when it is ready."
                  : `This scene's clip could not be drawn. ${shown.clip}`}
              </span>
            </div>
          ) : clip ? (
            <video
              key={`${scene.id}-${from}-${scene.visual.file ?? ""}-${tall}-${stamp}-${shown.clip}`}
              controls
              loop
              muted
              playsInline
              preload="metadata"
              poster={posterOf(scene, tall ? "tall" : "wide")}
              src={sourceOf(scene, tall ? "tall" : "wide")}
              className={tall && !footage ? "h-[30rem]" : "size-full object-contain"}
            />
          ) : (
            <span className="flex flex-col items-center gap-2 px-6 py-16 text-center text-sm text-media-foreground">
              {live ? <LoaderCircle className="size-8 animate-spin opacity-80" /> : <Clapperboard className="size-8 opacity-60" />}
              {live ? `${NAMES[maker]} is making this scene…` : "Nothing made yet. Until then this scene shows its plain text layout."}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted-foreground">
                Scene {number} of {project.scenes.length}
              </p>
              <h2 className="mt-0.5 font-heading text-lg font-semibold">{scene.plan?.title || `Scene ${number}`}</h2>
            </div>
            {scene.final && (
              <Badge className={tone.success}>
                <Lock /> Final
              </Badge>
            )}
            {hasTall && !footage && clip && (
              <div className="flex rounded-lg border p-0.5 text-sm" role="group" aria-label="Which shape to watch">
                {(
                  [
                    [false, "Wide"],
                    [true, "Tall"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={tall === value}
                    onClick={() => setTall(value)}
                    className={cn("rounded-md px-2.5 py-0.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50", tall === value && "bg-primary/15 font-medium")}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{scene.narration}</p>

          {live && clip && (
            <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" /> {NAMES[maker]} is making this scene again…
            </p>
          )}

          {own && !scene.final && (
            <p className="text-sm text-muted-foreground">
              Your own {picture ? "picture" : "clip"}. Its sound is not used: the narration is the scene's sound. If it is shorter than the narration, its last
              moment is held.
            </p>
          )}

          {footage && !own && !scene.final && (
            <Field
              label="What the footage shows"
              htmlFor={`footage-${scene.id}`}
              hint={maker === "veo" ? "Veo makes clips of 8 seconds; a longer scene holds its last moment." : "Flow makes the clip as long as the scene, up to 15 seconds."}
            >
              <Textarea id={`footage-${scene.id}`} className="min-h-28 text-sm" value={words} onChange={(event) => setPrompts((old) => ({ ...old, [scene.id]: event.target.value }))} />
            </Field>
          )}

          {changing ? (
            <div className="space-y-2">
              <Textarea
                autoFocus
                aria-label={`What to change in scene ${number}`}
                className="min-h-24"
                value={note}
                placeholder="Make the phone bigger and show the alert sooner. Use the word 'salary' instead of 'savings'."
                onChange={(event) => setNote(event.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy || !note.trim()} onClick={() => start(scene.id, note)}>
                  <Sparkles /> Change the scene
                </Button>
                <Button variant="ghost" onClick={() => setChanging(false)}>
                  <X /> Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {scene.final ? (
                <Button variant="outline" disabled={busy} onClick={() => onFinal(scene.id, false)}>
                  <LockOpen /> Reopen to change it
                </Button>
              ) : own ? (
                <>
                  <Button disabled={busy || adding !== null} onClick={() => onFinal(scene.id, true)}>
                    <Check /> Approve as final
                  </Button>
                  {ownButton("Replace it")}
                  <Button variant="ghost" disabled={busy || adding !== null} onClick={() => void onOwn(scene.id, null, videoMaker === "claude" ? "" : videoMaker)}>
                    <Trash2 /> Remove my clip
                  </Button>
                </>
              ) : footage ? (
                <>
                  <Button
                    variant={clip ? "outline" : "default"}
                    disabled={busy || !words.trim()}
                    onClick={() => {
                      setWorking(scene.id)
                      onFootage(scene.id, maker as "flow" | "veo", words)
                    }}
                  >
                    <Sparkles /> {clip ? "Make it again" : `Make with ${NAMES[maker]}`}
                  </Button>
                  {clip && (
                    <Button disabled={busy} onClick={() => onFinal(scene.id, true)}>
                      <Check /> Approve as final
                    </Button>
                  )}
                  {ownButton("Use my own clip")}
                </>
              ) : !clip ? (
                <>
                  <Button disabled={busy} onClick={() => start(scene.id, "")}>
                    <Sparkles /> Animate this scene
                  </Button>
                  {ownButton("Use my own clip")}
                </>
              ) : (
                <>
                  <Button disabled={busy} onClick={() => onFinal(scene.id, true)}>
                    <Check /> Approve as final
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      setNote("")
                      setChanging(true)
                    }}
                  >
                    <PencilLine /> Ask for a change
                  </Button>
                  <Button variant="ghost" disabled={busy} title="Write this scene again from nothing, in the look chosen above" onClick={() => start(scene.id, "")}>
                    <RotateCcw /> Redo
                  </Button>
                  {ownButton("Use my own clip")}
                </>
              )}
            </div>
          )}

          {!footage && (techniques[scene.id]?.length ?? 0) > 0 && (
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <Wand2 className="mt-0.5 size-4 shrink-0 text-brand" />
              <span>
                {clip ? "How this scene is drawn: " : "The studio will draw it with: "}
                <span className="text-foreground">{techniques[scene.id].join(", ")}</span>
              </span>
            </p>
          )}

          {!footage && !scene.final && !changing && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-dashed p-2.5">
              {scene.visual.backdrop ? (
                <img src={`/asset/${name}/${scene.visual.backdrop.replace(/^assets\//, "")}`} alt="" className="h-12 w-20 rounded object-cover" />
              ) : (
                <ImagePlus className="size-5 shrink-0 text-muted-foreground" />
              )}
              <p className="min-w-0 flex-1 basis-40 text-sm text-muted-foreground">
                {scene.visual.backdrop ? "Background picture. Redo the scene to see it used." : "A photograph behind this scene makes it look filmed, not drawn."}
              </p>
              <Button variant="outline" size="sm" disabled={busy || adding !== null} asChild>
                <label className={cn("cursor-pointer", (busy || adding !== null) && "pointer-events-none opacity-50")}>
                  {scene.visual.backdrop ? "Replace" : "Add a picture"}
                  <input
                    type="file"
                    className="sr-only"
                    accept=".png,.jpg,.jpeg,.webp"
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      event.target.value = ""
                      if (file) void onBackdrop(scene.id, file)
                    }}
                  />
                </label>
              </Button>
              {scene.visual.backdrop && (
                <Button variant="ghost" size="sm" disabled={busy} onClick={() => void onBackdrop(scene.id, null)}>
                  <Trash2 /> Remove
                </Button>
              )}
            </div>
          )}

          {!scene.final && !changing && (
            <p className="text-xs text-muted-foreground">
              A clip made in another tool can be used for this scene. Choose several files to fill this scene and the ones after it, in file-name order.
            </p>
          )}

          <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3">
            <Button variant="ghost" size="sm" disabled={at <= 0} onClick={() => open(scenes[at - 1].id)}>
              <ChevronLeft /> Previous scene
            </Button>
            <Button variant="ghost" size="sm" disabled={at >= scenes.length - 1} onClick={() => open(scenes[at + 1].id)}>
              Next scene <ChevronRight />
            </Button>
          </div>
        </div>
      </section>
    </>
  )
}
