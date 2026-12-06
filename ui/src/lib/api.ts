import type { ScenePlan, ScriptPlan } from "./script"
// The contract with pipeline/web.py. Nothing here changes what the back end receives.

export type Status = "Draft" | "Built" | "Released"
/** "clips" is Scene Studio's run (up to and including the pictures); "voice" is Voice Studio's (the voice lines only). Neither makes finished files. */
/** "backup", "backup-check" and (in old history only) "sync" are about the whole studio, not one video: their job's project is STUDIO. */
export type JobAction = "social" | "build" | "quick" | "animate" | "styles" | "mockup" | "footage" | "clips" | "images" | "characters" | "voice" | "publish" | "verify" | "backup" | "backup-check" | "sync"
export const STUDIO = "studio"

export interface ProjectSummary {
  name: string
  title: string
  language: string
  version: number
  formats: number
  /** The shapes the video is made in, such as "16x9" and "9x16". Its preview picture is the wide one when there is one. */
  shapes?: string[]
  duration: number | null
  scenes: number
  status: Status
  modified: number
  /** The one thing this video is waiting for, and the step of the guided path it belongs to. */
  next: { text: string; step: string }
  /** Put away: kept whole, but off the lists of videos being worked on. */
  archived?: boolean
}

export interface ReleaseAsset {
  name: string
  bytes: number
  format?: string
  variant?: string
}

export interface Release {
  title: string
  version: number
  language: string
  released: string
  url: string
  tag: string
  assets: ReleaseAsset[]
}

export interface ProviderOption {
  label: string
  models: string[]
}

/** One social platform: whether the studio can post to it, as whom, and which keys are still missing. */
export interface SocialAccount {
  id: string
  name: string
  connected: boolean
  account: string | null
  missing: string[]
  /** Connected by signing in on the platform's page (YouTube, LinkedIn) rather than by a pasted token. */
  signs_in: boolean
  /** The day a sign-in runs out, when it does. */
  expires: string | null
}
/** A post made from a video. */
export interface SocialPostRecord {
  platform: string
  url: string
  id: string
  file: string
  title: string
  privacy?: string
  posted: string
}

/** The phone review link: whether it is on, this video's address on it, and whether this computer is on a network. */
export interface ReviewLink {
  on: boolean
  link: string | null
  network: boolean
}

export interface Job {
  running: boolean
  project: string | null
  action: JobAction | null
  log: string[]
  status: "idle" | "running" | "done" | "stopped" | "failed"
  message: string
  code?: number
  /** When the job started, in seconds since 1970 (0 when nothing has run). */
  began?: number
}

/** Sharing with testers, as the owner's Settings page sees it. Never holds a password. */
export interface Sharing {
  on: boolean
  /** The web address for testers, once the tunnel has given one. */
  link: string | null
  /** Why there is no link: "missing" when the tunnel tool is not installed, otherwise words to show. */
  problem: string | null
  tool: boolean
  videos: number
  used: Record<string, number>
  limits: { claude: number; animate: number }
}

export interface AppState {
  /** Who is signed in. A tester has a limited studio: only testers' videos, nothing of the owner's set-up. */
  role: "owner" | "tester"
  /** True while the studio is shared: everyone signs in, and Sign out is offered. */
  sharing: boolean
  projects: ProjectSummary[]
  /** Videos put away: kept whole, shown only in the Videos page's Archived group. */
  archived: ProjectSummary[]
  /** Videos deleted on the website. Their folders are kept in trash/ and can be put back. */
  deleted: { id: string; title: string; deleted: number }[]
  releases: Release[]
  integrations: { sarvam: boolean; fal: boolean; github: boolean; flow: boolean }
  repo: string
  unpushed: boolean
  storage: { cache: number; free: number; total: number }
  backup: string[]
  options: {
    languages: Record<string, string>
    formats: string[]
    voice: Record<string, ProviderOption>
    picture: Record<string, ProviderOption>
    prices: { sarvam: Record<string, number>; fal: Record<string, number> }
    /** AI video options that make each clip from an image the owner approves first (Google Flow). */
    needs_still: string[]
    /** How a build lays out a timeline: frames per second, the pause after each voice line, and default lengths. */
    timing: { fps: number; voice_pad: number; end_card_seconds: number; opening_seconds: number; music_db: number }
    /** The music the studio can make by itself: [style, name]. */
    music_styles: [string, string][]
    /** The looks a film's animated scenes can have: [look, name, what it is like]. */
    looks: [string, string, string][]
    /** About how many minutes one animated scene takes, from the writer and review settings. */
    scene_minutes: number
    /** Pixel size of each format, as [width, height]. */
    sizes: Record<string, [number, number]> & { whatsapp_short_side: number }
    /** Smaller versions a format can also be made in: id -> [label, shorter side in pixels]. */
    versions: Record<string, [string, number]>
    /** The built-in voice's speakers for each language it can speak; empty when it is not installed on this computer. */
    builtin_voices: Record<string, string[]>
    /** ElevenLabs: voice names, which of them are women, the steadiness control [lowest, highest, default] and the price of each model. */
    elevenlabs: { voices: string[]; women: string[]; stability: [number, number, number]; usd_per_1000_chars: Record<string, number> }
    /** The first names of the Sarvam speakers that are women. */
    sarvam_women: string[]
    /** Sarvam speaker names for each voice model. */
    speakers: Record<string, string[]>
    /** Sarvam voice controls: [lowest, highest, Sarvam's default]. */
    controls: Record<"pace" | "temperature", [number, number, number]>
    mix_names?: Record<string, string>
  }
  brands: BrandKit[]
  /** Pronunciations shared by every video: written form to spoken form. */
  dictionary: Record<string, string>
  job: Job
}

