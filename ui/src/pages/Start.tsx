import { useRef, useState, type ReactNode } from "react"
import { Check, ChevronDown, FileText, Link2, LoaderCircle, Palette, PencilLine, RotateCcw, SlidersHorizontal, Sparkles, Upload, Wand2, X } from "lucide-react"

import { Field, FormatChecks, Pick } from "@/components/fields"
import { MiniGuide } from "@/components/MiniGuide"
import { PageHeader } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { api, type DraftScript, type Source } from "@/lib/api"
import { shape } from "@/lib/format"
import { blankProject, clean } from "@/lib/project"
import { go, useStudio } from "@/lib/studio"

/** The choice that leaves a question to Claude. (A menu cannot show an empty value, so it has a name.) */
const AUTO = "auto"
const CLAUDE: [string, string] = [AUTO, "Let the studio decide"]
const pick = (...names: string[]): [string, string][] => [CLAUDE, ...names.map((name) => [name, name] as [string, string])]

const CATEGORIES = pick("Advertisement", "Explainer", "Social media video", "Corporate film", "Documentary", "Storytelling", "Music video")
const STYLES = pick("Editorial", "Cinematic", "Photorealistic", "Documentary", "3D animation", "Illustrated")
const APPROACHES = pick("Problem and solution", "Chronological journey", "Hero's journey", "Emotional storytelling", "Investigative documentary", "Montage-driven storytelling")
const TONES = pick("Warm and friendly", "Confident and professional", "Energetic and upbeat", "Calm and reassuring", "Serious and authoritative", "Inspiring and emotional")
const MUSIC = pick("Upbeat and modern", "Calm and minimal", "Corporate and optimistic", "Cinematic and emotional", "Indian classical fusion", "No music")
const AGES = pick("Young adult", "Middle-aged", "Mature")

/** How much an Indian (Sarvam) voice may spend on one video, in rupees. A minute of narration costs about one to three. */
const INDIAN_VOICE_LIMIT = 20

/**
 * The Sarvam model and speaker for a language and a Female or Male choice. Speaker names with a language part
 * (name_kn_style) belong to that language; a model with no speaker for the language is passed over. A narration
 * voice is preferred, then an advertising or documentary one.
 */
function indianVoice(speakers: Record<string, string[]>, models: string[], women: string[], language: string, gender: string) {
  const code = language.slice(0, 2)
  for (const model of models) {
    const able = (speakers[model] ?? []).filter((id) => {
      const part = id.split("_")[1]
      return !part || part === code || (part === "enhi" && (code === "en" || code === "hi"))
    })
    if (!able.length) continue
    const wanted = gender ? able.filter((id) => women.includes(id.split("_")[0]) === (gender === "Female")) : able
    const list = wanted.length ? wanted : able
    const speaker = ["narration", "ads", "documentary", "stories"].map((style) => list.find((id) => id.endsWith("_" + style))).find(Boolean) ?? list[0]
    return { model, speaker }
  }
  return models.length ? { model: models[0], speaker: undefined } : null
}

/** Words that are in many company names and so say nothing about which brand a video is for. */
const COMMON = /^(consulting|consultancy|consultants|solutions|technologies|technology|tech|services|systems|software|india|global|group|company|private|limited|pvt|ltd|llp|inc|labs|studio|studios|media|digital|the|and)$/i

/** The words of a brand's name that identify it: "KnoblyConsulting" gives ["Knobly"]. */
function brandWords(name: string): string[] {
  return name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 3 && !COMMON.test(word))
}

function Section({ title, hint, children }: { title?: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-5 sm:p-6">
      {title && <h2 className="font-semibold">{title}</h2>}
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      <div className={title ? "mt-4 space-y-4" : "space-y-4"}>{children}</div>
    </section>
  )
}

/**
 * The one place a video starts. It asks what a scriptwriter would ask: what the video is about and what it is
 * based on, who it is for, its format and style, its story, and its voice and sound. Only the first answer is
 * needed; every other question can be left to Claude, which then writes the full production script.
 */
