import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react"
import { BookOpen, ChevronDown, SquarePlay, Clapperboard, DatabaseBackup, Film, FolderOpen, Home as HomeIcon, Images, LayoutPanelLeft, LoaderCircle, LogOut, type LucideIcon, Mic, Moon, Palette, PanelLeftClose, PanelLeftOpen, Play, Plus, Search, Send, Settings as SettingsIcon, Sun, TriangleAlert, Wand2, Workflow } from "lucide-react"

import { Skeleton } from "@/components/ui/skeleton"
import { Toaster } from "@/components/ui/sonner"
import { STUDIO } from "@/lib/api"
import { go, StudioProvider, useStudio, type Route } from "@/lib/studio"
import { useRemembered, useTheme, type Theme } from "@/lib/theme"
import { cn } from "@/lib/utils"
import { Dashboard } from "@/pages/Dashboard"

// Each page loads when it is first opened, so the first screen is quick.
const Brands = lazy(() => import("@/pages/Brands").then((module) => ({ default: module.Brands })))
const Editor = lazy(() => import("@/pages/Editor").then((module) => ({ default: module.Editor })))
const Exports = lazy(() => import("@/pages/Exports").then((module) => ({ default: module.Exports })))
const Guide = lazy(() => import("@/pages/Guide").then((module) => ({ default: module.Guide })))
const Samples = lazy(() => import("@/pages/Samples").then((module) => ({ default: module.Samples })))
const SceneStudio = lazy(() => import("@/pages/SceneStudio").then((module) => ({ default: module.SceneStudio })))
const Storyboard = lazy(() => import("@/pages/Storyboard").then((module) => ({ default: module.Storyboard })))
const VideoEditor = lazy(() => import("@/pages/VideoEditor").then((module) => ({ default: module.VideoEditor })))
const VoiceStudio = lazy(() => import("@/pages/VoiceStudio").then((module) => ({ default: module.VoiceStudio })))
const Automations = lazy(() => import("@/pages/Automations").then((module) => ({ default: module.Automations })))
const Backups = lazy(() => import("@/pages/Backups").then((module) => ({ default: module.Backups })))
const Make = lazy(() => import("@/pages/Make").then((module) => ({ default: module.Make })))
const MediaLibrary = lazy(() => import("@/pages/MediaLibrary").then((module) => ({ default: module.MediaLibrary })))
const Start = lazy(() => import("@/pages/Start").then((module) => ({ default: module.Start })))
const Projects = lazy(() => import("@/pages/Projects").then((module) => ({ default: module.Projects })))
const Settings = lazy(() => import("@/pages/Settings").then((module) => ({ default: module.Settings })))

interface NavItem {
  hash: string
  label: string
  icon: LucideIcon
}

/** The everyday path. The studios below it are for fine-tuning one part of a video. */
const WORK: NavItem[] = [
  { hash: "home", label: "Home", icon: HomeIcon },
  { hash: "make", label: "Make a video", icon: Wand2 },
  { hash: "projects", label: "Videos", icon: FolderOpen },
  { hash: "new", label: "New video", icon: Plus },
]
const STUDIOS: NavItem[] = [
  { hash: "storyboard", label: "Storyboard", icon: LayoutPanelLeft },
  { hash: "scene-studio", label: "Scene Studio", icon: Clapperboard },
  { hash: "voice-studio", label: "Voice Studio", icon: Mic },
  { hash: "video-editor", label: "Video Editor", icon: Film },
]
const LIBRARY: NavItem[] = [
  { hash: "exports", label: "Export Studio", icon: Send },
  { hash: "brands", label: "Brand Kits", icon: Palette },
]
const MANAGE: NavItem[] = [
  { hash: "media", label: "Media Library", icon: Images },
  { hash: "automations", label: "Automations", icon: Workflow },
  { hash: "backups", label: "Backups", icon: DatabaseBackup },
]
const SETTINGS: NavItem = { hash: "settings", label: "Settings", icon: SettingsIcon }
const GUIDE: NavItem = { hash: "guide", label: "User Guide", icon: BookOpen }
const SAMPLES: NavItem = { hash: "samples", label: "Samples", icon: SquarePlay }
const ALL = [...WORK, ...STUDIOS, ...LIBRARY, ...MANAGE, SAMPLES, GUIDE, SETTINGS]

const JOB_WORDS = { quick: "Making the whole video", styles: "Drawing styles for", mockup: "Making the mockup of", social: "Posting", build: "Building", animate: "Animating a scene of", footage: "Making footage for", clips: "Making clips for", images: "Making images for", characters: "Making characters for", voice: "Recording voice for", backup: "Backing up", "backup-check": "Checking the backup of", sync: "Saving to GitHub:", publish: "Publishing", verify: "Checking" }

