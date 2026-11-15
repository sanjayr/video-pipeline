import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { api, type BuiltTimeline, type Project, type ProjectDetails, type Scene, type SceneClips, type SceneImages, type SceneVoice } from "./api"
import { clean, designProblems, fromSaved } from "./project"
import { useStudio } from "./studio"

/**
 * One saved video opened in a workspace (Storyboard, Scene Studio): the project as typed in now,
 * what has been built for each scene, and saving. The project page (pages/Editor.tsx) keeps its own copy
 * of this logic because it also handles a video that has never been saved.
 */
export function useProjectDraft(name: string) {
  const { state, finished, refresh } = useStudio()
  const [details, setDetails] = useState<ProjectDetails | null>(null)
  const [draft, setDraft] = useState<Project | null>(null)
  const [clips, setClips] = useState<Record<string, SceneClips>>({})
  const [voices, setVoices] = useState<Record<string, SceneVoice>>({})
  const [built, setBuilt] = useState<BuiltTimeline | null>(null)
  const [images, setImages] = useState<Record<string, SceneImages>>({})
  /** Each saved character's portrait in the cache, or null while Google Flow has not made it. */
  const [portraits, setPortraits] = useState<Record<string, string | null>>({})
  const [baseline, setBaseline] = useState("")
  const [missing, setMissing] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const brands = state?.brands ?? []
  const kitOf = (project: Project) => brands.find((brand) => brand.id === project.brand_kit) ?? null

  const load = useCallback(
    async (resetForm: boolean) => {
      try {
        const [loaded, made, said, laid, drawn, people] = await Promise.all([
          api.project(name),
          api.scenes(name),
          api.voice(name),
          api.timeline(name),
          api.images(name),
          api.characters(name),
        ])
        setPortraits(Object.fromEntries(people.characters.map((person) => [person.name, person.portrait])))
        setImages(drawn.scenes)
        setBuilt(laid)
        setDetails(loaded)
        setClips(made.scenes)
        setVoices(said)
        if (resetForm) {
          const project = fromSaved(loaded.project)
          setDraft(project)
          setBaseline(JSON.stringify(clean(project, kitOf(project))))
        }
      } catch (error) {
        if (resetForm) setMissing((error as Error).message || "This video could not be opened.")
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [name],
  )

  useEffect(() => {
    void load(true)
  }, [load])

  // A job ended: fetch what it made, but keep whatever is typed in.
  const seen = useRef(finished)
  useEffect(() => {
    if (finished !== seen.current) {
      seen.current = finished
      void load(false)
    }
  }, [finished, load])

  const unsaved = draft !== null && JSON.stringify(clean(draft, kitOf(draft))) !== baseline

  /** Changes one scene, found by its id. */
  const setScene = useCallback((id: string, patch: Partial<Scene>) => {
    setDraft((old) => old && { ...old, scenes: old.scenes.map((scene) => (scene.id === id ? { ...scene, ...patch } : scene)) })
  }, [])

  const setScenes = useCallback((change: (scenes: Scene[]) => Scene[]) => {
    setDraft((old) => old && { ...old, scenes: change(old.scenes) })
  }, [])

  /** Saves `project` (the draft unless given). True when it was saved; problems are shown as a message. */
  async function save(project: Project | null = draft): Promise<boolean> {
    if (!project) return false
    const unfinished = designProblems(project)
    setSaving(true)
    const result = unfinished.length ? { ok: false as const, problems: unfinished } : await api.save(name, clean(project, kitOf(project)), null)
    setSaving(false)
    if (!result.ok) {
      toast.error(result.problems.length === 1 ? result.problems[0] : `${result.problems.length} things need fixing`, {
        description: result.problems.length === 1 ? undefined : result.problems.join(" · "),
        duration: 9000,
      })
      return false
    }
    await load(true)
    void refresh()
    return true
  }

  /** Changes something about the video as a whole (voice settings, pronunciations…). */
  const setProject = useCallback((patch: Partial<Project>) => {
    setDraft((old) => old && { ...old, ...patch })
  }, [])

  /** Puts a whole project in place of the draft (undo and redo). */
  const replace = useCallback((project: Project) => setDraft(project), [])
  const kit = draft ? kitOf(draft) : null

  return { details, draft, clips, voices, images, portraits, built, kit, replace, unsaved, saving, missing, setScene, setScenes, setProject, save, reload: () => load(false) }
}
