import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"

import { api, type AppState, type Job, type JobAction } from "./api"

export type Route =
  | { page: "dashboard" | "projects" | "settings" | "media" | "automations" | "backups" }
  /** Export Studio: every published version, or one video's files when a name follows (#exports/<name>). */
  | { page: "exports"; name: string | null }
  /** `tab` is the part after the name in #p/<name>/<tab>; the project page decides whether it is one of its tabs. */
  | { page: "editor"; name: string | null; tab?: string }
  /** `form` is null for the list, `{ id: null }` for a new kit and `{ id }` to edit one. */
  | { page: "brands"; form: { id: string | null } | null }

  /** A workspace over one video's scenes: #storyboard/<name>/<scene> and #scene-studio/<name>/<scene>. Without a name it asks which video. */
  | { page: Workspace; name: string | null; scene?: string }
  | { page: "guide" }
  | { page: "samples" }
  | { page: "start"; own?: boolean }
  /** The guided path: #make/<name>/<step>. Without a name it lists the videos to carry on with. */
  | { page: "make"; name: string | null; scene?: string }

/** The workspaces that open one video's scenes: #<workspace>/<name>/<scene>. */
export type Workspace = "storyboard" | "scene-studio" | "voice-studio" | "video-editor"

function parse(hash: string): Route {
  const value = decodeURIComponent(hash.replace(/^#/, ""))
  const [first, second, third] = value.split("/")
  if (first === "storyboard" || first === "scene-studio" || first === "voice-studio" || first === "video-editor")
    return { page: first, name: second || null, scene: third }
  if (first === "exports") return { page: "exports", name: second || null }
  if (first === "make") return { page: "make", name: second || null, scene: third }
  if (value === "new") return { page: "start" }
  if (value === "new/script") return { page: "start", own: true }
  if (value === "new/blank") return { page: "editor", name: null }
  if (value === "guide") return { page: "guide" }
  if (value === "samples") return { page: "samples" }
  if (value.startsWith("p/") && value.length > 2) {
    const [name, tab] = value.slice(2).split("/")
    return { page: "editor", name, tab }
  }
  if (value === "brands") return { page: "brands", form: null }
  if (value === "brands/new") return { page: "brands", form: { id: null } }
  if (value.startsWith("brands/edit/") && value.length > 12) return { page: "brands", form: { id: value.slice(12) } }
  if (value === "projects" || value === "settings" || value === "media" || value === "automations" || value === "backups") return { page: value }
  return { page: "dashboard" }
}

export function go(hash: string) {
  if (window.location.hash.replace(/^#/, "") === hash) window.dispatchEvent(new HashChangeEvent("hashchange"))
  else window.location.hash = hash
  window.scrollTo({ top: 0 })
}

interface Studio {
  state: AppState | null
  error: string | null
  job: Job
  /** Goes up by one each time a job ends, so open pages can reload their files. */
  finished: number
  route: Route
  refresh: () => Promise<void>
  watch: (project: string, action: JobAction) => void
}

const IDLE: Job = { running: false, project: null, action: null, log: [], status: "idle", message: "" }
const Context = createContext<Studio | null>(null)

export function StudioProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [job, setJob] = useState<Job>(IDLE)
  const [finished, setFinished] = useState(0)
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash))
  const polling = useRef(false)

  const refresh = useCallback(async () => {
    try {
      const next = await api.state()
      setState(next)
      setError(null)
      // While a job runs, the once-a-second poll owns the job; do not let an older answer overwrite it.
      if (!polling.current) setJob(next.job)
    } catch {
      setError("Cannot reach the studio. Make sure the Knobly Studio window is still open, then reload this page.")
    }
  }, [])

  useEffect(() => {
    const changed = () => setRoute(parse(window.location.hash))
    window.addEventListener("hashchange", changed)
    return () => window.removeEventListener("hashchange", changed)
  }, [])

  // Fresh numbers whenever the page changes (not when only a project's tab does).
  const place = "name" in route ? route.page + "/" + route.name : window.location.hash
  useEffect(() => {
    void refresh()
  }, [refresh, place])

  useEffect(() => {
    if (!job.running) return
    polling.current = true
    const timer = window.setInterval(async () => {
      if (document.hidden) return // the job keeps running; the page catches up when the tab is back
      try {
        const next = await api.job()
        setJob(next)
      } catch {
        /* the next tick tries again */
      }
    }, 1000)
    return () => {
      window.clearInterval(timer)
      polling.current = false
    }
  }, [job.running])

  const wasRunning = useRef(false)
  useEffect(() => {
    if (wasRunning.current && !job.running) {
      setFinished((count) => count + 1)
      void refresh()
      // Tell the owner in the tab, if they have gone to another one: the title says what happened until they come back.
      if (document.hidden) {
        const base = "Knobly Studio"
        document.title = job.status === "done" ? `Done · ${base}` : `Needs you · ${base}`
        const back = () => {
          document.title = base
          window.removeEventListener("focus", back)
        }
        window.addEventListener("focus", back)
      }
    }
    wasRunning.current = job.running
  }, [job.running, job.status, refresh])

  const watch = useCallback((project: string, action: JobAction) => {
    setJob({ running: true, project, action, log: [], status: "running", message: "" })
  }, [])

  return (
    <Context.Provider value={{ state, error, job, finished, route, refresh, watch }}>{children}</Context.Provider>
  )
}

export function useStudio(): Studio {
  const studio = useContext(Context)
  if (!studio) throw new Error("useStudio must be used inside StudioProvider")
  return studio
}