export interface Provider {
  provider: string
  model: string
  params?: Record<string, unknown>
}

export type DesignTemplate = "title" | "bullets" | "stat" | "screenshot"

/**
 * A designed scene: a short animated clip the studio draws itself from a template and a few words.
 * Each template uses only its own fields: title (headline, subline), bullets (heading, items),
 * stat (value, label, note), screenshot (image as a path in the project such as assets/media-1a2b.png, caption).
 */
export interface Design {
  template: DesignTemplate
  headline?: string
  subline?: string
  heading?: string
  items?: string[]
  value?: string
  label?: string
  note?: string
  image?: string
  caption?: string
  /** The scene's own animation, written by Claude Code: its file in the project, such as film/s01.tsx. */
  code?: string
}

export interface Scene {
  id: string
  narration: string
  /** Words for an AI or test clip, the owner's own file, or a designed scene; the words may sit beside either of the others. */
  /** `still` is the approved image an AI clip is made from, when the AI video option works that way (Google Flow). */
  visual: { prompt?: string; file?: string; design?: Design; still?: string; backdrop?: string }
  min_duration?: number
  /** Names of the video's characters who appear in this scene. */
  cast?: string[]
  /** Which recording of the voice line to use. Raising it records the line again; older takes are kept. */
  voice_take?: number
  /** The exact words to give the voice for this line, instead of the narration with the pronunciation dictionary applied. */
  tts_text?: string
  /** Which take of the AI clip to use. Raising it makes a new clip; older takes are kept. */
  picture_take?: number
  /** Storyboard direction. The studio adds the filled-in lines to the description sent to the AI video model. */
  direction?: Direction
  /** Production notes, for people only. */
  notes?: string
  /** The script's notes for this scene: purpose, shot, generation prompt, sound, transition. For people only. */
  plan?: ScenePlan
  /** What makes the scene's picture: Claude Code's animation (the default), footage from Google Flow or Veo, or the owner's own uploaded clip. */
  made_with?: "claude" | "flow" | "veo" | "own"
  /** The owner has watched this scene's animation and approved it as final. */
  final?: boolean
  /** Approved in the Storyboard: the scene is locked against edits until it is unlocked. */
  approved?: boolean
  [extra: string]: unknown
}

export const DIRECTION_FIELDS = [
  ["camera", "Camera angle", "Eye level, medium shot"],
  ["movement", "Camera movement", "Slow push in"],
  ["lighting", "Lighting", "Soft morning light"],
  ["environment", "Environment", "Small office in Bengaluru"],
  ["characters", "People", "Two colleagues in their thirties"],
] as const
export type Direction = Partial<Record<(typeof DIRECTION_FIELDS)[number][0], string>>

/** One clip that was made for a scene. */
export interface SceneTake {
  key: string
  provider: string
  model?: string
  prompt?: string
  take?: number
  seconds: number
  created: string
  cost: Money
  /** False when the clip's file is no longer in the cache on this computer. */
  exists: boolean
  /** True when it was made from the scene's description as saved now, so it can be chosen again without a new clip. */
  same?: boolean
}

/** One recording that was made of a scene's voice line. */
export interface VoiceTake {
  key: string
  provider: string
  model: string
  params: Record<string, unknown>
  text: string
  take: number
  /** The language it was recorded in (missing on recordings made before the history kept it). */
  language?: string
  seconds: number
  created: string
  cost: Money
  exists: boolean
  /** True when it was recorded with the words and voice settings as saved now, so it can be chosen again for free. */
  same: boolean
}

/** The voice of one scene of the saved video. */
export interface SceneVoice {
  /** The exact words the voice is given: the narration with pronunciations applied, or the scene's own spoken text. */
  spoken: string
  /** The take the next build will reuse, or null when the line has to be recorded. */
  in_use: string | null
  takes: VoiceTake[]
}

/** One still image that was made for a scene, to be approved before it becomes a clip. */
export interface ImageTake {
  key: string
  model: string
  prompt: string
  take: number
  created: string
  exists: boolean
  /** True when it was made from the scene's description as saved now. */
  same: boolean
}

/** The still images of one scene of the saved video. */
export interface SceneImages {
  takes: ImageTake[]
  /** The image the scene's clip is made from, when it is one of the takes. */
  approved: string | null
  /** The approved image's file in the project, if any. */
  still?: string
}