/** Which menu line is lit for a page. */
function activeHash(route: Route): string {
  if (route.page === "editor") return route.name ? "projects" : "new"
  if (route.page === "start") return "new"
  if (route.page === "dashboard") return "home"
  return route.page
}

function Mark() {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-primary shadow-[0_2px_6px_rgb(239_133_47/.35)]">
      <Play className="size-4 translate-x-px fill-primary-foreground text-primary-foreground" />
    </span>
  )
}

function NavLink({ item, on, collapsed }: { item: NavItem; on: boolean; collapsed: boolean }) {
  return (
    <a
      href={"#" + item.hash}
      aria-current={on ? "page" : undefined}
      aria-label={collapsed ? item.label : undefined}
      title={collapsed ? item.label : undefined}
      onClick={(event) => {
        event.preventDefault()
        go(item.hash)
      }}
      className={cn(
        "relative flex h-10 items-center gap-3 rounded-xl px-3 text-[0.92rem] text-muted-foreground transition outline-none hover:bg-card/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
        collapsed && "justify-center px-0",
        on && "bg-card font-medium text-foreground shadow-card hover:bg-card",
      )}
    >
      <item.icon className={cn("size-[18px] shrink-0", on && "text-brand")} />
      {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
    </a>
  )
}

/**
 * A named part of the menu that folds away. It starts folded, so the menu shows the everyday path first,
 * and opens by itself when one of its pages is the one on screen. The choice is remembered.
 */
function Group({ label, items, active, collapsed }: { label: string; items: NavItem[]; active: string; collapsed: boolean }) {
  const [unfolded, setUnfolded] = useRemembered("studio-menu-" + label.toLowerCase(), false)
  const here = items.some((item) => item.hash === active)
  const open = unfolded || here || collapsed
  return (
    <div className="space-y-0.5">
      {collapsed ? (
        <div className="mx-auto my-2 h-px w-6 bg-border" aria-hidden="true" />
      ) : (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setUnfolded(!unfolded)}
          className="label-mono mt-5 mb-1 flex h-7 w-full items-center justify-between rounded-lg px-3 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {label}
          <ChevronDown className={cn("size-3.5 transition-transform", !open && "-rotate-90")} />
        </button>
      )}
      {open && items.map((item) => <NavLink key={item.hash} item={item} on={active === item.hash} collapsed={collapsed} />)}
    </div>
  )
}

