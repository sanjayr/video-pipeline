import { useEffect, useMemo, useRef, useState } from "react"
import {
  BookOpen,
  Clapperboard,
  DatabaseBackup,
  ExternalLink,
  Film,
  FolderGit2,
  FolderOpen,
  Home as HomeIcon,
  Images,
  LayoutPanelLeft,
  LoaderCircle,
  Mic,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Plus,
  Search,
  Send,
  Settings as SettingsIcon,
  Sun,
  TriangleAlert,
  Workflow,
  type LucideIcon,
} from "lucide-react"

import { Skeleton } from "@/components/ui/skeleton"
import { Toaster } from "@/components/ui/sonner"
import { STUDIO } from "@/lib/api"
import { go, StudioProvider, useStudio, type Route } from "@/lib/studio"
import { useRemembered, useTheme, type Theme } from "@/lib/theme"
import { cn } from "@/lib/utils"
import { Brands } from "@/pages/Brands"
import { Dashboard } from "@/pages/Dashboard"
import { Editor } from "@/pages/Editor"
import { Exports } from "@/pages/Exports"
import { Guide } from "@/pages/Guide"
import { SceneStudio } from "@/pages/SceneStudio"
import { Storyboard } from "@/pages/Storyboard"
import { VideoEditor } from "@/pages/VideoEditor"
import { VoiceStudio } from "@/pages/VoiceStudio"
import { Automations } from "@/pages/Automations"
import { Backups } from "@/pages/Backups"
import { MediaLibrary } from "@/pages/MediaLibrary"
import { Projects } from "@/pages/Projects"
import { Settings } from "@/pages/Settings"

interface NavItem {
  hash: string
  label: string
  icon: LucideIcon
}

const WORK: NavItem[] = [
  { hash: "home", label: "Home", icon: HomeIcon },
  { hash: "projects", label: "Projects", icon: FolderOpen },
  { hash: "new", label: "Create Project", icon: Plus },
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
  { hash: "backups", label: "Backups & GitHub", icon: DatabaseBackup },
]
const SETTINGS: NavItem = { hash: "settings", label: "Settings", icon: SettingsIcon }
const GUIDE: NavItem = { hash: "guide", label: "User Guide", icon: BookOpen }
const ALL = [...WORK, ...STUDIOS, ...LIBRARY, ...MANAGE, GUIDE, SETTINGS]

const JOB_WORDS = { build: "Building", clips: "Making clips for", images: "Making images for", characters: "Making characters for", voice: "Recording voice for", backup: "Backing up", "backup-check": "Checking the backup of", sync: "Saving to GitHub:", publish: "Publishing", verify: "Checking" }

/** Which menu line is lit for a page. */
function activeHash(route: Route): string {
  if (route.page === "editor") return route.name ? "projects" : "new"
  if (route.page === "dashboard") return "home"
  return route.page
}

function Mark() {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary">
      <Play className="size-4 translate-x-px fill-primary-foreground text-primary-foreground" />
    </span>
  )
}

