import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { api, type BuiltTimeline, type Project, type ProjectDetails, type Scene, type SceneClips, type SceneImages, type SceneVoice } from "./api"
import { clean, designProblems, fromSaved } from "./project"
import { useStudio } from "./studio"

/** How long after the last change the video is saved by itself. */
const AUTOSAVE_MS = 1500
/** Changes closer together than this count as one step for Undo (typing a sentence is one step, not forty). */
const UNDO_GAP_MS = 900

/**
 * One saved video opened in a workspace (the guided path, Storyboard, Scene Studio, Voice Studio, Video Editor,
 * Export Studio): the project as it stands on screen, what has been made for each scene, saving and undo.
 *
 * Changes are saved by themselves shortly after the last one. A change that cannot be saved yet (a scene with no
 * narration, say) stays on screen and `problem` says why. The project page (pages/Editor.tsx) keeps its own copy of
 * this logic because it also handles a video that has never been saved.
 */
export function useProjectDraft(name: string) {
  const { state, job, finished, refresh } = useStudio()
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
  /** Why the latest change could not be saved by itself, in the owner's words; null when all is saved or saving. */
  const [problem, setProblem] = useState<string | null>(null)
  const [, setSteps] = useState(0)
  const past = useRef<Project[]>([])
  const future = useRef<Project[]>([])
  const lastStep = useRef(0)
  const latest = useRef<Project | null>(null)
  latest.current = draft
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
          setProblem(null)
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

  // A job ended: fetch what it made, but keep whatever is on screen.
  const seen = useRef(finished)
  useEffect(() => {
    if (finished !== seen.current) {
      seen.current = finished
      // Animating a scene changes the video's own file (the scene now points at its code), and so does a mockup made
      // from the owner's comments (the writer changed the script): read it afresh.
      void load(job.action === "animate" || job.action === "footage" || job.action === "mockup")
    }
  }, [finished, load])

  const unsaved = draft !== null && JSON.stringify(clean(draft, kitOf(draft))) !== baseline

  // Saving by itself, a moment after the last change. Not while a job is reading the video's files.
  useEffect(() => {
    if (!draft || !unsaved || saving || job.running) return
    const timer = window.setTimeout(async () => {
      const unfinished = designProblems(draft)
      if (unfinished.length) {
        setProblem(unfinished[0])
        return
      }
      const body = clean(draft, kitOf(draft))
      const result = await api.save(name, body, null)
      if (!result.ok) {
        setProblem(result.problems[0] ?? "This change could not be saved.")
        return
      }
      setProblem(null)
      // What was sent is now what is saved; anything typed since then is saved on the next round.
      setBaseline(JSON.stringify(body))
      void load(false)
    }, AUTOSAVE_MS)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, unsaved, saving, job.running, name])

  /** Notes the project as it was before a change, so Undo can go back to it. */
  function remember() {
    const now = Date.now()
    if (latest.current && now - lastStep.current > UNDO_GAP_MS) {
      past.current.push(latest.current)
      if (past.current.length > 100) past.current.shift()
      future.current = []
      setSteps((count) => count + 1)
    }
    lastStep.current = now
  }

  function travel(from: Project[], to: Project[]) {
    const project = from.pop()
    if (!project || !latest.current) return
    to.push(latest.current)
    lastStep.current = 0
    setDraft(project)
    setSteps((count) => count + 1)
  }

  /** Changes one scene, found by its id. */
  const setScene = useCallback((id: string, patch: Partial<Scene>) => {
    remember()
    setDraft((old) => old && { ...old, scenes: old.scenes.map((scene) => (scene.id === id ? { ...scene, ...patch } : scene)) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setScenes = useCallback((change: (scenes: Scene[]) => Scene[]) => {
    remember()
    setDraft((old) => old && { ...old, scenes: change(old.scenes) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Changes something about the video as a whole (voice settings, pronunciations…). */
  const setProject = useCallback((patch: Partial<Project>) => {
    remember()
    setDraft((old) => old && { ...old, ...patch })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Saves `project` now (what is on screen unless given). True when it was saved; problems are shown as a message. */
  async function save(project: Project | null = draft): Promise<boolean> {
    if (!project) return false
    const unfinished = designProblems(project)
    setSaving(true)
    const result = unfinished.length ? { ok: false as const, problems: unfinished } : await api.save(name, clean(project, kitOf(project)), null)
    setSaving(false)
    if (!result.ok) {
      setProblem(result.problems[0] ?? null)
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

  /** Puts a whole project in place of what is on screen (the Video Editor's own undo and redo). */
  const replace = useCallback((project: Project) => setDraft(project), [])
  const kit = draft ? kitOf(draft) : null

  return {
    details,
    draft,
    clips,
    voices,
    images,
    portraits,
    built,
    kit,
    replace,
    unsaved,
    saving,
    problem: unsaved ? problem : null,
    missing,
    setScene,
    setScenes,
    setProject,
    save,
    reload: () => load(false),
    /** Reads the video afresh after something outside this page changed its file (a new logo, say). */
    reopen: () => load(true),
    undo: past.current.length ? () => travel(past.current, future.current) : null,
    redo: future.current.length ? () => travel(future.current, past.current) : null,
  }
}