/** One file in the Media Library. */
export interface Asset {
  id: string
  /** final video, scene clip, scene image, voice line, thumbnail, caption file, character, or a file the owner added. */
  type: "final" | "clip" | "image" | "voice" | "thumbnail" | "captions" | "character" | "own"
  kind: "video" | "image" | "audio" | "text"
  project: string
  title: string
  language: string
  version: number
  name: string
  url: string
  bytes: number
  created: string
  sha256?: string
  /** The description an image or clip was made from, the words of a voice line, or a thumbnail's headline. */
  prompt?: string
  model?: string
  provider?: string
  take?: number
  scene?: string
  seconds?: number
  format?: string
  variant?: string
  cost?: Money
  /** True when the video uses it as things stand. */
  in_use?: boolean
}

export interface FlowStatus {
  installed: boolean
  connected: boolean
  asleep: boolean
  visible: boolean
  plan: string
  text: string
}

/** What the Automations page shows. */
export interface System {
  tools: Record<"ffmpeg" | "claude" | "gh" | "flow" | "node", boolean>
  keys: { sarvam: boolean; fal: boolean }
  usage: Record<string, { count: number; bytes: number; usd: number; inr: number }>
  jobs: { action: JobAction; project: string; status: Job["status"]; message: string; started: string; ended: string }[]
  runs: { project: string; started: string; stopped_after: string; cache_hits: number; cache_misses: number; spent: Money }[]
  flow: FlowStatus | null
  auto_backup: boolean
  backup_ready: boolean
}

/** A cloud service whose desktop app keeps a folder on this computer (the studio copies there; the app uploads). */
export interface BackupPlace {
  id: "gdrive" | "onedrive" | "dropbox"
  name: string
  installed: boolean
  /** The backup folder inside the service's folder, when the app is signed in. */
  folder: string | null
  note: string
  /** Bytes free on the drive that folder is on, and that drive ("C:\"). */
  free?: number
  local_drive?: string
}

/** What the Backups page shows. */
export interface Backups {
  destinations: { path: string; connected: boolean; history: string[] }[]
  places: BackupPlace[]
  auto: boolean
  /** Folders written in settings.yaml, which the page cannot remove. */
  from_settings: string[]
}

/** One caption as it is shown: start and end in seconds. */
export interface Cue {
  start: number
  end: number
  text: string
}

/** The timeline of the last build, as the pipeline wrote it. */
export interface BuiltTimeline {
  built: boolean
  timeline: {
    fps: number
    duration: number
    scenes: { scene: string; start: number; duration: number; narration: string }[]
    opening?: { start: number; duration: number }
    end_card?: { start: number; duration: number }
  } | null
  cues: Cue[]
  /** Seconds of voice in each scene. */
  voice: Record<string, number>
  mix: boolean
}

/** What has been made for one scene of the saved video. */
export interface SceneClips {
  /** Length in the last build, if it has been built. */
  seconds: number | null
  /** The take the next build will reuse for the scene as saved, or null when a new clip has to be made. */
  in_use: string | null
  takes: SceneTake[]
}

export interface EndCard {
  headline: string
  subline?: string
  cta?: string
  seconds?: number
}

export interface Brand {
  background?: string
  accent?: string
  text?: string
}

/** A product's logo, end-card colours and end-card text, saved once and picked by any video. */
export interface BrandKit {
  id: string
  name: string
  logo: string | null
  colours: Brand
  end_card: Partial<EndCard>
  /** The brand in words (tagline, what it does, audience, tone, fonts, palette): given to the script writer. */
  guidelines?: Record<string, string>
}

/** The project as the form holds it: optional lists and groups are always present. */
export interface Project {
  schema_version: 1
  product: string
  cut: string
  version: number
  title: string
  language: string
  formats: string[]
  whatsapp_formats: string[]
  /** Smaller versions to make of a format, beside its full-size file: format -> ["720p", "480p"]. */
  versions?: Record<string, string[]>
  /** Formats whose full-size file is not wanted as a finished file (each has a smaller or WhatsApp version). */
  no_full?: string[]
  burned_captions: string[]
  caption_style?: "plain" | "highlight"
  brand_kit?: string
  logo?: string
  end_card: EndCard
  brand: Brand
  budget: { usd: number; inr: number }
  voice: Provider
  picture: Provider
  pronunciation: Record<string, string>
  scenes: Scene[]
  /** How one scene gives way to the next: a straight cut (the default) or a quick dip through black. */
  transition?: "cut" | "dip"
  /** People who recur in the video. Google Flow makes each one once; scenes then cast them by name. */
  characters?: Character[]
  /** The sample thumbnails' own words, which sample is chosen, and whether it opens the video. */
  thumbnail?: { texts?: ThumbnailText[]; choice?: number; in_video?: boolean; seconds?: number; file?: string }
  /** The video-wide sections of the production script. For people; nothing here changes what is built. */
  script?: ScriptPlan
  /** Background music: a file in the project's assets and how loud it plays (decibels, 0 is full volume). */
  music?: { file: string; volume_db?: number }
  /** Play the sound effects the script's scene notes ask for. */
  sound_effects?: boolean
  /** The look of the animated scenes: typography, surfaces and ground. */
  look?: string
  /** The style catalogue and mockup record. The studio's own: the page never changes it (the save keeps what is on disk). */
  mockup?: Record<string, unknown>
}

