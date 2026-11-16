import type { BrandKit, Design, EndCard, Project, ProjectDetails, Scene } from "./api"
import { tidyPlan, tidyScenePlan } from "./script"

export type PronunciationRow = { written: string; spoken: string }

/** How loud background music plays when the owner has not moved the slider (decibels). */
export const DEFAULT_MUSIC_DB = -14

export function blankProject(): Project {
  return {
    schema_version: 1,
    product: "",
    cut: "promo",
    version: 1,
    title: "",
    language: "en-IN",
    formats: ["16x9", "9x16"],
    whatsapp_formats: [],
    burned_captions: ["9x16"],
    end_card: { headline: "" },
    brand: {},
    budget: { usd: 0, inr: 0 },
    voice: { provider: "dryrun", model: "tone" },
    picture: { provider: "dryrun", model: "card" },
    pronunciation: {},
    scenes: [{ id: "s01", narration: "", visual: { prompt: "" } }],
  }
}

/** Fill in the optional groups so the form always has something to bind to. */
export function fromSaved(saved: ProjectDetails["project"]): Project {
  const project = structuredClone(saved) as unknown as Project
  project.pronunciation ||= {}
  project.whatsapp_formats ||= []
  project.burned_captions ||= []
  project.end_card ||= { headline: "" }
  project.brand ||= {}
  return project
}

export function toRows(pronunciation: Record<string, string>): PronunciationRow[] {
  return Object.entries(pronunciation).map(([written, spoken]) => ({ written, spoken }))
}

export function fromRows(rows: PronunciationRow[]): Record<string, string> {
  return Object.fromEntries(
    rows.map((row) => [row.written.trim(), row.spoken.trim()]).filter(([written, spoken]) => written && spoken),
  )
}

/** Fresh ids s01, s02… in order. Only for a brand-new list of scenes (a written script). */
export function renumber(scenes: Scene[]): Scene[] {
  return scenes.map((scene, index) => ({ ...scene, id: "s" + String(index + 1).padStart(2, "0") }))
}

/**
 * An id no scene has used yet. A scene keeps its id for life: clips and voice lines are stored under it,
 * so moving or removing other scenes must never change it (that would make, and charge for, new clips).
 */
export function nextId(scenes: Scene[]): string {
  const highest = Math.max(0, ...scenes.map((scene) => Number(scene.id.slice(1)) || 0))
  return "s" + String(highest + 1).padStart(2, "0")
}

/** A new empty scene to add to `scenes`. */
export function blankScene(scenes: Scene[]): Scene {
  return { id: nextId(scenes), narration: "", visual: { prompt: "" } }
}

/** Roughly how long a line takes to say, in seconds (the same pace the script writer assumes). */
export function spokenSeconds(narration: string): number {
  return Math.max(1, Math.round((narration.trim().length / 14) * 10) / 10)
}

/** True when the video sets any end-card field of its own. */
export function ownEndCard(card: EndCard): boolean {
  return Boolean(card.headline || card.subline || card.cta || card.seconds)
}

/**
 * The end card this video will get: its own fields, with the brand kit filling the empty ones.
 * The form shows exactly this, and `clean` saves exactly this when the video overrides anything.
 */
export function endCardWith(card: EndCard, kit?: BrandKit | null): EndCard {
  const base = kit?.end_card ?? {}
  return {
    headline: card.headline || base.headline || "",
    subline: card.subline || base.subline,
    cta: card.cta || base.cta,
    seconds: card.seconds || base.seconds,
  }
}

/**
 * What is sent to the back end: empty optional fields are removed, exactly as the old page did,
 * so a chosen brand kit can supply them. `kit` is the chosen brand kit, if it still exists.
 */
/**
 * Whatever was typed, as the word used in file names and release tags: lowercase English letters and
 * digits only ("FinShield CRM" becomes "finshieldcrm"). Empty when nothing usable was typed.
 */
export function fileWord(text: string, limit: number): string {
  return text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, limit)
}