function NavLink({ item, on, collapsed, soon }: { item: NavItem; on: boolean; collapsed: boolean; soon?: boolean }) {
  return (
    <a
      href={"#" + item.hash}
      aria-current={on ? "page" : undefined}
      aria-label={collapsed ? item.label + (soon ? " (planned)" : "") : undefined}
      title={collapsed ? item.label + (soon ? " (planned)" : "") : undefined}
      onClick={(event) => {
        event.preventDefault()
        go(item.hash)
      }}
      className={cn(
        "relative flex h-9 items-center gap-3 rounded-lg px-2.5 text-sm font-medium text-muted-foreground transition outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
        collapsed && "justify-center px-0",
        on && "bg-muted text-foreground",
      )}
    >
      {on && <span className="absolute top-2 bottom-2 -left-3 w-[3px] rounded-r bg-primary" aria-hidden="true" />}
      <item.icon className={cn("size-[18px] shrink-0", on && "text-primary-soft")} />
      {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
      {!collapsed && soon && <span className="rounded border px-1.5 py-px text-[0.68rem] font-normal text-muted-foreground">Planned</span>}
    </a>
  )
}

function Group({ label, items, active, collapsed, soon }: { label: string; items: NavItem[]; active: string; collapsed: boolean; soon?: boolean }) {
  return (
    <div className="space-y-0.5">
      {collapsed ? (
        <div className="mx-auto my-2 h-px w-6 bg-border" aria-hidden="true" />
      ) : (
        <p className="px-2.5 pt-4 pb-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      )}
      {items.map((item) => (
        <NavLink key={item.hash} item={item} on={active === item.hash} collapsed={collapsed} soon={soon} />
      ))}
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
      .map((project) => ({ hash: "p/" + project.name, label: project.title, kind: "Video", icon: Film }))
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
    <div className="relative w-full max-w-sm">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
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
        className="h-9 w-full rounded-lg border bg-card pr-14 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded border bg-muted px-1.5 py-px font-mono text-[0.68rem] text-muted-foreground max-sm:hidden">
        Ctrl K
      </kbd>
      {shown && (
        <ul id="search-results" role="listbox" className="absolute top-11 right-0 left-0 z-50 overflow-hidden rounded-lg border bg-popover p-1 shadow-lg">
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
                className={cn("flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm", index === cursor && "bg-muted")}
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
    <div role="group" aria-label="Appearance" className="flex shrink-0 rounded-lg border bg-card p-0.5">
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
            "grid size-7 place-items-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
            theme === value && "bg-muted text-foreground",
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
  const repo = state?.repo
  const studioJob = job.project === STUDIO
  const jobTitle = job.running && job.project ? (studioJob ? "" : state?.projects.find((p) => p.name === job.project)?.title || job.project) : null
  const pageName = ALL.find((item) => item.hash === active)?.label ?? "Home"
  const videoTitle = "name" in route && route.name ? state?.projects.find((p) => p.name === route.name)?.title || "Project" : null
  const here = route.page === "editor" ? (videoTitle ?? pageName) : videoTitle ? `${pageName} · ${videoTitle}` : pageName

  const running = job.running && job.project && job.action && (
    <a
      href={studioJob ? "#backups" : "#p/" + job.project}
      title={`${JOB_WORDS[job.action]} ${jobTitle}`}
      className="flex h-9 min-w-0 shrink-0 items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 text-sm font-medium outline-none hover:bg-primary/15 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <LoaderCircle className="size-4 shrink-0 animate-spin text-primary-soft" />
      <span className="max-w-40 truncate max-md:hidden">
        {JOB_WORDS[job.action]} {jobTitle}
      </span>
    </a>
  )

  return (
    <div className={cn("min-h-screen side:grid", collapsed ? "side:grid-cols-[64px_minmax(0,1fr)]" : "side:grid-cols-[248px_minmax(0,1fr)]")}>
      {/* Wide screens: a fixed column on the left that can shrink to icons. */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r bg-sidebar side:flex">
        <a
          href="#home"
          className={cn("flex h-14 shrink-0 items-center gap-2.5 border-b px-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50", collapsed && "justify-center px-0")}
          aria-label="Knobly Studio, home"
        >
          <Mark />
          {!collapsed && <span className="font-heading text-[1.02rem] font-bold tracking-tight">Knobly Studio</span>}
        </a>
        <nav className="flex-1 overflow-y-auto px-3 pb-3" aria-label="Main">
          <div className={cn("space-y-0.5", collapsed ? "pt-3" : "pt-3")}>
            {WORK.map((item) => (
              <NavLink key={item.hash} item={item} on={active === item.hash} collapsed={collapsed} />
            ))}
          </div>
          <Group label="Studios" items={STUDIOS} active={active} collapsed={collapsed} />
          <Group label="Deliver" items={LIBRARY} active={active} collapsed={collapsed} />
          <Group label="Manage" items={MANAGE} active={active} collapsed={collapsed} />
        </nav>
        <div className="space-y-0.5 border-t px-3 py-3">
          <NavLink item={GUIDE} on={active === "guide"} collapsed={collapsed} />
          <NavLink item={SETTINGS} on={active === "settings"} collapsed={collapsed} />
          {repo && (
            <a
              href={repo}
              target="_blank"
              rel="noopener"
              title={collapsed ? "Repository on GitHub" : undefined}
              aria-label={collapsed ? "Repository on GitHub" : undefined}
              className={cn(
                "flex h-9 items-center gap-3 rounded-lg px-2.5 text-sm font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                collapsed && "justify-center px-0",
              )}
            >
              <FolderGit2 className="size-[18px] shrink-0" />
              {!collapsed && <span className="flex-1">Repository</span>}
              {!collapsed && <ExternalLink className="size-3.5 opacity-60" />}
            </a>
          )}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Show the menu names" : "Shrink the menu to icons"}
            title={collapsed ? "Show the menu names" : undefined}
            className={cn(
              "flex h-9 w-full items-center gap-3 rounded-lg px-2.5 text-sm font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
              collapsed && "justify-center px-0",
            )}
          >
            {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
            {!collapsed && "Collapse"}
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6 side:px-8">
            <a href="#home" className="side:hidden" aria-label="Knobly Studio, home">
              <Mark />
            </a>
            <p className="min-w-0 shrink truncate font-medium max-sm:hidden" aria-hidden="true">
              {here}
            </p>
            <div className="flex min-w-0 flex-1 justify-end sm:justify-center">
              <SearchBox />
            </div>
            {running}
            <ThemeSwitch theme={theme} setTheme={setTheme} />
          </div>
          {/* Narrow screens: the pages in a row that scrolls sideways. */}
          <nav className="flex gap-1 overflow-x-auto border-t px-3 py-2 side:hidden" aria-label="Main">
            {[...WORK, ...STUDIOS, ...LIBRARY, GUIDE, SETTINGS].map((item) => (
              <a
                key={item.hash}
                href={"#" + item.hash}
                aria-current={active === item.hash ? "page" : undefined}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground",
                  active === item.hash && "bg-muted text-foreground",
                )}
              >
                <item.icon className={cn("size-4", active === item.hash && "text-primary-soft")} />
                {item.label}
              </a>
            ))}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 side:px-8 side:py-7">
          {error && (
            <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-destructive/50 bg-destructive/10 p-4">
              <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
              <p>{error}</p>
            </div>
          )}
          {state ? <Page route={route} /> : !error && <Loading />}
        </main>
      </div>
    </div>
  )
}

function Page({ route }: { route: Route }) {
  if (route.page === "editor") return <Editor key={route.name ?? "new"} name={route.name} openTab={route.tab} />
  if (route.page === "projects") return <Projects />
  if (route.page === "brands") return <Brands form={route.form} />
  if (route.page === "exports") return <Exports name={route.name} />
  if (route.page === "video-editor") return <VideoEditor name={route.name} />
  if (route.page === "settings") return <Settings />
  if (route.page === "media") return <MediaLibrary />
  if (route.page === "automations") return <Automations />
  if (route.page === "backups") return <Backups />
  if (route.page === "storyboard") return <Storyboard name={route.name} scene={route.scene} />
  if (route.page === "scene-studio") return <SceneStudio name={route.name} scene={route.scene} />
  if (route.page === "voice-studio") return <VoiceStudio name={route.name} scene={route.scene} />
  if (route.page === "guide") return <Guide />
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
