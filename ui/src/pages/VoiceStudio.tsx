import { useEffect, useRef, useState, type ReactNode } from "react"
import { BookA, Check, Download, FileText, Hammer, LayoutPanelLeft, LoaderCircle, Lock, Mic, Pause, Play, Plus, SlidersHorizontal, Trash2, TriangleAlert, Volume2 } from "lucide-react"
import { toast } from "sonner"

import { Field, NumberInput, Pick } from "@/components/fields"
import { JobPanel } from "@/components/JobPanel"
import { tone } from "@/components/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Waveform } from "@/components/Waveform"
import { Column, PickProject, WorkspaceHeader, WorkspaceLoading, WorkspaceMissing } from "@/components/workspace"
import { api, type Project, type Scene, type VoiceTake } from "@/lib/api"
import { useProjectDraft } from "@/lib/draft"
import { day, duration } from "@/lib/format"
import { fromRows, spokenSeconds, toRows, type PronunciationRow } from "@/lib/project"
import { useStudio } from "@/lib/studio"
import { cn } from "@/lib/utils"

const DEFAULT_SPEAKER = "default"

export function VoiceStudio({ name, scene }: { name: string | null; scene?: string }) {
  if (!name)
    return <PickProject page="voice-studio" title="Voice Studio" hint="Choose the voice, fix pronunciations, and record or re-record one line at a time." />
  return <Studio key={name} name={name} wanted={scene} />
}

/** The same settings, whatever order they were written in. */
function alike(a: Record<string, unknown>, b: Record<string, unknown>) {
  const flat = (value: Record<string, unknown>) => JSON.stringify(Object.keys(value).sort().map((key) => [key, value[key]]))
  return flat(a) === flat(b)
}

/** "chaitra_kn_narration" reads better as "Chaitra · narration"; short names are just capitalised. */
function speakerLabel(id: string) {
  const [first, , ...style] = id.split("_")
  const person = first.charAt(0).toUpperCase() + first.slice(1)
  return style.length ? `${person} · ${style.join(" ")}` : person
}

/** "af_heart" reads better as "Heart · woman, American". */
function builtinLabel(id: string) {
  const [kind, name = id] = id.split("_")
  const accent = { a: "American", b: "British", h: "Hindi" }[kind[0]] ?? ""
  return `${name.charAt(0).toUpperCase() + name.slice(1)} · ${kind[1] === "m" ? "man" : "woman"}${accent ? ", " + accent : ""}`
}

/** The speakers of a model that can speak a language. Names with a language part (name_kn_style) are filtered by it. */
function speakersFor(all: string[], language: string) {
  const code = language.slice(0, 2)
  return all.filter((id) => {
    const part = id.split("_")[1]
    return !part || part === code || (part === "enhi" && (code === "en" || code === "hi"))
  })
}