export function clean(project: Project, kit?: BrandKit | null): Record<string, unknown> {
  const p = structuredClone(project) as Project & Record<string, unknown>
  const out = p as Record<string, unknown>
  // The owner types any name; the file-name form is worked out here. A saved video's words are already in that form.
  p.product = fileWord(p.product, 24) || fileWord(p.title, 24)
  p.cut = fileWord(p.cut, 16) || "main"
  if (p.transition !== "dip") delete out.transition
  const plan = tidyPlan(p.script)
  if (plan) p.script = plan
  else delete out.script
  if (p.characters) {
    const people = p.characters.map((person) => ({ name: person.name.trim(), description: person.description.trim() })).filter((person) => person.name || person.description)
    if (people.length) p.characters = people
    else delete out.characters
  }
  const names = new Set((p.characters ?? []).map((person) => person.name))
  p.scenes.forEach((scene) => {
    const cast = (scene.cast ?? []).filter((name) => names.has(name))
    if (cast.length) scene.cast = cast
    else delete scene.cast
  })
  if (p.thumbnail) {
    const texts = (p.thumbnail.texts ?? [])
      .map((text) => ({ headline: text.headline.trim(), ...(text.cta?.trim() ? { cta: text.cta.trim() } : {}) }))
      .filter((text) => text.headline)
    if (texts.length) p.thumbnail.texts = texts
    else delete p.thumbnail.texts
    if (!p.thumbnail.in_video) {
      delete p.thumbnail.in_video
      delete p.thumbnail.seconds
    }
    if (!p.thumbnail.choice) delete p.thumbnail.choice
    if (!Object.keys(p.thumbnail).length) delete out.thumbnail
  }
  if (!p.brand_kit) delete out.brand_kit
  if (!p.logo) delete out.logo
  if (!p.sound_effects) delete out.sound_effects
  if (!p.music?.file) delete out.music
  else if (p.music.volume_db === undefined || p.music.volume_db === DEFAULT_MUSIC_DB) delete p.music.volume_db
  if (!p.whatsapp_formats.length) delete out.whatsapp_formats
  if (!p.burned_captions.length) {
    delete out.burned_captions
    delete out.caption_style
  }
  // A video's own end card replaces the kit's as a whole, so an override carries the kit's other lines with it.
  if (p.brand_kit && kit && ownEndCard(p.end_card)) p.end_card = endCardWith(p.end_card, kit)
  if (!p.end_card.headline) delete out.end_card
  else {
    if (!p.end_card.subline) delete p.end_card.subline
    if (!p.end_card.cta) delete p.end_card.cta
    if (!p.end_card.seconds) delete p.end_card.seconds
  }
  if (!Object.keys(p.brand).length) delete out.brand
  if (!Object.keys(p.pronunciation).length) delete out.pronunciation
  if (p.voice.params) {
    // Empty settings are left out, so the voice service uses its own default and old recordings stay valid.
    const kept = Object.entries(p.voice.params).filter(([, value]) => value !== "" && value !== null && value !== undefined)
    if (kept.length) p.voice.params = Object.fromEntries(kept)
    else delete p.voice.params
  }
  p.scenes.forEach((scene) => {
    if (!scene.min_duration) delete scene.min_duration
    if (!scene.voice_take || scene.voice_take <= 1) delete scene.voice_take
    if (!scene.tts_text?.trim()) delete scene.tts_text
    else scene.tts_text = scene.tts_text.trim()
    if (!scene.picture_take || scene.picture_take <= 1) delete scene.picture_take
    if (!scene.approved) delete scene.approved
    if (!scene.final) delete scene.final
    if (scene.made_with !== "flow" && scene.made_with !== "veo" && scene.made_with !== "own") delete scene.made_with
    const detail = tidyScenePlan(scene.plan)
    if (detail) scene.plan = detail
    else delete scene.plan
    if (!scene.notes?.trim()) delete scene.notes
    else scene.notes = scene.notes.trim()
    if (scene.direction) {
      const filled = Object.entries(scene.direction).filter(([, value]) => value?.trim())
      if (filled.length) scene.direction = Object.fromEntries(filled.map(([key, value]) => [key, value!.trim()]))
      else delete scene.direction
    }
    if (!scene.visual.file) delete scene.visual.file
    if (!scene.visual.still) delete scene.visual.still
    if (scene.visual.design) scene.visual.design = tidyDesign(scene.visual.design)
    else delete scene.visual.design
    // With the owner's own file or a designed scene the description is optional;
    // without either it stays, so an empty one is reported.
    if ((scene.visual.file || scene.visual.design) && !scene.visual.prompt) delete scene.visual.prompt
  })
  return out
}

export const MIN_POINTS = 2
export const MAX_POINTS = 5

const trimmed = (value: unknown) => (typeof value === "string" ? value.trim() : "")

/**
 * A designed scene as it is saved: only the fields its template uses, with spaces trimmed and
 * empty optional fields and empty points left out. Required fields stay even when empty,
 * so `designProblems` (and the back end) can say what is missing.
 */
export function tidyDesign(design: Design): Design {
  const optional = (key: "subline" | "note" | "caption") => (trimmed(design[key]) ? { [key]: trimmed(design[key]) } : {})
  // The scene's own animation stays with it whatever its plain layout is.
  const code = design.code ? { code: design.code } : {}
  switch (design.template) {
    case "bullets":
      return { template: "bullets", heading: trimmed(design.heading), items: (design.items ?? []).map(trimmed).filter(Boolean), ...code }
    case "stat":
      return { template: "stat", value: trimmed(design.value), label: trimmed(design.label), ...optional("note"), ...code }
    case "screenshot":
      return { template: "screenshot", image: trimmed(design.image), ...optional("caption") }
    default:
      return { template: "title", headline: trimmed(design.headline), ...optional("subline"), ...code }
  }
}

/** What is still missing from each designed scene, in words the owner can act on. Empty when all are complete. */
export function designProblems(project: Project): string[] {
  const problems: string[] = []
  project.scenes.forEach((scene, index) => {
    if (!scene.visual.design) return
    const design = tidyDesign(scene.visual.design)
    const say = (missing: string) => problems.push(`Scene ${index + 1}: the designed scene needs ${missing}.`)
    if (design.template === "title") {
      if (!design.headline) say("a headline")
    } else if (design.template === "bullets") {
      if (!design.heading) say("a heading")
      const points = design.items?.length ?? 0
      if (points < MIN_POINTS) say(`at least ${MIN_POINTS} points (it has ${points})`)
      else if (points > MAX_POINTS) say(`no more than ${MAX_POINTS} points (it has ${points})`)
    } else if (design.template === "stat") {
      if (!design.value) say("a number, such as 95%")
      if (!design.label) say("a label that says what the number means")
    } else if (!design.image) say("a picture of your screen")
  })
  return problems
}