/** One style in the catalogue (a look the studio can draw). */
export interface StyleChoice {
  id: string
  name: string
  about: string
  suits: string
  /** Sample pictures of the video's own scenes in this style (file names in the mockup folder), once the catalogue is drawn. */
  pictures: string[]
}

/** Where a video is on the Style and Mockup steps (pipeline/mockup.py `state`). */
export interface MockupState {
  /** The video goes through these steps: the studio draws its scenes and none is animated yet. */
  needed: boolean
  /** The style catalogue PDF has been drawn. */
  styles: boolean
  /** The style the owner picked, or null. */
  look: string | null
  /** The latest mockup version (0 before the first). */
  version: number
  /** Its PDF's name, when it exists. */
  file: string | null
  approved: boolean
  /** Approved once, but the script, style or colours changed afterwards. */
  stale: boolean
  rounds: { version: number; notes: string; at?: string; summary?: string }[]
  looks: StyleChoice[]
}

/** A recurring person: a short name and what they look like. */
export interface Character {
  name: string
  description: string
}

export interface ThumbnailText {
  headline: string
  cta?: string
}

/** One of the five sample thumbnails drawn by the last build. */
export interface BuiltThumbnail {
  number: number
  name: string
  headline: string
  cta: string
  bytes: number
  exists: boolean
}

export interface BuiltFile {
  name: string
  format: string
  variant: string
  bytes: number
  width: number
  height: number
  passed: boolean | null
  exists: boolean
  problems: Record<string, unknown>
}

export interface Money {
  usd?: number
  inr?: number
}

export interface ProjectDetails {
  name: string
  project: Partial<Project> & Record<string, unknown>
  summary: ProjectSummary | null
  files: BuiltFile[]
  thumbnails: BuiltThumbnail[]
  captions: string[]
  estimate: { total?: Money } | null
  release: Release | null
  /** Built since the words, designs and settings were last saved, and nothing is running for it. */
  up_to_date?: boolean
}

export type Result = { ok: true; name?: string; id?: string } | { ok: false; problems: string[] }
export type UploadResult = { ok: true; file: string; kind: "image" | "video" | "audio" } | { ok: false; problems: string[] }

/** A script drafted by Claude from a brief. Nothing is saved until the owner uses it and presses Save. */
export interface DraftScript {
  title: string
  scenes: { id: string; narration: string; visual: { prompt: string; design?: Design }; tts_text?: string; plan?: ScenePlan }[]
  pronunciation: Record<string, string>
  /** Only from a full script: the video-wide sections, the colours it chose, and how scenes change. */
  plan?: ScriptPlan
  colours?: Brand
  transition?: "cut" | "dip"
  /** Only from a full script: the studio music its audio direction asks for (null: no music). */
  music?: string | null
  /** Only from an import: the people the pasted text describes. */
  characters?: Character[]
  /** Only from an import: "read" when the text was in the studio's own layout, "claude" when Claude Code sorted it out. */
  how?: "read" | "claude"
}
/** One piece of source material, read into plain text: a document, a YouTube video's captions, a Drive file, a web page. */
export interface Source {
  name: string
  kind: string
  text: string
  chars: number
  link?: string
}
export type SourceResult = { ok: true; source: Source } | { ok: false; problems: string[] }
export type WriteResult = { ok: true; script: DraftScript } | { ok: false; problems: string[] }
/** A designed scene suggested by Claude from one scene's narration. Nothing is saved until the owner presses Save. */
export type DesignResult = { ok: true; design: Design } | { ok: false; problems: string[] }

const NOT_UNDERSTOOD = "The studio gave an answer this page did not understand."

/** Keeps only what a suggested design may hold; null when it is not one of the templates the studio suggests. */
function suggested(raw: unknown): Design | null {
  if (!raw || typeof raw !== "object") return null
  const given = raw as Record<string, unknown>
  const text = (key: string) => (typeof given[key] === "string" ? (given[key] as string).trim() : "")
  if (given.template === "title") return { template: "title", headline: text("headline"), subline: text("subline") }
  if (given.template === "stat") return { template: "stat", value: text("value"), label: text("label"), note: text("note") }
  if (given.template === "bullets" && Array.isArray(given.items))
    return {
      template: "bullets",
      heading: text("heading"),
      items: given.items.filter((item): item is string => typeof item === "string" && item.trim() !== "").map((item) => item.trim()),
    }
  return null
}

/** Until this moment a "please sign in" answer is ignored: see `holdSignIn`. */
let signInHeldUntil = 0

/**
 * While sharing is being switched on, requests already on their way come back "please sign in" a moment before
 * the owner's own sign-in arrives. Hold off sending the page to the sign-in screen for that moment.
 */