/** Finds a video or a page by name. Ctrl+K puts the cursor here. */
function SearchBox() {
  const { state } = useStudio()
  const [text, setText] = useState("")
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(0)
  const box = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        box.current?.focus()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const results = useMemo(() => {
    const words = text.trim().toLowerCase()
    if (!words) return []
    const projects = (state?.projects ?? [])
      .filter((project) => (project.title + " " + project.name).toLowerCase().includes(words))
      .map((project) => ({ hash: "make/" + project.name, label: project.title, kind: "Video", icon: Film }))
    const pages = ALL.filter((item) => item.label.toLowerCase().includes(words)).map((item) => ({ ...item, kind: "Page" }))
    return [...projects, ...pages].slice(0, 8)
  }, [text, state])

  function choose(hash: string) {
    go(hash)
    setText("")
    setOpen(false)
    box.current?.blur()
  }

  const shown = open && text.trim() !== ""
  return (
    <div className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={box}
        type="search"
        role="combobox"
        aria-expanded={shown}
        aria-controls="search-results"
        aria-label="Search videos and pages"
        placeholder="Search videos and pages"
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          setCursor(0)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault()
            setCursor((at) => Math.min(at + 1, results.length - 1))
          } else if (event.key === "ArrowUp") {
            event.preventDefault()
            setCursor((at) => Math.max(at - 1, 0))
          } else if (event.key === "Enter" && results[cursor]) choose(results[cursor].hash)
          else if (event.key === "Escape") {
            setText("")
            box.current?.blur()
          }
        }}
        className="h-10 w-full rounded-full border bg-card/80 pr-16 pl-10 text-sm shadow-[0_1px_2px_rgb(0_0_0/.03)] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded-md border bg-card px-1.5 py-px font-mono text-[0.68rem] text-muted-foreground max-sm:hidden">
        Ctrl K
      </kbd>
      {shown && (
        <ul id="search-results" role="listbox" className="absolute top-12 right-0 left-0 z-50 overflow-hidden rounded-2xl bg-popover p-1.5 shadow-deep">
          {results.length === 0 && <li className="px-3 py-2.5 text-sm text-muted-foreground">Nothing matches "{text.trim()}".</li>}
          {results.map((result, index) => (
            <li key={result.hash} role="option" aria-selected={index === cursor}>
              <button
                type="button"
                // mousedown, not click: the click would arrive after the box loses focus and the list has gone.
                onMouseDown={(event) => {
                  event.preventDefault()
                  choose(result.hash)
                }}
                onMouseEnter={() => setCursor(index)}
                className={cn("flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm", index === cursor && "bg-muted")}
              >
                <result.icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">{result.label}</span>
                <span className="text-xs text-muted-foreground">{result.kind}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ThemeSwitch({ theme, setTheme }: { theme: Theme; setTheme: (theme: Theme) => void }) {
  return (
    <div role="group" aria-label="Appearance" className="flex shrink-0 rounded-full border bg-card/80 p-0.5">
      {(
        [
          ["light", Sun, "Light"],
          ["dark", Moon, "Dark"],
        ] as const
      ).map(([value, Icon, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={theme === value}
          aria-label={label + " appearance"}
          title={label}
          onClick={() => setTheme(value)}
          className={cn(
            "grid size-8 place-items-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
            theme === value && "bg-foreground text-background hover:text-background",
          )}
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>
  )
}

function Shell({ theme, setTheme }: { theme: Theme; setTheme: (theme: Theme) => void }) {
  const { state, error, route, job } = useStudio()
  const [collapsed, setCollapsed] = useRemembered("studio-menu-collapsed", false)
  const active = activeHash(route)
  const tester = state?.role === "tester"
  const studioJob = job.project === STUDIO
  const jobTitle = job.running && job.project ? (studioJob ? "" : state?.projects.find((p) => p.name === job.project)?.title || job.project) : null

  const running = job.running && job.project && job.action && (
    <a
      href={studioJob ? "#backups" : "#make/" + job.project}
      title={`${JOB_WORDS[job.action]} ${jobTitle}`}
      className="flex h-9 min-w-0 shrink-0 items-center gap-2 rounded-full bg-primary/12 px-3.5 text-sm font-medium text-primary-soft outline-none hover:bg-primary/18 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <LoaderCircle className="size-4 shrink-0 animate-spin text-primary-soft" />
      <span className="max-w-40 truncate max-md:hidden">
        {JOB_WORDS[job.action]} {jobTitle}
      </span>
    </a>
  )

  return (
    <div className={cn("min-h-screen side:grid", collapsed ? "side:grid-cols-[72px_minmax(0,1fr)]" : "side:grid-cols-[264px_minmax(0,1fr)]")}>
      {/* Wide screens: a fixed column on the left that can shrink to icons. */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r bg-sidebar side:flex">
        <a
          href="#home"
          className={cn("flex h-[76px] shrink-0 items-center gap-3 px-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50", collapsed && "justify-center px-0")}
          aria-label="Knobly Studio, home"
        >
          <Mark />
          {!collapsed && <span className="font-heading text-[1.05rem] font-semibold tracking-tight">Knobly Studio</span>}
        </a>
        <nav className="flex-1 overflow-y-auto px-3 pb-3" aria-label="Main">
          <div className="space-y-1 pt-2">
            {WORK.map((item) => (
              <NavLink key={item.hash} item={item} on={active === item.hash} collapsed={collapsed} />
            ))}
          </div>
          <Group label="Fine-tune" items={STUDIOS} active={active} collapsed={collapsed} />
          <Group label="Deliver" items={tester ? LIBRARY.filter((item) => item.hash !== "brands") : LIBRARY} active={active} collapsed={collapsed} />
          {!tester && <Group label="Manage" items={MANAGE} active={active} collapsed={collapsed} />}
        </nav>
        <div className="space-y-1 px-3 py-3">
          <NavLink item={SAMPLES} on={active === "samples"} collapsed={collapsed} />
          <NavLink item={GUIDE} on={active === "guide"} collapsed={collapsed} />
          {!tester && <NavLink item={SETTINGS} on={active === "settings"} collapsed={collapsed} />}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Show the menu names" : "Shrink the menu to icons"}
            title={collapsed ? "Show the menu names" : undefined}
            className={cn(
              "flex h-10 w-full items-center gap-3 rounded-xl px-3 text-[0.92rem] text-muted-foreground outline-none hover:bg-card/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
              collapsed && "justify-center px-0",
            )}
          >
            {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
            {!collapsed && "Collapse"}
          </button>
        </div>
      </aside>

      <div className="relative isolate min-w-0">
        <div className="page-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-[460px]" aria-hidden="true" />
        <header className="sticky top-0 z-30 border-b border-border/70 bg-background/70 backdrop-blur-xl">
          <div className="flex h-[68px] items-center gap-3 px-4 sm:px-6 side:px-10">
            <a href="#home" className="side:hidden" aria-label="Knobly Studio, home">
              <Mark />
            </a>
            <div className="flex min-w-0 flex-1 justify-end sm:justify-start">
              <SearchBox />
            </div>
            {running}
            {tester && <span className="shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground">Tester</span>}
            {state?.sharing && (
              <a href="/logout" className="shrink-0 rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
                <LogOut className="text-brand mr-1 inline size-4 align-[-3px]" />
                Sign out
              </a>
            )}
            <ThemeSwitch theme={theme} setTheme={setTheme} />
          </div>
          {/* Narrow screens: the pages in a row that scrolls sideways. */}
          <nav className="flex gap-1 overflow-x-auto border-t px-3 py-2 side:hidden" aria-label="Main">
            {[...WORK, ...STUDIOS, ...(tester ? LIBRARY.filter((item) => item.hash !== "brands") : LIBRARY), GUIDE, ...(tester ? [] : [SETTINGS])].map((item) => (
              <a
                key={item.hash}
                href={"#" + item.hash}
                aria-current={active === item.hash ? "page" : undefined}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm text-muted-foreground",
                  active === item.hash && "bg-card font-medium text-foreground shadow-card",
                )}
              >
                <item.icon className={cn("size-4", active === item.hash && "text-brand")} />
                {item.label}
              </a>
            ))}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-[1360px] px-4 py-7 sm:px-6 side:px-10 side:py-10">
          {error && (
            <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-destructive/50 bg-destructive/10 p-4">
              <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
              <p>{error}</p>
            </div>
          )}
          {state ? <Page route={route} /> : !error && <Loading />}
        </main>
        <footer className="mx-auto flex w-full max-w-[1360px] items-center gap-2.5 px-4 pb-6 text-[13px] text-muted-foreground sm:px-6 side:px-10">
          Powered by
          {/* The logo file has a white ground: on the dark theme it sits on a white chip so it looks as designed. */}
          <a href="https://knobly.com/" target="_blank" rel="noopener" className="rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <img src="/assets/knobly-consulting.png" width={200} height={83} alt="Knobly Consulting (opens knobly.com)" className="h-8 w-auto mix-blend-multiply transition-opacity hover:opacity-80 dark:mix-blend-normal dark:box-content dark:rounded-md dark:bg-white dark:px-1.5 dark:py-0.5" />
          </a>
        </footer>
      </div>
    </div>
  )
}

function Page({ route }: { route: Route }) {
  return (
    <Suspense fallback={<Loading />}>
      <PageContent route={route} />
    </Suspense>
  )
}

function PageContent({ route }: { route: Route }) {
  const tester = useStudio().state?.role === "tester"
  if (route.page === "editor") return <Editor key={route.name ?? "new"} name={route.name} openTab={route.tab} />
  if (route.page === "projects") return <Projects />
  if (route.page === "brands") return <Brands form={route.form} />
  if (route.page === "exports") return <Exports name={route.name} />
  if (route.page === "video-editor") return <VideoEditor name={route.name} />
  if (tester && ["settings", "media", "automations", "backups", "brands"].includes(route.page))
    return <p className="rounded-xl border bg-card p-6 text-muted-foreground">This page belongs to the studio's owner and is not open to testers.</p>
  if (route.page === "settings") return <Settings />
  if (route.page === "media") return <MediaLibrary />
  if (route.page === "automations") return <Automations />
  if (route.page === "backups") return <Backups />
  if (route.page === "storyboard") return <Storyboard name={route.name} scene={route.scene} />
  if (route.page === "scene-studio") return <SceneStudio name={route.name} scene={route.scene} />
  if (route.page === "voice-studio") return <VoiceStudio name={route.name} scene={route.scene} />
  if (route.page === "guide") return <Guide />
  if (route.page === "samples") return <Samples />
  if (route.page === "start") return <Start key={route.own ? "own" : "new"} own={route.own} />
  if (route.page === "make") return <Make name={route.name} step={route.scene} />
  return <Dashboard />
}

function Loading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-44 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  )
}

export default function App() {
  const { theme, setTheme } = useTheme()
  return (
    <StudioProvider>
      <Shell theme={theme} setTheme={setTheme} />
      <Toaster theme={theme} position="top-right" richColors closeButton />
    </StudioProvider>
  )
}