/** A line with the words that have a pronunciation marked, so it is clear what the voice will say differently. */
function Marked({ text, words }: { text: string; words: Record<string, string> }) {
  const known = Object.keys(words).filter(Boolean)
  if (!known.length || !text) return <>{text}</>
  const escaped = known.sort((a, b) => b.length - a.length).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])(${escaped.join("|")})(?![\\p{L}\\p{N}_])`, "gu")
  const parts: ReactNode[] = []
  let last = 0
  for (const match of text.matchAll(pattern)) {
    parts.push(text.slice(last, match.index))
    parts.push(
      <mark key={match.index} title={`Said as: ${words[match[0]]}`} className="rounded bg-primary/20 px-0.5 text-inherit underline decoration-primary decoration-dotted underline-offset-2">
        {match[0]}
      </mark>,
    )
    last = match.index + match[0].length
  }
  parts.push(text.slice(last))
  return <>{parts}</>
}

/** An editable written-form / spoken-form table. */
function WordTable({ rows, onChange, examples }: { rows: PronunciationRow[]; onChange: (rows: PronunciationRow[]) => void; examples: [string, string] }) {
  const shown = rows.length ? rows : [{ written: "", spoken: "" }]
  const set = (index: number, patch: Partial<PronunciationRow>) => onChange(shown.map((row, at) => (at === index ? { ...row, ...patch } : row)))
  return (
    <div>
      <ul className="space-y-2">
        {shown.map((row, index) => (
          <li key={index} className="grid grid-cols-[1fr_1fr_2rem] items-center gap-2">
            <Input aria-label="Written" placeholder={examples[0]} value={row.written} onChange={(event) => set(index, { written: event.target.value })} />
            <Input aria-label="Spoken as" placeholder={examples[1]} value={row.spoken} onChange={(event) => set(index, { spoken: event.target.value })} />
            <Button variant="ghost" size="icon" aria-label="Remove this word" className="text-muted-foreground hover:text-destructive" onClick={() => onChange(shown.filter((_, at) => at !== index))}>
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      <Button variant="ghost" size="sm" className="mt-1.5" onClick={() => onChange([...shown, { written: "", spoken: "" }])}>
        <Plus /> Add a word
      </Button>
    </div>
  )
}

function Slider({ id, label, hint, range, value, onChange }: { id: string; label: string; hint: string; range: [number, number, number]; value: number; onChange: (value: number) => void }) {
  const [low, high, normal] = range
  return (
    <Field label={`${label}: ${value.toFixed(2)}${value === normal ? " (normal)" : ""}`} htmlFor={id} hint={hint}>
      <input id={id} type="range" min={low} max={high} step={0.05} value={value} onChange={(event) => onChange(Number(event.target.value))} className="w-full accent-primary" />
    </Field>
  )
}

function Studio({ name, wanted }: { name: string; wanted?: string }) {
  const { state, job, watch, refresh } = useStudio()
  const { details, draft, voices, unsaved, saving, problem, undo, redo, missing, setScene, setProject, save, reload } = useProjectDraft(name)
  const [previewKey, setPreviewKey] = useState<string | null>(null)
  /** The attempt being played from the Attempts list, and the player that plays it. */
  const [playingKey, setPlayingKey] = useState<string | null>(null)
  const player = useRef<HTMLAudioElement | null>(null)
  useEffect(() => () => player.current?.pause(), [])
  const [ownRows, setOwnRows] = useState<PronunciationRow[] | null>(null)
  const [sharedRows, setSharedRows] = useState<PronunciationRow[] | null>(null)
  const [savingWords, setSavingWords] = useState(false)

  const sceneId = draft ? (draft.scenes.find((item) => item.id === wanted) ?? draft.scenes[0]).id : null
  const inUseKey = sceneId ? (voices[sceneId]?.in_use ?? null) : null
  useEffect(() => setPreviewKey(null), [sceneId, inUseKey])

  if (missing) return <WorkspaceMissing message={missing} />
  if (!draft || !details || !sceneId) return <WorkspaceLoading />

  const options = state!.options
  const scenes = draft.scenes
  const index = scenes.findIndex((item) => item.id === sceneId)
  const scene = scenes[index]
  const locked = Boolean(scene.approved)
  const said = voices[scene.id] ?? { spoken: "", in_use: null, takes: [] }
  const inUse = said.takes.find((take) => take.key === said.in_use) ?? null
  const preview = said.takes.find((take) => take.key === previewKey && take.exists) ?? inUse ?? [...said.takes].reverse().find((take) => take.exists) ?? null
  const busy = saving || job.running
  const mine = job.project === name && job.status !== "idle"

  const provider = draft.voice.provider
  const sarvam = provider === "sarvam"
  // The built-in voice runs on this computer: free, English and Hindi.
  const builtin = provider === "kokoro"
  const builtinVoices = options.builtin_voices[draft.language] ?? []
  const params = draft.voice.params ?? {}
  const speakers = sarvam ? speakersFor(options.speakers[draft.voice.model] ?? [], draft.language) : []
  const speaker = typeof params.speaker === "string" && params.speaker ? params.speaker : DEFAULT_SPEAKER
  const price = options.prices.sarvam[draft.voice.model]
  const eleven = provider === "elevenlabs"
  const elevenPrice = options.elevenlabs.usd_per_1000_chars[draft.voice.model]
  const lineCost = (text: string) =>
    sarvam && price != null ? `₹${((text.length / 10000) * price).toFixed(3)}` : eleven && elevenPrice != null ? `US$${((text.length / 1000) * elevenPrice).toFixed(3)}` : "free"
  const characters = scenes.reduce((sum, item) => sum + item.narration.trim().length, 0)
  const unrecorded = scenes.filter((item) => !voices[item.id]?.in_use).length

  const own = ownRows ?? toRows(draft.pronunciation)
  const shared = sharedRows ?? toRows(state!.dictionary)
  // A video's own entry for a word wins over the shared one, as in the build.
  const words = { ...fromRows(shared), ...fromRows(own) }
  const languageName = options.languages[draft.language] || draft.language

  const select = (id: string) => {
    window.location.hash = `voice-studio/${name}/${id}`
  }
  const setParam = (key: string, value: unknown) => setProject({ voice: { ...draft.voice, params: { ...params, [key]: value } } })
  const withScene = (patch: Partial<Scene>): Project => ({ ...draft, scenes: scenes.map((item) => (item.id === scene.id ? { ...item, ...patch } : item)) })

  async function start() {
    const result = await api.act(name, "voice", false)
    if (!result.ok) toast.error(result.problems.join(" "))
    else watch(name, "voice")
  }

  /** Records every line that has no recording for its words and voice as they are now. */
  async function recordMissing() {
    if (unsaved && !(await save())) return
    await start()
  }

  /** Records this line: a first recording, or one more take when it already has one. Other lines are left alone. */
  async function record() {
    if (unsaved && !(await save())) return
    const now = (await api.voice(name))[scene.id]
    if (now?.in_use) {
      const highest = Math.max(...now.takes.filter((take) => take.same).map((take) => take.take))
      if (!(await save(withScene({ voice_take: highest + 1 })))) return
    }
    await start()
  }

  /** Attempts are numbered as they are listed, oldest first: the stored number starts again whenever the words or the voice change. */
  const numberOf = (take: VoiceTake) => said.takes.findIndex((item) => item.key === take.key) + 1
  /** Recorded in the voice as it is set now? Then it can be used whatever its words were. */
  const sameVoice = (take: VoiceTake) =>
    take.provider === draft.voice.provider && take.model === draft.voice.model && alike(take.params ?? {}, params) && (take.language ?? draft.language) === draft.language

  function play(take: VoiceTake) {
    player.current?.pause()
    if (playingKey === take.key) {
      setPlayingKey(null)
      return
    }
    const audio = new Audio(`/voice/${take.key}.wav`)
    audio.onended = audio.onerror = () => setPlayingKey((now) => (now === take.key ? null : now))
    player.current = audio
    setPlayingKey(take.key)
    setPreviewKey(take.key)
    void audio.play().catch(() => setPlayingKey(null))
  }

  /** Puts an attempt into the video. One recorded with other words is used by having the voice say exactly those words again. */
  async function useTake(take: VoiceTake) {
    const patch: Partial<Scene> = take.same ? { voice_take: take.take } : { voice_take: take.take, tts_text: take.text }
    if (await save(withScene(patch))) toast.success(`Attempt ${numberOf(take)} will be used in the video`)
  }

  async function saveShared() {
    setSavingWords(true)
    const result = await api.saveDictionary(fromRows(shared))
    setSavingWords(false)
    if (!result.ok) {
      toast.error(result.problems.join(" "))
      return
    }
    setSharedRows(null)
    await refresh()
    await reload()
    toast.success("Shared dictionary saved", { description: "Lines that contain a changed word need recording again." })
  }
  const sharedChanged = JSON.stringify(fromRows(shared)) !== JSON.stringify(state!.dictionary)

  return (
    <>
      <WorkspaceHeader page="voice-studio" title="Voice Studio" name={name} projectTitle={draft.title} unsaved={unsaved} saving={saving} problem={problem} undo={undo} redo={redo} busy={busy} onSave={() => void save()}>
        <Button variant="outline" asChild>
          <a href={`#storyboard/${name}/${scene.id}`}>
            <LayoutPanelLeft /> Storyboard
          </a>
        </Button>
        <Button variant="outline" disabled={busy || (!unsaved && unrecorded === 0)} onClick={() => void recordMissing()}>
          <Mic /> {unrecorded === 0 && !unsaved ? "All lines recorded" : "Record what is missing"}
        </Button>
      </WorkspaceHeader>

      <div className="grid items-start gap-4 wide:grid-cols-[minmax(0,1fr)_310px_340px]">
        <Column
          icon={FileText}
          title={`Script · ${languageName}`}
          action={
            <span className="font-mono text-xs text-muted-foreground">
              {characters} characters · about {duration(scenes.reduce((sum, item) => sum + spokenSeconds(item.narration), 0))}
            </span>
          }
        >
          <ol className="space-y-1.5" aria-label="Lines">
            {scenes.map((item, at) => {
              const on = item.id === scene.id
              const recorded = Boolean(voices[item.id]?.in_use)
              return (
                <li key={item.id} className={cn("rounded-lg border border-transparent", on && "border-primary/60 bg-primary/10")}>
                  <div className="flex gap-2.5 p-2">
                    <span className="mt-1 w-5 shrink-0 text-center font-mono text-xs text-muted-foreground">{at + 1}</span>
                    <div className="min-w-0 flex-1">
                      {on ? (
                        <>
                          <Textarea
                            aria-label={`Line ${at + 1} narration`}
                            lang={draft.language}
                            disabled={locked}
                            className="min-h-20 bg-card"
                            value={item.narration}
                            onChange={(event) => setScene(item.id, { narration: event.target.value })}
                          />
                          {Object.keys(words).length > 0 && item.narration.trim() && (
                            <p lang={draft.language} className="mt-1.5 text-sm text-muted-foreground">
                              <Marked text={item.narration} words={words} />
                            </p>
                          )}
                        </>
                      ) : (
                        <button type="button" lang={draft.language} onClick={() => select(item.id)} className="block w-full rounded text-left outline-none hover:text-primary-soft focus-visible:ring-3 focus-visible:ring-ring/50">
                          {item.narration.trim() ? <Marked text={item.narration} words={words} /> : <span className="text-muted-foreground">No narration yet</span>}
                        </button>
                      )}
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 font-mono text-xs text-muted-foreground">
                        <span>{item.narration.trim().length} characters</span>
                        {recorded ? (
                          <span className="inline-flex items-center gap-1 text-success">
                            <Check className="size-3" /> Recorded
                          </span>
                        ) : (
                          <span className="text-warning">Needs recording</span>
                        )}
                        {item.approved && (
                          <span className="inline-flex items-center gap-1 text-success">
                            <Lock className="size-3" /> Approved
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
          <p className="mt-3 text-[0.82rem] text-muted-foreground">
            One line per scene. Underlined words have a pronunciation; hover to see how they are said. To add, remove or reorder lines use the Storyboard.
          </p>
        </Column>

        <div className="min-w-0 space-y-4">
          <Column icon={SlidersHorizontal} title="Voice">
            <div className="space-y-4">
              <Field label="Voice" htmlFor="vs-provider">
                <Pick
                  id="vs-provider"
                  value={provider}
                  onChange={(value) => setProject({ voice: { provider: value, model: options.voice[value]?.models[0] ?? "" } })}
                  options={Object.entries(options.voice).map(([key, option]) => [key, option.label + ((key === "sarvam" && !state!.integrations.sarvam) || (key === "elevenlabs" && !state!.integrations.fal) ? " (key needed)" : "")])}
                />
              </Field>
              <Field label="Voice model" htmlFor="vs-model">
                <Pick
                  id="vs-model"
                  value={draft.voice.model}
                  // Speaker names differ between models, so the speaker starts again.
                  onChange={(model) => setProject({ voice: { ...draft.voice, model, params: { ...params, speaker: undefined } } })}
                  options={(options.voice[provider]?.models ?? []).map((model) => [model, model])}
                />
              </Field>
              {builtin ? (
                builtinVoices.length ? (
                  <>
                    <Field label="Speaker" htmlFor="vs-builtin-speaker" hint={`${builtinVoices.length} voices for ${languageName}. Free, and made on this computer.`}>
                      <Pick
                        id="vs-builtin-speaker"
                        value={typeof params.speaker === "string" && params.speaker ? params.speaker : builtinVoices[0]}
                        onChange={(value) => setParam("speaker", value === builtinVoices[0] ? undefined : value)}
                        options={builtinVoices.map((id) => [id, builtinLabel(id)] as [string, string])}
                      />
                    </Field>
                    <Slider
                      id="vs-builtin-pace"
                      label="Speed"
                      hint="1 is normal; lower is slower."
                      range={options.controls.pace}
                      value={typeof params.pace === "number" ? params.pace : 1}
                      onChange={(value) => setParam("pace", value === 1 ? undefined : value)}
                    />
                  </>
                ) : (
                  <p className="flex items-start gap-2 text-sm text-warning">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" /> The built-in voice speaks English and Hindi only, so it cannot say {languageName}. Choose Sarvam AI, or the
                    test tone to check timing.
                  </p>
                )
              ) : eleven ? (
                <>
                  <Field label="Speaker" htmlFor="vs-eleven-speaker" hint={`${options.elevenlabs.voices.length} voices. Record one line with two or three of them and keep the one you like.`}>
                    <Pick
                      id="vs-eleven-speaker"
                      value={typeof params.speaker === "string" && params.speaker ? params.speaker : options.elevenlabs.voices[0]}
                      onChange={(value) => setParam("speaker", value === options.elevenlabs.voices[0] ? undefined : value)}
                      options={options.elevenlabs.voices.map((id) => [id, `${id} (${options.elevenlabs.women.includes(id) ? "woman" : "man"})`] as [string, string])}
                    />
                  </Field>
                  <Slider
                    id="vs-eleven-stability"
                    label="Steadiness"
                    hint="Lower is more expressive and varies more between attempts; higher is an even, corporate read."
                    range={options.elevenlabs.stability}
                    value={typeof params.stability === "number" ? params.stability : options.elevenlabs.stability[2]}
                    onChange={(value) => setParam("stability", value === options.elevenlabs.stability[2] ? undefined : value)}
                  />
                  <Slider
                    id="vs-eleven-pace"
                    label="Speed"
                    hint="1 is normal; lower is slower."
                    range={options.controls.pace}
                    value={typeof params.pace === "number" ? params.pace : 1}
                    onChange={(value) => setParam("pace", value === 1 ? undefined : value)}
                  />
                  <Field label="Spending limit for one build (dollars)" htmlFor="vs-usd" hint={`Recording the whole script once costs about ${lineCost("x".repeat(characters))}. This limit also covers paid pictures.`}>
                    <NumberInput id="vs-usd" min={0} step={0.5} value={draft.budget.usd} onChange={(usd) => setProject({ budget: { ...draft.budget, usd } })} />
                  </Field>
                  <p className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                    <span>
                      ElevenLabs is paid for through your fal.ai account.{" "}
                      {state!.integrations.fal ? "If its balance is empty, recording stops with a message; top up at fal.ai/dashboard/billing." : "The fal.ai key is missing from the keys file, so recording will stop with an error."}
                    </span>
                  </p>
                </>
              ) : sarvam ? (
                <>
                  <Field
                    label="Speaker"
                    htmlFor="vs-speaker"
                    hint={speakers.length ? `${speakers.length} voices for ${languageName} in this model.` : undefined}
                  >
                    <Pick
                      id="vs-speaker"
                      value={speaker}
                      onChange={(value) => setParam("speaker", value === DEFAULT_SPEAKER ? undefined : value)}
                      options={[[DEFAULT_SPEAKER, "Sarvam's default voice"], ...speakers.map((id) => [id, speakerLabel(id)] as [string, string])]}
                    />
                  </Field>
                  {!speakers.length && (
                    <p className="flex items-start gap-2 text-sm text-warning">
                      <TriangleAlert className="mt-0.5 size-4 shrink-0" /> This model has no {languageName} voices listed. Choose the other model.
                    </p>
                  )}
                  <Slider
                    id="vs-pace"
                    label="Speed"
                    hint="1 is normal; lower is slower."
                    range={options.controls.pace}
                    value={typeof params.pace === "number" ? params.pace : options.controls.pace[2]}
                    onChange={(value) => setParam("pace", value === options.controls.pace[2] ? undefined : value)}
                  />
                  <Slider
                    id="vs-temperature"
                    label="Expressiveness"
                    hint="Higher is livelier and varies more between attempts; lower is steadier."
                    range={options.controls.temperature}
                    value={typeof params.temperature === "number" ? params.temperature : options.controls.temperature[2]}
                    onChange={(value) => setParam("temperature", value === options.controls.temperature[2] ? undefined : value)}
                  />
                  <Field label="Spending limit for one build (rupees)" htmlFor="vs-inr" hint={`Recording the whole script once costs about ${lineCost("x".repeat(characters))}.`}>
                    <NumberInput id="vs-inr" min={0} step={1} value={draft.budget.inr} onChange={(inr) => setProject({ budget: { ...draft.budget, inr } })} />
                  </Field>
                  {!state!.integrations.sarvam && (
                    <p className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning">
                      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                      <span>
                        Sarvam is not connected yet, so recording will stop with an error. <a href="#settings" className="underline underline-offset-2">Settings</a> shows the line to add to the keys file.
                      </span>
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  The free test voice is a plain tone as long as each line would take to say. Use it to check timing; choose the built-in voice or Sarvam AI for a
                  real voice.
                </p>
              )}
              <p className="text-[0.82rem] text-muted-foreground">Changing the voice, speaker, speed or expressiveness means every line is recorded again at the next build.</p>
            </div>
          </Column>

          <Column icon={BookA} title="Pronunciation">
            <h3 className="text-sm font-semibold">This video</h3>
            <p className="mt-0.5 mb-2 text-[0.82rem] text-muted-foreground">Captions keep the written form; the voice says the spoken form.</p>
            <WordTable
              rows={own}
              examples={["GST", "gee ess tee"]}
              onChange={(rows) => {
                setOwnRows(rows)
                setProject({ pronunciation: fromRows(rows) })
              }}
            />
            <h3 className="mt-5 border-t pt-4 text-sm font-semibold">Every video</h3>
            <p className="mt-0.5 mb-2 text-[0.82rem] text-muted-foreground">Brand names and other words that should always be said the same way.</p>
            <WordTable rows={shared} examples={["SPINTeQ", "spin tek"]} onChange={setSharedRows} />
            <Button variant="outline" size="sm" className="mt-2" disabled={!sharedChanged || savingWords || busy} onClick={() => void saveShared()}>
              {savingWords ? <LoaderCircle className="animate-spin" /> : <Check />} Save shared dictionary
            </Button>
          </Column>
        </div>

        <div className="min-w-0 space-y-4">
          <Column icon={Volume2} title={`Line ${index + 1}${preview ? ` · Attempt ${numberOf(preview)}` : ""}`}>
            {locked && (
              <p className="mb-3 flex items-center gap-2 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
                <Lock className="size-4 shrink-0" /> Approved and locked. Unlock it in the Storyboard to change it.
              </p>
            )}
            {preview ? (
              <>
                <Waveform source={`/voice/${preview.key}.wav`} label={`line ${index + 1}, attempt ${numberOf(preview)}`} />
                <p className="mt-2 font-mono text-xs text-muted-foreground">
                  {[preview.model, typeof preview.params.speaker === "string" ? speakerLabel(preview.params.speaker) : null, duration(preview.seconds), day(preview.created), preview.cost.inr ? `₹${preview.cost.inr}` : "free"]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {preview.key === said.in_use ? (
                    <Badge className={tone.success}>
                      <Check /> Used in the next build
                    </Badge>
                  ) : sameVoice(preview) && !unsaved ? (
                    <Button size="sm" disabled={busy || locked} onClick={() => void useTake(preview)}>
                      <Check /> Use this attempt
                    </Button>
                  ) : (
                    <Badge className={tone.muted}>{sameVoice(preview) ? "Save first to choose it" : "Recorded in a different voice"}</Badge>
                  )}
                  <Button asChild variant="outline" size="sm">
                    <a href={`/voice/${preview.key}.wav?download=${encodeURIComponent(`${name}_${scene.id}_take${preview.take}.wav`)}`}>
                      <Download /> WAV
                    </a>
                  </Button>
                </div>
                {!preview.same && <p className="mt-3 rounded-lg border bg-panel px-3 py-2 text-sm">It says: {preview.text}</p>}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">This line has not been recorded yet.</p>
            )}

            <div className="mt-4 border-t pt-4">
              <p className="text-sm font-medium">What the voice is given</p>
              <p lang={draft.language} className="mt-1 text-sm text-muted-foreground">
                {unsaved ? "Save to see the words with your changes applied." : said.spoken || "Nothing yet."}
              </p>
              <Field label="Say it exactly like this (optional)" htmlFor="vs-tts" className="mt-3" hint="Replaces the narration for the voice only, when a pronunciation entry is not enough. Captions still show the narration.">
                <Textarea id="vs-tts" lang={draft.language} disabled={locked} className="min-h-16" value={scene.tts_text ?? ""} onChange={(event) => setScene(scene.id, { tts_text: event.target.value })} />
              </Field>
            </div>

            <Button size="lg" className="mt-4 w-full" disabled={busy || locked || !scene.narration.trim()} onClick={() => void record()}>
              {job.running && mine ? <LoaderCircle className="animate-spin" /> : <Mic />}
              {inUse && !unsaved ? "Record it again" : "Record this line"}
            </Button>
            <p className="mt-2 text-[0.82rem] text-muted-foreground">
              About {lineCost(scene.tts_text?.trim() || scene.narration)} for this line. Lines that are already recorded are not recorded again, and earlier attempts are kept.
              {sarvam || eleven ? " Recording stops rather than go over the spending limit." : ""}
            </p>
          </Column>

          {said.takes.length > 1 && (
            <Column icon={Mic} title="Attempts" action={<span className="font-mono text-xs text-muted-foreground">{said.takes.length}</span>}>
              <p className="mb-3 text-sm text-muted-foreground">Play each recording, then press Use this on the one you want in the video. Switching is free.</p>
              <ul className="space-y-2">
                {said.takes.map((take, at) => {
                  const used = take.key === said.in_use
                  const playing = playingKey === take.key
                  return (
                    <li key={take.key} className={cn("rounded-lg border px-2.5 py-2", used ? "border-success/40 bg-success/10" : preview?.key === take.key ? "border-primary/60 bg-primary/10" : "bg-card")}>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          disabled={!take.exists}
                          aria-label={playing ? `Stop attempt ${at + 1}` : `Play attempt ${at + 1}`}
                          onClick={() => play(take)}
                          className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:bg-muted disabled:text-muted-foreground"
                        >
                          {playing ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 translate-x-px fill-current" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">Attempt {at + 1}</p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {duration(take.seconds)} · {day(take.created)}
                          </p>
                        </div>
                        {!take.exists ? (
                          <span className="shrink-0 text-xs text-muted-foreground">File gone</span>
                        ) : used ? (
                          <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-success">
                            <Check className="size-4" /> In the video
                          </span>
                        ) : !sameVoice(take) ? (
                          <span className="shrink-0 text-xs text-muted-foreground">Different voice</span>
                        ) : (
                          <Button size="sm" variant="outline" disabled={busy || locked || unsaved} title={unsaved ? "Save your changes first" : undefined} onClick={() => void useTake(take)}>
                            <Check /> Use this
                          </Button>
                        )}
                      </div>
                      {!take.same && take.text && (
                        <p lang={draft.language} className="mt-1.5 line-clamp-2 pl-[2.625rem] text-xs text-muted-foreground" title={take.text}>
                          Says: {take.text}
                        </p>
                      )}
                    </li>
                  )
                })}
              </ul>
            </Column>
          )}

          {mine && (
            <Column icon={Hammer} title="Progress">
              <JobPanel job={job} name={name} estimate={details.estimate?.total} busy={busy} onApprove={() => void start()} />
            </Column>
          )}
        </div>
      </div>
    </>
  )
}
