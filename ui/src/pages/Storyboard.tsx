import { useState } from "react"
import { ArrowDown, ArrowUp, Camera, Clapperboard, Copy, GripVertical, ListVideo, Lock, LockOpen, Mic, Music, Plus, Trash2 } from "lucide-react"

import { Field, NumberInput } from "@/components/fields"
import { SceneVisual } from "@/components/SceneVisual"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Column, PickProject, pictureKind, SceneList, sceneLength, ScenePicture, WorkspaceHeader, WorkspaceLoading, WorkspaceMissing } from "@/components/workspace"
import { DIRECTION_FIELDS, type Scene } from "@/lib/api"
import { useProjectDraft } from "@/lib/draft"
import { blankScene, nextId, spokenSeconds } from "@/lib/project"
import { useStudio } from "@/lib/studio"
import { cn } from "@/lib/utils"

export function Storyboard({ name, scene }: { name: string | null; scene?: string }) {
  if (!name)
    return <PickProject page="storyboard" title="Storyboard" hint="Plan a video scene by scene: order, picture, direction, narration and approval." />
  return <Board key={name} name={name} wanted={scene} />
}

function Board({ name, wanted }: { name: string; wanted?: string }) {
  const { job } = useStudio()
  const { details, draft, clips, unsaved, saving, problem, undo, redo, missing, setScene, setScenes, save } = useProjectDraft(name)
  const [dragged, setDragged] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)

  if (missing) return <WorkspaceMissing message={missing} />
  if (!draft || !details) return <WorkspaceLoading />

  const scenes = draft.scenes
  const index = Math.max(0, scenes.findIndex((item) => item.id === wanted))
  const scene = scenes[index]
  const locked = Boolean(scene.approved)
  const kind = pictureKind(scene)
  const approved = scenes.filter((item) => item.approved).length
  const select = (id: string) => {
    window.location.hash = `storyboard/${name}/${id}`
  }

  function move(id: string, to: number) {
    setScenes((old) => {
      const from = old.findIndex((item) => item.id === id)
      if (from < 0 || to < 0 || to >= old.length || from === to) return old
      const next = [...old]
      next.splice(to, 0, ...next.splice(from, 1))
      return next
    })
  }

  function add() {
    const fresh = blankScene(scenes)
    setScenes((old) => [...old, fresh])
    select(fresh.id)
  }

  function duplicate() {
    // The copy is a new scene: it gets its own id and starts unapproved, on its first take.
    const copy: Scene = { ...structuredClone(scene), id: nextId(scenes) }
    delete copy.approved
    delete copy.picture_take
    setScenes((old) => {
      const next = [...old]
      next.splice(index + 1, 0, copy)
      return next
    })
    select(copy.id)
  }

  function remove() {
    const filled = scene.narration.trim() || scene.visual.prompt?.trim() || scene.visual.file || scene.visual.design
    if (filled && !window.confirm(`Delete scene ${index + 1}? It is removed when you press Save.`)) return
    const neighbour = scenes[index + 1] ?? scenes[index - 1]
    setScenes((old) => old.filter((item) => item.id !== scene.id))
    select(neighbour.id)
  }

  return (
    <>
      <WorkspaceHeader
        page="storyboard"
        title="Storyboard"
        name={name}
        projectTitle={draft.title}
        unsaved={unsaved}
        saving={saving} problem={problem} undo={undo} redo={redo}
        busy={saving || job.running}
        onSave={() => void save()}
      >
        <Button variant="outline" asChild>
          <a href={`#scene-studio/${name}/${scene.id}`}>
            <Clapperboard /> Scene Studio
          </a>
        </Button>
      </WorkspaceHeader>

      <div className="grid items-start gap-4 wide:grid-cols-[300px_minmax(0,1fr)_320px]">
        <Column
          icon={ListVideo}
          title="Scenes"
          action={
            <span className="font-mono text-xs text-muted-foreground">
              {approved}/{scenes.length} approved
            </span>
          }
        >
          <SceneList
            project={name}
            scenes={scenes}
            clips={clips}
            selected={scene.id}
            onSelect={select}
            rowProps={(item) => ({
              draggable: true,
              onDragStart: (event) => {
                setDragged(item.id)
                event.dataTransfer.effectAllowed = "move"
              },
              onDragOver: (event) => {
                if (!dragged) return
                event.preventDefault()
                setOver(item.id)
              },
              onDragEnd: () => {
                setDragged(null)
                setOver(null)
              },
              onDrop: (event) => {
                event.preventDefault()
                if (dragged)
                  move(
                    dragged,
                    scenes.findIndex((s) => s.id === item.id),
                  )
                setDragged(null)
                setOver(null)
              },
              className: cn(dragged === item.id && "opacity-50", over === item.id && dragged !== item.id && "border-primary"),
            })}
            extra={(item, at) =>
              item.id === scene.id ? (
                <span className="flex shrink-0 flex-col">
                  <button type="button" aria-label="Move this scene up" disabled={at === 0} onClick={() => move(item.id, at - 1)} className="rounded p-0.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-30">
                    <ArrowUp className="size-3.5" />
                  </button>
                  <button type="button" aria-label="Move this scene down" disabled={at === scenes.length - 1} onClick={() => move(item.id, at + 1)} className="rounded p-0.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-30">
                    <ArrowDown className="size-3.5" />
                  </button>
                </span>
              ) : (
                <GripVertical className="size-4 shrink-0 text-muted-foreground/50" aria-hidden="true" />
              )
            }
          />
          <Button variant="outline" className="mt-3 w-full" onClick={add}>
            <Plus /> Add scene
          </Button>
          <p className="mt-3 text-[0.82rem] text-muted-foreground">Drag a scene to move it, or use the arrows. Scenes play top to bottom.</p>
        </Column>

        <Column
          icon={Camera}
          title={`Scene ${index + 1}`}
          action={<span className="font-mono text-xs text-muted-foreground">{sceneLength(scene, clips[scene.id])}</span>}
        >
          <ScenePicture project={name} scene={scene} clipKey={clips[scene.id]?.in_use} controls className="mb-4 rounded-lg" />
          {locked && (
            <p className="mb-4 flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
              <Lock className="size-4 shrink-0" /> Approved and locked. Unlock it on the right to make changes.
            </p>
          )}
          <fieldset disabled={locked} className={cn("m-0 min-w-0 space-y-5 border-0 p-0", locked && "opacity-70")}>
            <SceneVisual
              key={scene.id}
              index={index}
              visual={scene.visual}
              narration={scene.narration}
              language={draft.language}
              project={name}
              onChange={(visual) => setScene(scene.id, { visual })}
            />
            <div>
              <h3 className="text-sm font-semibold">Direction</h3>
              <p className="mt-0.5 mb-3 text-[0.82rem] text-muted-foreground">
                {kind === "ai"
                  ? "Optional. Whatever you fill in is added to the description sent to the AI video model, so changing it makes a new clip."
                  : kind === "file"
                    ? "This scene uses your own file, so direction is kept as a note only."
                    : "This scene is a designed scene, so direction is kept as a note only."}
              </p>
              <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
                {DIRECTION_FIELDS.map(([key, label, example]) => (
                  <Field key={key} label={label} htmlFor={`direction-${key}`} className={key === "characters" ? "sm:col-span-2" : undefined}>
                    <Input
                      id={`direction-${key}`}
                      value={scene.direction?.[key] ?? ""}
                      placeholder={example}
                      onChange={(event) => setScene(scene.id, { direction: { ...scene.direction, [key]: event.target.value } })}
                    />
                  </Field>
                ))}
              </div>
            </div>
          </fieldset>
        </Column>

        <div className="grid min-w-0 gap-4 md:grid-cols-2 wide:grid-cols-1">
          <Column icon={Mic} title="Voiceover">
            <fieldset disabled={locked} className={cn("m-0 min-w-0 space-y-4 border-0 p-0", locked && "opacity-70")}>
              <Field
                label="Narration"
                htmlFor="board-narration"
                hint={`${scene.narration.trim().length} characters · about ${spokenSeconds(scene.narration)} seconds to say`}
              >
                <Textarea id="board-narration" className="min-h-28" value={scene.narration} onChange={(event) => setScene(scene.id, { narration: event.target.value })} />
              </Field>
              <Field label="Shortest length (seconds)" htmlFor="board-min" hint="The scene lasts as long as its narration. Set this to hold it longer; 0 for no minimum.">
                <NumberInput id="board-min" min={0} max={60} step={0.5} value={scene.min_duration ?? 0} onChange={(value) => setScene(scene.id, { min_duration: value || undefined })} />
              </Field>
              <Field label="Production notes" htmlFor="board-notes" hint="For you and your team. Never sent to a voice or video service.">
                <Textarea id="board-notes" className="min-h-20" value={scene.notes ?? ""} onChange={(event) => setScene(scene.id, { notes: event.target.value })} />
              </Field>
            </fieldset>
          </Column>

          <Column icon={Lock} title="Scene">
            <div className="space-y-2">
              <Button variant={locked ? "outline" : "default"} className="w-full" onClick={() => setScene(scene.id, { approved: !locked })}>
                {locked ? <LockOpen /> : <Lock />} {locked ? "Unlock scene" : "Approve and lock"}
              </Button>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Button variant="outline" onClick={duplicate}>
                  <Copy /> Duplicate
                </Button>
                <Button variant="outline" disabled={scenes.length === 1 || locked} className="hover:text-destructive" onClick={remove}>
                  <Trash2 /> Delete
                </Button>
              </div>
            </div>
            <p className="mt-4 flex items-start gap-2 border-t pt-4 text-[0.82rem] text-muted-foreground">
              <Music className="mt-0.5 size-3.5 shrink-0" />
              <span>
                {draft.music?.file ? "One music track plays under the whole video." : "No background music is set."} Music is chosen for the whole video on its{" "}
                <a href={`#p/${name}/finish`} className="text-primary-soft underline underline-offset-2">
                  Captions &amp; branding
                </a>{" "}
                tab. Sound effects per scene are not available yet.
              </span>
            </p>
          </Column>
        </div>
      </div>
    </>
  )
}