export function holdSignIn(milliseconds: number): void {
  signInHeldUntil = Date.now() + milliseconds
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(
    path,
    body === undefined
      ? {}
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
  )
  const text = await response.text()
  if (response.status === 401 && Date.now() > signInHeldUntil) location.assign("/") // signed out: back to the sign-in page
  try {
    return JSON.parse(text) as T
  } catch {
    throw new Error(
      response.status === 404
        ? "That video could not be found."
        : `The studio answered with an error (${response.status}). Check the black window that started it.`,
    )
  }
}

/** Posts that answer {ok, problems}: a network failure becomes a problem the page can show. */
async function post<T extends { ok: boolean } = Result>(path: string, body: unknown): Promise<T | { ok: false; problems: string[] }> {
  try {
    const result = await call<T>(path, body)
    if (result && typeof result.ok === "boolean") return result
    return { ok: false, problems: [NOT_UNDERSTOOD] }
  } catch (error) {
    const offline = error instanceof TypeError
    return {
      ok: false,
      problems: [offline ? "Cannot reach the studio. Is the Knobly Studio window still open?" : (error as Error).message],
    }
  }
}

/**
 * Sends one of the owner's own files, reporting how much has gone up (0 to 100):
 * a "picture" (image or video) for a scene, or "music" for the soundtrack.
 */
function upload(
  name: string,
  file: File,
  onProgress: (percent: number) => void,
  kind: "picture" | "music" = "picture",
): Promise<UploadResult> {
  return new Promise((resolve) => {
    const fail = (problem: string) => resolve({ ok: false, problems: [problem] })
    const request = new XMLHttpRequest()
    request.open("POST", `/api/projects/${encodeURIComponent(name)}/media`)
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    request.onerror = () => fail("Cannot reach the studio. Is the Knobly Studio window still open?")
    request.onload = () => {
      try {
        const result = JSON.parse(request.responseText) as UploadResult
        if (result && typeof result.ok === "boolean") return resolve(result)
      } catch {
        /* not JSON: explained below */
      }
      if (request.status === 413) fail("That file is too large. The limit is 600 MB.")
      else if (request.status === 404) fail("Save the video once to add your own files.")
      else fail(`The studio answered with an error (${request.status}). Check the black window that started it.`)
    }
    const form = new FormData()
    form.append("file", file)
    form.append("kind", kind)
    request.send(form)
  })
}

/** One format's DaVinci Resolve timeline folder: made or not, and whether it matches the last build. */
export interface ResolvePackage {
  format: string
  made: string | null
  current: boolean
  timeline: string | null
  folder: string | null
}

/** A video finished in Resolve and brought back. */
export interface EditedFile {
  name: string
  bytes: number
  added: string
  format: string | null
  width: number | null
  height: number | null
  seconds: number | null
  notes: string[] | null
}

export interface ResolveState {
  installed: boolean
  packages: ResolvePackage[]
  edited: EditedFile[]
}

export type EditedResult = { ok: true; name: string; notes: string[] } | { ok: false; problems: string[] }

/** Sends back the video exported from Resolve, reporting how much has gone up (0 to 100). */
function addEdited(name: string, file: File, onProgress: (percent: number) => void): Promise<EditedResult> {
  return new Promise((resolve) => {
    const fail = (problem: string) => resolve({ ok: false, problems: [problem] })
    const request = new XMLHttpRequest()
    request.open("POST", `/api/projects/${encodeURIComponent(name)}/edited`)
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    request.onerror = () => fail("Cannot reach the studio. Is the Knobly Studio window still open?")
    request.onload = () => {
      try {
        const result = JSON.parse(request.responseText) as EditedResult
        if (result && typeof result.ok === "boolean") return resolve(result)
      } catch {
        /* not JSON: explained below */
      }
      if (request.status === 413) fail("That file is too large. The limit is 600 MB; export it from Resolve at a lower quality setting.")
      else fail(`The studio answered with an error (${request.status}). Check the black window that started it.`)
    }
    const form = new FormData()
    form.append("file", file)
    request.send(form)
  })
}

export type Sample = { file: string; title: string; shows: string; kind: string; seconds: number | null; bytes: number; url: string; still: string }