export function Start({ own = false }: { own?: boolean }) {
  const { state, refresh, watch } = useStudio()
  const options = state!.options
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [title, setTitle] = useState("")
  const [language, setLanguage] = useState("en-IN")
  const [brief, setBrief] = useState("")
  const [seconds, setSeconds] = useState("60")
  const [sceneSeconds, setSceneSeconds] = useState("10")
  const [formats, setFormats] = useState<string[]>(["16x9", "9x16"])
  /** Suggested until the owner chooses: word-by-word captions when a phone format is made, none otherwise. */
  const [captions, setCaptions] = useState<string | null>(null)
  const [gender, setGender] = useState("")
  /** Whose voice: the free built-in one, or an Indian voice from Sarvam AI. Paid, so it is used only when chosen. */
  const [accent, setAccent] = useState("builtin")
  /** The brand kit chosen by hand ("" is None). Until then a kit is used only for a video about that brand. */
  const [kitChoice, setKitId] = useState<string | null>(null)
  const [pace, setPace] = useState("1")
  const [working, setWorking] = useState<string | null>(null)
  const [problems, setProblems] = useState<string[]>([])
  const [sources, setSources] = useState<Source[]>([])
  const [link, setLink] = useState("")
  /** What is being read right now, by name; a source's own problem is shown beside the box, not at the top. */
  const [reading, setReading] = useState<string | null>(null)
  const [sourceProblem, setSourceProblem] = useState<string | null>(null)

  /** Questions the owner answered by hand: a suggestion never replaces those. */
  const touched = useRef(new Set<string>())
  /** Suggesting answers from section 01: what is happening, and what the last suggestions were made from. */
  const [suggesting, setSuggesting] = useState(false)
  const [suggested, setSuggested] = useState<{ from: string; count: number; problem?: string } | null>(null)
  /** Writing the description from the source material: whether it is happening, and the last one written. */
  const [describing, setDescribing] = useState(false)
  const written = useRef("")
  /** What the owner asks to be different about the description, and why the last rewrite did not happen. */
  const [change, setChange] = useState("")
  const [describeProblem, setDescribeProblem] = useState<string | null>(null)
  /** The optional questions stay folded away until asked for: the brief alone is enough to write a script. */
  const [more, setMore] = useState(false)

  const answer = (key: string) => answers[key] ?? ""
  const set = (key: string) => (value: string) => {
    touched.current.add(key)
    setAnswers((old) => ({ ...old, [key]: value }))
  }
  /** A menu's value and change handler for a question that may be left to Claude. */
  const choice = (key: string) => ({ value: answer(key) || AUTO, onChange: (value: string) => set(key)(value === AUTO ? "" : value) })
  const languageName = options.languages[language] || language
  // A brand kit is used by itself only when the video is about that brand: its name appears in the title, in what
  // the video is about, or in the source material. A video about anything else gets no kit unless one is chosen.
  const about = [title, brief, ...sources.map((source) => source.name + " " + source.text.slice(0, 20000))].join(" ")
  const kitId = kitChoice ?? state!.brands.find((brand) => brandWords(brand.name).some((word) => new RegExp("\\b" + word, "i").test(about)))?.id ?? ""
  const kit = state!.brands.find((brand) => brand.id === kitId) ?? null
  const voices = options.builtin_voices[language] ?? []
  const owner = state!.role === "owner" // a paid voice is the owner's to choose, never a tester's
  const sarvamReady = state!.integrations.sarvam
  const indian = owner && !own && accent === "indian"
  const phone = formats.some((format) => format !== "16x9")
  const captionStyle = captions ?? (phone ? "highlight" : "none")
  const sceneCount = Math.max(2, Math.round(Number(seconds) / Number(sceneSeconds)))

  /** What section 01 says, as one text: suggestions are made again only when this changes. */
  const basis = (given: Source[]) => brief.trim() + "|" + given.map((source) => source.name).join("|")

  /** Fills sections 02 to 05 from section 01. Answers the owner gave by hand are left alone. */
  async function suggest(given: Source[] = sources, again = false) {
    const from = basis(given)
    if (suggesting || (!again && (!more || from === suggested?.from || (brief.trim().length < 25 && !given.length)))) return
    setSuggesting(true)
    const names = (list: [string, string][]) => list.slice(1).map(([value]) => value)
    const result = await api.suggest(brief, given.map(({ name, text }) => ({ name, text })), {
      category: names(CATEGORIES),
      style: names(STYLES),
      approach: names(APPROACHES),
      gender: ["Female", "Male"],
      age: names(AGES),
      tone: names(TONES),
      music: names(MUSIC),
    })
    setSuggesting(false)
    if (!result.ok) {
      setSuggested({ from, count: 0, problem: result.problems.join(" ") })
      return
    }
    const fresh = Object.entries(result.answers).filter(([key]) => !touched.current.has(key))
    setAnswers((old) => ({ ...old, ...Object.fromEntries(fresh.filter(([key]) => key !== "gender" && key !== "title")) }))
    const named = fresh.find(([key]) => key === "title")
    if (named) setTitle(named[1])
    const voice = fresh.find(([key]) => key === "gender")
    if (voice) setGender(voice[1])
    setSuggested({ from, count: fresh.length })
  }

  /**
   * Fills "What is the video about?" from the source material. It happens by itself when the box is empty or still
   * holds the last description written this way; words the owner typed are only replaced when they ask (`asked`),
   * and are then handed over so nothing they said is lost. With `wanted`, the description in the box is rewritten
   * with that change made.
   */
  async function describe(given: Source[], asked = false, wanted = "") {
    if (!given.length || describing) return
    const own = brief.trim() && brief !== written.current
    if (own && !asked) return
    setDescribing(true)
    setDescribeProblem(null)
    const result = await api.describe(given.map(({ name, text }) => ({ name, text })), wanted || own ? brief : "", wanted)
    setDescribing(false)
    if (!result.ok) {
      setDescribeProblem("The description could not be written from the source: " + result.problems.join(" "))
      return
    }
    setChange("")
    written.current = result.brief
    setBrief(result.brief)
  }

  async function addSources(items: (File | string)[]) {
    setSourceProblem(null)
    const failed: string[] = []
    const added: Source[] = []
    for (const item of items) {
      const label = typeof item === "string" ? item : item.name
      setReading(label)
      const result = await api.source(item)
      if (result.ok) {
        added.push(result.source)
        setSources((old) => [...old, result.source])
      } else failed.push(`${label}: ${result.problems.join(" ")}`)
    }
    setReading(null)
    if (failed.length) setSourceProblem(failed.join("\n"))
    if (added.length) {
      if (!own) void describe([...sources, ...added])
      void suggest([...sources, ...added])
    }
  }
  async function addLinks() {
    const links = link.split(/[\s,]+/).filter(Boolean)
    if (!links.length) return
    setLink("")
    await addSources(links)
  }

  /** `whole`: go straight on to animate every scene and build the video, with no stop at the script. */
  async function create(script: DraftScript, whole = false) {
    const project = blankProject()
    project.title = title.trim() || script.title || "Untitled video"
    project.language = language
    project.cut = "main"
    project.formats = options.formats.filter((format) => formats.includes(format))
    // Captions are drawn on the formats watched on a phone, where most people watch without sound.
    project.burned_captions = captionStyle === "none" ? [] : project.formats.filter((format) => format !== "16x9" || !phone)
    if (captionStyle !== "none") project.caption_style = captionStyle === "plain" ? "plain" : "highlight"
    project.scenes = script.scenes.map((scene) => ({
      id: scene.id,
      narration: scene.narration,
      visual: { prompt: scene.visual.prompt || scene.narration, ...(scene.visual.design ? { design: scene.visual.design } : {}) },
      ...(scene.tts_text ? { tts_text: scene.tts_text } : {}),
      ...(scene.plan ? { plan: scene.plan } : {}),
    }))
    // The script decides the look as well as the words: its plan, its colours and how scenes change.
    if (script.plan) project.script = script.plan
    // A brand kit brings its own logo, colours and end card; without one the script's colours are used.
    if (kit) project.brand_kit = kit.id
    else if (script.colours?.background) project.brand = script.colours
    if (script.transition === "dip") project.transition = "dip"
    // The script's sound notes are played as effects; its music direction picks one of the studio's own loops.
    if (script.plan) project.sound_effects = true
    // The look of the animated scenes, from the visual style that was chosen or that the script settled on.
    const styled = `${answer("style")} ${(script.plan?.style as Record<string, string> | undefined)?.video_style ?? ""}`.toLowerCase()
    project.look = /editorial|magazine|print/.test(styled)
      ? "editorial"
      : /cinematic|photoreal|documentary|film/.test(styled)
        ? "cinematic"
        : /data|infographic|chart|dashboard/.test(styled)
          ? "data"
          : "minimal"
    project.pronunciation = script.pronunciation ?? {}
    // A real voice straight away where the built-in one speaks the language; otherwise the test tone until one is chosen.
    const indianChoice = indian ? indianVoice(options.speakers, options.voice.sarvam?.models ?? [], options.sarvam_women, language, gender) : null
    if (indianChoice) {
      const params = { ...(indianChoice.speaker ? { speaker: indianChoice.speaker } : {}), ...(pace !== "1" ? { pace: Number(pace) } : {}) }
      project.voice = { provider: "sarvam", model: indianChoice.model, ...(Object.keys(params).length ? { params } : {}) }
      project.budget = { ...project.budget, inr: Math.max(project.budget.inr, INDIAN_VOICE_LIMIT) }
    } else if (voices.length) {
      const speaker = gender ? voices.find((voice) => voice[1] === (gender === "Female" ? "f" : "m")) : undefined
      const params = { ...(speaker ? { speaker } : {}), ...(pace !== "1" ? { pace: Number(pace) } : {}) }
      project.voice = { provider: "kokoro", model: options.voice.kokoro?.models[0] ?? "kokoro-v1", ...(Object.keys(params).length ? { params } : {}) }
    }
    setWorking("Creating the video…")
    const saved = await api.save(null, clean(project), null)
    setWorking(null)
    if (!saved.ok) {
      setProblems(saved.problems)
      return
    }
    const asked = answer("music")
    const style = asked === "No music" ? null : (options.music_styles.find(([, label]) => label === asked)?.[0] ?? script.music)
    if (style && saved.name) await api.studioMusic(saved.name, style, true) // a video without it is still a video
    await refresh()
    if (whole && saved.name) {
      const started = await api.animate(saved.name, "all", "", "build")
      if (started.ok) {
        watch(saved.name, "animate")
        go(`make/${saved.name}/scenes`)
        return
      }
      setProblems(started.problems) // the video and its script are saved: it can be made from its own page
    }
    go(`make/${saved.name}`)
  }

  /** A script written outside the studio: its words are kept as they are and split into scenes. */
  async function useOwn() {
    setProblems([])
    setWorking("Reading your script… up to a minute")
    const result = await api.importScenes(brief, true)
    setWorking(null)
    if (!result.ok) setProblems(result.problems)
    else await create(result.script)
  }
  /** A script file's words go into the box, where they can be read and corrected before use. */
  async function readScript(file: File) {
    setSourceProblem(null)
    setReading(file.name)
    const result = await api.source(file)
    setReading(null)
    if (!result.ok) setSourceProblem(`${file.name}: ${result.problems.join(" ")}`)
    else setBrief((old) => (old.trim() ? old.trimEnd() + "\n\n" : "") + result.source.text)
  }

  async function begin(whole = false) {
    setProblems([])
    setWorking("Writing the full script… about a minute or two")
    const decided: Record<string, string> = {
      "Target audience": answer("audience"),
      "Video objective": answer("objective"),
      "Video category": answer("category"),
      "Aspect ratios": formats.map(shape).join(", "),
      "Video style": answer("style"),
      "Storytelling approach": answer("approach"),
      "Colours": kit?.colours.background ? `page ${kit.colours.background}, accent ${kit.colours.accent ?? ""}, text ${kit.colours.text ?? ""} (the brand's own: use exactly these)` : answer("colours"),
      "Brand": kit ? [kit.name, ...Object.entries(kit.guidelines ?? {}).map(([key, value]) => `${key}: ${value}`)].join("; ") : "",
      "Captions on screen": captionStyle === "none" ? "None" : captionStyle === "plain" ? "Plain captions, a sentence at a time" : "Word-by-word captions, the spoken word highlighted",
      "Key talking points (cover all of them)": answer("points"),
      "Opening hook": answer("hook"),
      "Ending message and call to action": answer("cta"),
      "Voice gender": gender,
      "Voice age": answer("age"),
      "Tone and emotion of the voice": answer("tone"),
      "Speaking pace": pace === "0.9" ? "Slow and deliberate" : pace === "1.1" ? "Brisk" : "Natural",
      "Music": answer("music"),
    }
    const result = await api.write(brief, language, Number(seconds), true, sources.map(({ name, text }) => ({ name, text })), decided, Number(sceneSeconds))
    setWorking(null)
    if (!result.ok) setProblems(result.problems)
    else await create(result.script, whole)
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={own ? "Use your own script" : "New video"}
        hint={
          own
            ? "Bring a script written anywhere else. Its words are kept as they are and split into scenes for you to review."
            : "Describe the video. The studio writes the full script for you to review and change before anything is made."
        }
      >
        <MiniGuide id="new" />
      </PageHeader>

      {problems.length > 0 && (
        <div role="alert" className="mb-5 rounded-xl border border-destructive/50 bg-destructive/10 p-4 text-sm">
          {problems.map((problem, index) => (
            <p key={index}>{problem}</p>
          ))}
        </div>
      )}

      <div className="space-y-4">
        <Section>
          {own && (
            <Field
              label="Your script"
              htmlFor="own-script"
              hint="Paste it, or choose a file: Word, PDF, PowerPoint or text. A script already split into scenes keeps its scenes."
            >
              <Textarea
                id="own-script"
                className="min-h-56"
                value={brief}
                placeholder={"Scene 1\nNarration: Is your salary really safe?\nVisual: A phone showing a payment alert.\n\nScene 2\nNarration: FinShield watches every account…"}
                onChange={(event) => setBrief(event.target.value)}
              />
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <Button variant="outline" disabled={reading !== null} asChild>
                  <label className="cursor-pointer">
                    {reading ? <LoaderCircle className="animate-spin" /> : <Upload />} {reading ? "Reading…" : "Choose a script file"}
                    <input
                      type="file"
                      className="sr-only"
                      accept=".pdf,.docx,.pptx,.txt,.md,.rtf,.srt,.vtt,.html,.htm"
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        event.target.value = ""
                        if (file) void readScript(file)
                      }}
                    />
                  </label>
                </Button>
                {brief.trim() && <span className="text-sm text-muted-foreground">about {brief.trim().split(/\s+/).length.toLocaleString("en-IN")} words</span>}
              </div>
              {sourceProblem && (
                <p role="alert" className="mt-2 text-sm whitespace-pre-line text-destructive">
                  {sourceProblem}
                </p>
              )}
            </Field>
          )}
          {!own && (
          <>
          <Field
            label="Source material"
            htmlFor="start-link"
            hint="Optional. Documents, YouTube videos, Google Drive links or web pages to take the facts from. Add some and the description below is written for you."
          >
            <div className="flex flex-wrap gap-2">
              <Input
                id="start-link"
                className="min-w-0 flex-1 basis-64"
                value={link}
                placeholder="Paste a YouTube, Google Drive or web link"
                onChange={(event) => setLink(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault()
                    void addLinks()
                  }
                }}
              />
              <Button variant="outline" disabled={!link.trim() || reading !== null} onClick={() => void addLinks()}>
                <Link2 /> Add link
              </Button>
              <Button variant="outline" disabled={reading !== null} asChild>
                <label className="cursor-pointer">
                  <Upload /> Add files
                  <input
                    type="file"
                    multiple
                    className="sr-only"
                    accept=".pdf,.docx,.pptx,.xlsx,.txt,.md,.srt,.vtt,.csv,.html,.htm,.rtf,.json"
                    onChange={(event) => {
                      const files = Array.from(event.target.files ?? [])
                      event.target.value = ""
                      if (files.length) void addSources(files)
                    }}
                  />
                </label>
              </Button>
            </div>
            {reading && (
              <p role="status" className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin" /> <span className="min-w-0 truncate">Reading {reading}…</span>
              </p>
            )}
            {sourceProblem && (
              <p role="alert" className="mt-2 text-sm whitespace-pre-line text-destructive">
                {sourceProblem}
              </p>
            )}
            {sources.length > 0 && (
              <ul className="mt-2 divide-y rounded-lg border">
                {sources.map((source, at) => (
                  <li key={at} className="flex items-center gap-3 px-3 py-2 text-sm">
                    <FileText className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{source.name}</span>
                    <span className="shrink-0 text-muted-foreground">
                      {source.kind} · about {Math.max(1, Math.round(source.chars / 6)).toLocaleString("en-IN")} words
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${source.name}`}
                      onClick={() => setSources((old) => old.filter((_, index) => index !== at))}
                      className="shrink-0 rounded text-muted-foreground outline-none hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <X className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Field>

          <Field
            label="What is the video about?"
            htmlFor="start-brief"
            hint={
              describing
                ? undefined
                : sources.length
                  ? "Written from your source material. Change anything: the script follows what is written here."
                  : "The topic, and any names or numbers that must appear."
            }
          >
            <Textarea
              id="start-brief"
              className={brief.length > 400 ? "min-h-80" : "min-h-32"}
              disabled={describing}
              value={brief}
              placeholder="A promo for FinShield, an app that warns you about suspicious payments. It watches every account, alerts within seconds, and freezes a card with one tap."
              onChange={(event) => setBrief(event.target.value)}
              onBlur={() => void suggest()}
            />
            {describing && (
              <p role="status" className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin" /> {change.trim() ? "Rewriting the description" : "Writing the description from your source material"}… about 30 seconds
              </p>
            )}
            {describeProblem && !describing && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {describeProblem}
              </p>
            )}
            {!describing && sources.length > 0 && !brief.trim() && (
              <Button variant="ghost" size="sm" className="mt-1 -ml-2 text-primary-soft" onClick={() => void describe(sources, true)}>
                <Sparkles /> Write it from the source material
              </Button>
            )}
            {!describing && sources.length > 0 && brief.trim() && (
              <div className="mt-3">
                <label htmlFor="start-change" className="text-sm text-muted-foreground">
                  Want it different? Say what to change.
                </label>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <Input
                    id="start-change"
                    className="min-w-0 flex-1 basis-64"
                    value={change}
                    maxLength={1000}
                    placeholder="Make it for shop owners, and focus on the freeze-card feature"
                    onChange={(event) => setChange(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && change.trim()) {
                        event.preventDefault()
                        void describe(sources, true, change.trim())
                      }
                    }}
                  />
                  <Button variant="outline" disabled={!change.trim()} onClick={() => void describe(sources, true, change.trim())}>
                    <Sparkles /> Rewrite
                  </Button>
                </div>
              </div>
            )}
          </Field>

          </>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {!own && (
            <Field label="How long is the video?" htmlFor="start-seconds">
              <Pick
                id="start-seconds"
                value={seconds}
                onChange={setSeconds}
                options={[
                  ["20", "20 seconds"],
                  ["30", "30 seconds"],
                  ["45", "45 seconds"],
                  ["60", "1 minute"],
                  ["90", "1½ minutes"],
                  ["120", "2 minutes"],
                ]}
              />
            </Field>
            )}
            {/* On a new video the owner chooses the language with the Indian accent, under More choices. */}
            {(own || !owner) && (
            <Field label="Language" htmlFor="start-language" hint={own ? "The language the script is written in." : undefined}>
              <Pick id="start-language" value={language} onChange={setLanguage} options={Object.entries(options.languages)} />
            </Field>
            )}
          </div>
          {kit && !more && (
            <p className="text-sm text-muted-foreground">
              Brand: <span className="font-medium text-foreground">{kit.name}</span>
              {kitChoice === null ? ", because this video is about it" : ""}. Its logo, colours and end card are used.{" "}
              <button type="button" className="rounded text-primary-soft underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50" onClick={() => (own ? setKitId("") : setMore(true))}>
                {own ? "Do not use it" : "Change"}
              </button>
            </p>
          )}
          <Field label="Which shapes do you need?" hint="16:9 for YouTube; 9:16 for Reels, Shorts and WhatsApp status; 4:5 and 1:1 for feeds.">
            <FormatChecks formats={options.formats} chosen={formats} onToggle={(format, on) => setFormats((old) => (on ? [...old, format] : old.filter((item) => item !== format)))} />
          </Field>
        </Section>

        {!own && (
        <button
          type="button"
          aria-expanded={more}
          onClick={() => {
            setMore(!more)
            if (!more && !suggested && (brief.trim().length >= 25 || sources.length)) void suggest(sources, true)
          }}
          className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-primary/30 bg-primary/5 px-5 py-4 text-left outline-none hover:border-primary/60 hover:bg-primary/10 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <SlidersHorizontal className="size-5 shrink-0 text-primary-soft" />
          <span className="font-semibold">More choices</span>
          <span className="min-w-0 flex-1 basis-56 text-sm text-foreground/75">Audience, style, story, voice, brand. Leave them closed and the studio decides.</span>
          <ChevronDown className={more ? "size-5 shrink-0 rotate-180 text-primary-soft" : "size-5 shrink-0 text-primary-soft"} />
        </button>
        )}

        {more && !own && (
          <>
        <Section title="Title and brand">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" htmlFor="start-title" hint="Suggested with the other answers. Change it to your own.">
              <Input
                id="start-title"
                value={title}
                onChange={(event) => {
                  touched.current.add("title")
                  setTitle(event.target.value)
                }}
              />
            </Field>
            <Field
              label="Brand kit"
              htmlFor="start-kit"
              hint={
                <>
                  Its logo and colours are used.{" "}
                  <a href="#brands/new" className="inline-flex items-center gap-1 text-primary-soft underline underline-offset-2">
                    <Palette className="text-brand size-3.5" /> Make one from a website
                  </a>
                </>
              }
            >
              <Pick id="start-kit" value={kitId || AUTO} onChange={(value) => setKitId(value === AUTO ? "" : value)} options={[[AUTO, "None"], ...state!.brands.map((brand) => [brand.id, brand.name] as [string, string])]} />
            </Field>
          </div>
        </Section>

        <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
          {suggesting ? (
            <>
              <LoaderCircle className="size-4 shrink-0 animate-spin text-primary-soft" />
              <span className="min-w-0 flex-1">Suggesting answers… about 10 seconds. You can keep typing.</span>
            </>
          ) : suggested?.problem ? (
            <>
              <span className="min-w-0 flex-1 text-destructive">Suggestions did not arrive: {suggested.problem}</span>
              <Button variant="outline" size="sm" onClick={() => void suggest(sources, true)}>
                <RotateCcw /> Try again
              </Button>
            </>
          ) : suggested ? (
            <>
              <Check className="size-4 shrink-0 text-success" />
              <span className="min-w-0 flex-1">
                {suggested.count} answers are suggested from what you wrote. Change any; your own answers are never replaced.
              </span>
              <Button variant="outline" size="sm" onClick={() => void suggest(sources, true)}>
                <Sparkles /> Suggest again
              </Button>
            </>
          ) : (
            <>
              <Sparkles className="size-4 shrink-0 text-primary-soft" />
              <span className="min-w-0 flex-1">
                Describe the video above and the studio suggests answers to these questions.
              </span>
              <Button variant="outline" size="sm" disabled={!brief.trim() && !sources.length} onClick={() => void suggest(sources, true)}>
                <Sparkles /> Suggest answers
              </Button>
            </>
          )}
        </div>

        <Section title="Who it is for">
          <Field label="Who is the target audience?" htmlFor="start-audience">
            <Input id="start-audience" value={answer("audience")} placeholder="Salaried people in Indian cities, 25 to 45" onChange={(event) => set("audience")(event.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="What should the video achieve?" htmlFor="start-objective">
              <Input id="start-objective" value={answer("objective")} placeholder="Get people to download the app" onChange={(event) => set("objective")(event.target.value)} />
            </Field>
            <Field label="What kind of video is it?" htmlFor="start-category">
              <Pick id="start-category" {...choice("category")} options={CATEGORIES} />
            </Field>
          </div>
        </Section>

        <Section title="Style">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="How long is each scene?" htmlFor="start-scene" hint={`${sceneCount} scenes of about ${sceneSeconds} seconds each.`}>
              <Pick
                id="start-scene"
                value={sceneSeconds}
                onChange={setSceneSeconds}
                options={[
                  ["5", "5 seconds (fast)"],
                  ["8", "8 seconds"],
                  ["10", "10 seconds (suggested)"],
                  ["15", "15 seconds (slow)"],
                ]}
              />
            </Field>
            <Field label="Visual style" htmlFor="start-style">
              <Pick id="start-style" {...choice("style")} options={STYLES} />
            </Field>
            <Field label="How should the story be told?" htmlFor="start-approach">
              <Pick id="start-approach" {...choice("approach")} options={APPROACHES} />
            </Field>
            <Field label="Colours" htmlFor="start-colours" hint="Optional. Names or codes.">
              <Input id="start-colours" value={answer("colours")} placeholder="Navy and orange" onChange={(event) => set("colours")(event.target.value)} />
            </Field>
            <Field label="Captions on screen" htmlFor="start-captions" hint="Most people watch phone videos without sound.">
              <Pick
                id="start-captions"
                value={captionStyle}
                onChange={setCaptions}
                options={[
                  ["highlight", "Word by word, spoken word lit up" + (phone ? " (suggested)" : "")],
                  ["plain", "Plain, a sentence at a time"],
                  ["none", "No captions" + (phone ? "" : " (suggested)")],
                ]}
              />
            </Field>
          </div>
        </Section>

        <Section title="Story">
          <Field label="Key points the video must make" htmlFor="start-points">
            <Textarea id="start-points" className="min-h-20" value={answer("points")} placeholder={"Watches every account\nAlerts within seconds\nFreeze a card with one tap"} onChange={(event) => set("points")(event.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Opening hook" htmlFor="start-hook">
              <Input id="start-hook" value={answer("hook")} placeholder="Is your salary really safe?" onChange={(event) => set("hook")(event.target.value)} />
            </Field>
            <Field label="What should the viewer do at the end?" htmlFor="start-cta">
              <Input id="start-cta" value={answer("cta")} placeholder="Download the app today" onChange={(event) => set("cta")(event.target.value)} />
            </Field>
          </div>
        </Section>

        <Section title="Voice and music">
          {owner && (
            <div className={indian ? "grid gap-4 sm:grid-cols-2" : undefined}>
            <Field
              label="Accent"
              htmlFor="start-accent"
              hint={
                indian
                  ? sarvamReady
                    ? `An Indian voice in ${languageName} from Sarvam AI. It costs about ₹1 to ₹3 a minute; this video may spend up to ₹${INDIAN_VOICE_LIMIT}. Pick the exact speaker later in Voice Studio.`
                    : "Sarvam AI is not connected yet, so recording will stop until its key is added (Settings shows how). Everything else can be done meanwhile."
                  : voices.length
                    ? language.startsWith("en")
                      ? "The built-in voice is free and speaks English with an American or British accent. Choose Indian for an Indian voice or another language."
                      : "The built-in voice is free."
                  : `The built-in voice does not speak ${languageName}. Choose the Indian voice.`
              }
            >
              <Pick
                id="start-accent"
                value={indian ? "indian" : "builtin"}
                onChange={(value) => {
                  setAccent(value)
                  if (value !== "indian") setLanguage("en-IN") // the other languages belong to the Indian voice
                }}
                options={[
                  ["builtin", voices.length ? (language.startsWith("en") ? "American or British (built-in, free)" : "Built-in voice (free)") : "Test tone for now"],
                  ["indian", "Indian (Sarvam AI, paid)" + (sarvamReady ? "" : ", key needed")],
                ]}
              />
            </Field>
            {indian && (
              <Field label="Voice language" htmlFor="start-voice-language" hint="The language the video is written and spoken in.">
                <Pick id="start-voice-language" value={language} onChange={setLanguage} options={Object.entries(options.languages)} />
              </Field>
            )}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Voice" htmlFor="start-gender">
              <Pick
                id="start-gender"
                value={gender || AUTO}
                onChange={(value) => {
                  touched.current.add("gender")
                  setGender(value === AUTO ? "" : value)
                }} options={pick("Female", "Male")} />
            </Field>
            <Field label="Voice age" htmlFor="start-age">
              <Pick id="start-age" {...choice("age")} options={AGES} />
            </Field>
            <Field label="Tone" htmlFor="start-tone">
              <Pick id="start-tone" {...choice("tone")} options={TONES} />
            </Field>
            <Field label="Speaking pace" htmlFor="start-pace">
              <Pick
                id="start-pace"
                value={pace}
                onChange={setPace}
                options={[
                  ["0.9", "Slow and deliberate"],
                  ["1", "Natural"],
                  ["1.1", "Brisk"],
                ]}
              />
            </Field>
            <Field label="Music" htmlFor="start-music">
              <Pick id="start-music" {...choice("music")} options={MUSIC} />
            </Field>
          </div>
          <p className="text-sm text-muted-foreground">
            The studio adds its own music in the style chosen here (or the one the script asks for) and plays the script's sound effects. Change
            either on the Build step.
          </p>
        </Section>
          </>
        )}

        {!voices.length && !indian && (
          <p className="text-sm text-warning">
            The built-in voice does not speak {languageName}, so the video starts with a test tone until you choose a voice.{owner && !own ? " For an Indian voice, open More choices and set Accent to Indian." : ""}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-5">
          <Button
            size="lg"
            disabled={(!brief.trim() && (own || !sources.length)) || !formats.length || working !== null || reading !== null || suggesting || describing}
            onClick={() => void (own ? useOwn() : begin())}
          >
            {working ? <LoaderCircle className="animate-spin" /> : own ? <Check /> : <Sparkles />} {working ?? (own ? "Use this script" : "Write the script")}
          </Button>
          {!own && (
            <Button
              size="lg"
              variant="outline"
              disabled={(!brief.trim() && !sources.length) || !formats.length || working !== null || reading !== null || suggesting || describing}
              onClick={() => void begin(true)}
            >
              <Wand2 className="text-brand" /> Make the whole video
            </Button>
          )}
          <p className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground">
            {own
              ? "Free. Nothing is rewritten. On the next page you review the scenes, then animate each one or add your own clips."
              : "Write the script: free, about a minute or two, and you review it before anything is made. Make the whole video: the studio writes the script, chooses how each scene is drawn, animates, records the voice and builds, about five minutes a scene; you can change anything afterwards."}
          </p>
        </div>
      </div>

      <p className="mt-4 text-sm text-muted-foreground">
        {own ? (
          <>
            No script yet?{" "}
            <a href="#new" className="inline-flex items-center gap-1 font-medium text-primary-soft underline underline-offset-2">
              <Sparkles className="text-brand size-3.5" /> Write one for me
            </a>
          </>
        ) : (
          <>
            Already have a script?{" "}
            <a href="#new/script" className="inline-flex items-center gap-1 font-medium text-primary-soft underline underline-offset-2">
              <FileText className="text-brand size-3.5" /> Use your own script
            </a>
            {" · "}
            <a href="#new/blank" className="inline-flex items-center gap-1 font-medium text-primary-soft underline underline-offset-2">
              <PencilLine className="text-brand size-3.5" /> Start with an empty form
            </a>
          </>
        )}
      </p>
    </div>
  )
}
