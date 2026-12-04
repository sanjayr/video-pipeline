/**
 * The sections of a full production script, as the studio keeps them. The same table is in
 * pipeline/writer.py (PLAN and SCENE_PLAN); keep the two in step.
 */

/** The video-wide part of the script: section -> field -> text, plus the final checklist. */
export type ScriptPlan = { checklist?: string[] } & { [section: string]: Record<string, string> | string[] | undefined }

/** What the script says about one scene, beside its narration, instructions and on-screen design. */
export type ScenePlan = Partial<
  Record<"title" | "progression" | "purpose" | "content" | "animation" | "continuity" | "shot" | "camera_angle" | "shot_type" | "composition" | "movement" | "prompt" | "dialogue" | "lower_third" | "sound" | "transition", string>
>

export const PLAN_SECTIONS: [key: string, title: string, fields: [field: string, label: string][]][] = [
  ["overview", "Project overview", [["objective", "Objective"], ["audience", "Target audience"], ["category", "Video category"], ["platform", "Platform"]]],
  ["creative", "Creative direction", [["concept", "Concept"], ["theme", "Theme"], ["storytelling", "Storytelling approach"], ["mood", "Mood"]]],
  ["messaging", "Audience and messaging", [["pain_points", "Pain points"], ["key_message", "Key message"], ["talking_points", "Key talking points"], ["cta", "Call to action"]]],
  ["story", "Story architecture", [["hook", "Opening hook"], ["beginning", "Introduction"], ["middle", "Development"], ["climax", "Turning point"], ["ending", "Resolution"], ["conclusion", "Conclusion"]]],
  ["style", "Visual style guide", [["video_style", "Video style"], ["palette", "Colour palette"], ["lighting", "Lighting"], ["camera", "Camera style"], ["textures", "Textures"], ["references", "References"]]],
  ["audio", "Audio direction", [["genre", "Music genre"], ["mood", "Music mood"], ["bpm", "Tempo (BPM)"], ["instruments", "Instruments"], ["progression", "Music progression"], ["ambience", "Ambient sounds"], ["transitions", "Audio transitions"]]],
  ["voiceover", "Voiceover direction", [["voice", "Voice type"], ["gender", "Voice gender"], ["age", "Voice age"], ["accent", "Language and accent"], ["delivery", "Tone and emotion"], ["pacing", "Speaking pace"]]],
  ["consistency", "Characters and assets", [["characters", "Characters"], ["products", "Products"], ["locations", "Locations"], ["props", "Props"], ["logos", "Logos"]]],
  ["editing", "Editing instructions", [["cuts", "Cuts"], ["pacing", "Pacing"], ["effects", "Effects"], ["overlays", "Overlays"], ["typography", "Typography"], ["continuity", "Continuity"]]],
]

export const SCENE_PLAN_FIELDS: [field: keyof ScenePlan, label: string, hint: string][] = [
  ["title", "Scene title", "A short name for the scene"],
  ["purpose", "Purpose", "What this scene must achieve"],
  ["content", "Content", "The facts, figures, steps and examples this scene tells, written out in full"],
  ["animation", "Animation", "What is drawn and how it moves, in the order it happens"],
  ["continuity", "Continuity", "What it takes from the scene before and leaves for the next"],
  ["progression", "Visual progression", "How the picture develops from the first moment to the last"],
  ["dialogue", "Dialogue", "Words spoken on camera by a person, not the narrator. Empty when only the narrator speaks"],
  ["camera_angle", "Camera angle", "Eye level, low angle, top down…"],
  ["shot_type", "Shot type", "Wide, medium, close-up…"],
  ["composition", "Composition", "What sits where in the frame"],
  ["movement", "Camera movement", "Push in, pan, static…"],
  ["shot", "Shot", "From an earlier script: the whole shot in one line"],
  ["prompt", "Visual generation prompt", "For an AI image or video model"],
  ["lower_third", "Lower third", "A strip of text along the bottom: a name and role, a place, a source"],
  ["sound", "Sound design", "Sound effects and background sound"],
  ["transition", "Transition", "How it connects to the next scene"],
]

/** The five things every final checklist covers; a check says which it belongs to by how it starts ("Audio: …"). */
export const CHECK_AREAS = ["Continuity", "Audio", "Branding", "Spelling", "Resolution"]

/** The plan as it is saved: only filled fields, only filled sections; undefined when nothing is left. */
export function tidyPlan(plan: ScriptPlan | undefined): ScriptPlan | undefined {
  if (!plan) return undefined
  const out: ScriptPlan = {}
  for (const [key, , fields] of PLAN_SECTIONS) {
    const section = plan[key]
    if (!section || Array.isArray(section)) continue
    const filled = fields.map(([field]) => [field, (section[field] ?? "").trim()]).filter(([, value]) => value)
    if (filled.length) out[key] = Object.fromEntries(filled)
  }
  const checks = (plan.checklist ?? []).map((item) => item.trim()).filter(Boolean)
  if (checks.length) out.checklist = checks
  return Object.keys(out).length ? out : undefined
}

export function tidyScenePlan(plan: ScenePlan | undefined): ScenePlan | undefined {
  if (!plan) return undefined
  const filled = SCENE_PLAN_FIELDS.map(([field]) => [field, (plan[field] ?? "").trim()]).filter(([, value]) => value)
  return filled.length ? (Object.fromEntries(filled) as ScenePlan) : undefined
}