export const api = {
  samples: () => call<{ samples: Sample[] }>("/api/samples"),
  /** DaVinci Resolve hand-off for one video. */
  resolve: (name: string) => call<ResolveState>(`/api/projects/${encodeURIComponent(name)}/resolve`),
  /** Writes the Resolve timeline folders from the last build. */
  makeResolve: (name: string) => post(`/api/projects/${encodeURIComponent(name)}/resolve`, {}),
  /** Shows a timeline's folder on this computer and starts Resolve when it is installed (`name` says which happened). */
  openResolve: (name: string, format: string) => post(`/api/projects/${encodeURIComponent(name)}/resolve/open`, { format }),
  addEdited,
  removeEdited: (name: string, file: string) => post(`/api/projects/${encodeURIComponent(name)}/edited/${encodeURIComponent(file)}/delete`, {}),
  state: () => call<AppState>("/api/state"),
  /** How far along each animated scene's small clip is ("ready", "drawing", or why it could not be drawn), and whether a still of it can be shown. */
  previews: (name: string, tall: boolean) =>
    call<{ scenes: Record<string, Record<string, { clip: string; still: boolean }>>; techniques?: Record<string, string[]> }>(`/api/projects/${encodeURIComponent(name)}/previews${tall ? "?tall=1" : ""}`),
  project: (name: string) => call<ProjectDetails>(`/api/projects/${encodeURIComponent(name)}`),
  job: () => call<Job>("/api/job"),
  sharing: () => call<Sharing>("/api/sharing"),
  /** Switches sharing on (with the owner's own password) or off; switching on answers with the tester password, once. */
  setSharing: (on: boolean, password: string) => post<{ ok: true; tester_password?: string } & Sharing>("/api/sharing", { on, password }),
  /** A new tester password, or a new link. */
  sharingChange: (what: "password" | "link") => post<{ ok: true; tester_password?: string } & Sharing>(`/api/sharing/${what}`, {}),
  social: () => call<{ platforms: SocialAccount[] }>("/api/social"),
  socialConnect: (platform: string) => post<{ ok: true; url: string }>(`/api/social/${platform}/connect`, {}),
  /** Saves the keys pasted for one platform into the keys file; the answer lists the accounts again. */
  socialKeys: (platform: string, values: Record<string, string>) =>
    post<{ ok: true; platforms: SocialAccount[] }>(`/api/social/${platform}/keys`, { values }),
  socialDisconnect: (platform: string) => post(`/api/social/${platform}/disconnect`, {}),
  posts: (name: string) => call<{ posts: SocialPostRecord[] }>(`/api/projects/${encodeURIComponent(name)}/posts`),
  /** Posts finished files to the chosen social accounts, as a job. */
  postSocial: (name: string, posts: { platform: string; file: string }[], title: string, text: string, privacy: string) =>
    post(`/api/projects/${encodeURIComponent(name)}/post`, { posts, title, text, privacy }),
  review: (name: string) => call<ReviewLink>(`/api/projects/${encodeURIComponent(name)}/review`),
  setReview: (name: string, on: boolean) => post<{ ok: true } & ReviewLink>(`/api/projects/${encodeURIComponent(name)}/review`, { on }),
  /** Stops the running job; what it has finished so far is kept. Publishing and backups cannot be stopped. */
  stopJob: () => post("/api/job/stop", {}),
  scenes: (name: string) => call<{ scenes: Record<string, SceneClips> }>(`/api/projects/${encodeURIComponent(name)}/scenes`),
  /** The voice takes of each scene. Empty when the saved video cannot be read (for example a missing file). */
  voice: async (name: string): Promise<Record<string, SceneVoice>> =>
    (await call<{ scenes?: Record<string, SceneVoice> }>(`/api/projects/${encodeURIComponent(name)}/voice`)).scenes ?? {},
  /** Turns scenes pasted from Google NotebookLM (or any document) into a draft script. Saves and spends nothing. */
  importScenes: async (text: string, designed = false): Promise<WriteResult> => {
    const result = await post<WriteResult>("/api/import-scenes", { text, designed })
    if (result.ok && !Array.isArray(result.script?.scenes)) return { ok: false, problems: [NOT_UNDERSTOOD] }
    return result
  },
  /** The video's characters, each with its portrait once Google Flow has made it. */
  characters: (name: string) =>
    call<{ characters: { name: string; portrait: string | null }[] }>(`/api/projects/${encodeURIComponent(name)}/characters`),
  /** Starts making characters in Google Flow: the ones named, or every one not made yet. */
  makeCharacters: (name: string, names: string[] | null) =>
    post(`/api/projects/${encodeURIComponent(name)}/characters`, names ? { names } : {}),
  /** Whether Google Flow can generate right now. Takes a second or two. */
  flow: () => call<FlowStatus>("/api/flow"),
  library: () => call<{ assets: Asset[] }>("/api/library"),
  /** `flow` also asks Google Flow how it stands, which takes a second or two. */
  system: (flow = false) => call<System>("/api/system" + (flow ? "?flow=1" : "")),
  backups: () => call<Backups>("/api/backups"),
  saveBackups: (destinations: string[], auto: boolean) => post("/api/backups/settings", { destinations, auto }),
  /** Starts a studio-wide job: back up now, check every backed-up file, or save the video projects to GitHub. */
  studioJob: (action: "backup" | "verify") => post(`/api/backups/${action}`, {}),
  images: (name: string) => call<{ scenes: Record<string, SceneImages> }>(`/api/projects/${encodeURIComponent(name)}/images`),
  /** Starts making still images with Google Flow: for these scenes, or for every scene without an approved image. */
  makeImages: (name: string, scenes: string[] | null, again: boolean) =>
    post(`/api/projects/${encodeURIComponent(name)}/images`, { ...(scenes ? { scenes } : {}), again }),
  /** Copies a chosen image into the video's own files and answers with its path, to be saved in the scene. */
  approveStill: (name: string, key: string) =>
    post<{ ok: true; file: string }>(`/api/projects/${encodeURIComponent(name)}/still`, { key }),
  timeline: (name: string) => call<BuiltTimeline>(`/api/projects/${encodeURIComponent(name)}/timeline`),
  saveDictionary: (words: Record<string, string>) => post("/api/dictionary", { words }),
  /** Has Claude Code write one scene's animation ("all": every scene without one), or change it as `note` asks. */
  /** `then: "build"` builds the video straight after the scenes are animated. */
  mockup: (name: string) => call<MockupState>(`/api/projects/${encodeURIComponent(name)}/mockup`),
  /** Draws the style catalogue PDF (a job). */
  makeStyles: (name: string) => post(`/api/projects/${encodeURIComponent(name)}/styles`, {}),
  chooseStyle: (name: string, look: string) => post<{ ok: true; mockup: MockupState }>(`/api/projects/${encodeURIComponent(name)}/style`, { look }),
  /** Draws the next mockup (a job); with notes the writer first changes the script as asked. */
  makeMockup: (name: string, notes: string) => post(`/api/projects/${encodeURIComponent(name)}/mockup`, { notes }),
  approveMockup: (name: string, version: number) => post<{ ok: true; mockup: MockupState }>(`/api/projects/${encodeURIComponent(name)}/mockup/approve`, { version }),
  quick: (name: string) => post(`/api/projects/${encodeURIComponent(name)}/quick`, {}),
  animate: (name: string, scene: string, note: string, then?: "build") => post(`/api/projects/${encodeURIComponent(name)}/animate`, { scene, note, then }),
  /** Makes one scene's clip with Google Flow or Google Veo; `prompt` replaces the scene's description first. */
  footage: (name: string, scene: string, maker: "flow" | "veo", prompt: string) =>
    post(`/api/projects/${encodeURIComponent(name)}/footage`, { scene, maker, prompt }),
  /** Gives one scene a picture that fills the frame behind its animation; `file` null takes it away. */
  backdrop: async (name: string, scene: string, file: File | null): Promise<Result> => {
    try {
      const form = new FormData()
      form.append("scene", scene)
      if (file) form.append("file", file)
      const response = await fetch(`/api/projects/${encodeURIComponent(name)}/backdrop`, { method: "POST", body: form })
      const result = (await response.json()) as Result
      return typeof result?.ok === "boolean" ? result : { ok: false, problems: [NOT_UNDERSTOOD] }
    } catch {
      return { ok: false, problems: ["Cannot reach the studio. Is the Knobly Studio window still open?"] }
    }
  },
  /** Puts one of the studio's own music loops into the video's files; `apply` also makes it the video's music. */
  studioMusic: (name: string, style: string, apply = false) =>
    post<{ ok: true; file: string }>(`/api/projects/${encodeURIComponent(name)}/studio-music`, { style, apply }),
  /** Uses a clip (or picture) made outside the studio as one scene's picture; `file` null takes it off again. */
  ownClip: async (name: string, scene: string, file: File | null, back = ""): Promise<Result> => {
    try {
      const form = new FormData()
      form.append("scene", scene)
      form.append("back", back)
      if (file) form.append("file", file)
      const response = await fetch(`/api/projects/${encodeURIComponent(name)}/own-clip`, { method: "POST", body: form })
      const result = (await response.json()) as Result
      return typeof result?.ok === "boolean" ? result : { ok: false, problems: [NOT_UNDERSTOOD] }
    } catch {
      return { ok: false, problems: ["Cannot reach the studio. Is the Knobly Studio window still open?"] }
    }
  },
  /** Gives the video its brand logo or its own thumbnail image; `file` null takes it away. */
  picture: async (name: string, what: "logo" | "thumbnail", file: File | null): Promise<Result> => {
    try {
      const form = new FormData()
      form.append("what", what)
      if (file) form.append("file", file)
      const response = await fetch(`/api/projects/${encodeURIComponent(name)}/picture`, { method: "POST", body: form })
      const result = (await response.json()) as Result
      return typeof result?.ok === "boolean" ? result : { ok: false, problems: [NOT_UNDERSTOOD] }
    } catch {
      return { ok: false, problems: ["Cannot reach the studio. Is the Knobly Studio window still open?"] }
    }
  },
  /** Puts a video away (or brings it back). It is kept whole. */
  archive: (name: string, archived: boolean) => post(`/api/projects/${encodeURIComponent(name)}/archive`, { archived }),
  /** Moves a video to the trash folder; `id` in the answer puts it back with `restore`. */
  remove: (name: string) => post(`/api/projects/${encodeURIComponent(name)}/delete`, {}),
  /** Removes one finished file: the video stops making that format (or WhatsApp version). The file goes to the trash folder. */
  removeFile: (name: string, file: string) => post(`/api/projects/${encodeURIComponent(name)}/files/${encodeURIComponent(file)}/delete`, {}),
  restore: (id: string) => post(`/api/deleted/${encodeURIComponent(id)}/restore`, {}),
  save: (name: string | null, project: unknown, logoData: string | null) =>
    post("/api/projects", { name, project, logo_data: logoData }),
  /** Works out a brand kit from a website address or a screenshot of the site. About half a minute; saves nothing. */
  suggestBrand: async (from: File | string): Promise<{ ok: true; kit: Pick<BrandKit, "name" | "colours" | "end_card" | "guidelines">; logo: string | null } | { ok: false; problems: string[] }> => {
    try {
      const form = new FormData()
      if (typeof from !== "string") form.append("file", from)
      const response = await fetch("/api/brands/suggest", typeof from === "string"
        ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ link: from }) }
        : { method: "POST", body: form })
      const result = await response.json()
      return typeof result?.ok === "boolean" ? result : { ok: false, problems: [NOT_UNDERSTOOD] }
    } catch {
      return { ok: false, problems: ["Cannot reach the studio. Is the Knobly Studio window still open?"] }
    }
  },
  saveBrand: (id: string | null, brand: Pick<BrandKit, "name" | "colours" | "end_card" | "guidelines">, logoData: string | null) =>
    post("/api/brands", { ...(id ? { id } : {}), brand, logo_data: logoData }),
  upload,
  /** Asks Claude Code on this computer for a script. Takes 10 to 60 seconds; saves and spends nothing. */
  /** `designed` asks for a detailed script: instructions and an on-screen design for every scene, with no footage needed. */
  /** Writes what the video is about from the source material, as a professional brief. Saves nothing. */
  /** With `change`, `typed` is the description as it stands and `change` says what should be different about it. */
  describe: (sources: { name: string; text: string }[], typed: string, change = "") =>
    post<{ ok: true; brief: string }>("/api/describe", { sources, typed, change }),
  /** Asks Claude Code to suggest answers to the New video questions from what the video is about. Saves nothing. */
  suggest: (brief: string, sources: { name: string; text: string }[], choices: Record<string, string[]>) =>
    post<{ ok: true; answers: Record<string, string> }>("/api/suggest", { brief, sources, choices }),
  /** Reads one piece of source material: a document from this computer, or a YouTube, Google Drive or web link. Saves nothing. */
  source: async (from: File | string): Promise<SourceResult> => {
    try {
      const form = new FormData()
      if (typeof from !== "string") form.append("file", from)
      const response = await fetch("/api/source", typeof from === "string"
        ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ link: from }) }
        : { method: "POST", body: form })
      const result = (await response.json()) as SourceResult
      return typeof result?.ok === "boolean" ? result : { ok: false, problems: [NOT_UNDERSTOOD] }
    } catch {
      return { ok: false, problems: ["Cannot reach the studio. Is the Knobly Studio window still open?"] }
    }
  },
  write: async (
    brief: string,
    language: string,
    seconds: number,
    designed = false,
    sources: { name: string; text: string }[] = [],
    /** What the owner answered when asked (label -> answer). Each scene's length follows its own content. */
    answers: Record<string, string> = {},
  ): Promise<WriteResult> => {
    const result = await post<WriteResult>("/api/write", { brief, language, seconds, designed, sources, answers })
    if (result.ok && !Array.isArray(result.script?.scenes))
      return { ok: false, problems: [NOT_UNDERSTOOD] }
    return result
  },
  /** Asks Claude Code on this computer to design one scene from its narration. Takes 5 to 40 seconds; saves and spends nothing. */
  design: async (narration: string, language: string): Promise<DesignResult> => {
    let response: Response
    try {
      response = await fetch("/api/design", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ narration, language }),
      })
    } catch {
      return { ok: false, problems: ["Cannot reach the studio. Is the Knobly Studio window still open?"] }
    }
    let answer: { ok?: unknown; design?: unknown; problems?: unknown } | null = null
    try {
      answer = await response.json()
    } catch {
      /* not JSON: explained below */
    }
    if (answer && answer.ok === false && Array.isArray(answer.problems) && answer.problems.length)
      return { ok: false, problems: answer.problems.map(String) }
    if (answer && answer.ok === true) {
      const design = suggested(answer.design)
      return design ? { ok: true, design } : { ok: false, problems: [NOT_UNDERSTOOD] }
    }
    if (response.status === 404 || response.status === 405)
      return { ok: false, problems: ["This studio cannot design scenes yet. Close the Knobly Studio window, start it again and try once more."] }
    return { ok: false, problems: [`The studio answered with an error (${response.status}). Check the black window that started it.`] }
  },
  /** Asks Claude Code on this computer for five thumbnail headlines with a call to action each. Saves and spends nothing. */
  thumbnailText: async (title: string, narrations: string[], language: string, cta: string) => {
    const result = await post<{ ok: true; texts: ThumbnailText[] }>("/api/thumbnail-text", { title, narrations, language, cta })
    if (result.ok && !Array.isArray(result.texts)) return { ok: false as const, problems: [NOT_UNDERSTOOD] }
    return result
  },
  /** Makes a sibling video in another language (10 to 60 seconds) and answers with its folder name. */
  languageVersion: (name: string, language: string) =>
    post(`/api/projects/${encodeURIComponent(name)}/language`, { language }),
  act: (name: string, action: JobAction, approve: boolean) =>
    post(`/api/projects/${encodeURIComponent(name)}/${action}`, { approve }),
}
