import { useState } from "react"
import { ChevronDown, Download, Plus, X } from "lucide-react"

import { Field } from "@/components/fields"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { CHECK_AREAS, PLAN_SECTIONS, SCENE_PLAN_FIELDS, type ScenePlan, type ScriptPlan } from "@/lib/script"
import { cn } from "@/lib/utils"

/**
 * The video-wide part of the script: who it is for, the idea, the story, the look, the sound, the voice and the
 * final checks. One row per section, showing its first line; a row opens to edit that section.
 */
export function ScriptPlanCard({
  name,
  plan,
  specs,
  onChange,
}: {
  name: string
  plan: ScriptPlan
  /** The video's specifications, worked out from its settings: [label, value] in reading order. */
  specs: [label: string, value: string][]
  onChange: (plan: ScriptPlan) => void
}) {
  const [open, setOpen] = useState<string | null>(null)
  /** The plan is reference material: folded away so the scenes, which are what gets edited, come first. */
  const [shown, setShown] = useState(false)
  const checks = plan.checklist ?? []
  const uncovered = CHECK_AREAS.filter((area) => !checks.some((check) => check.trim().toLowerCase().startsWith(area.toLowerCase())))
  const row = "flex w-full items-baseline gap-3 px-3.5 py-2.5 text-left outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"

  return (
    <section className="mb-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-expanded={shown}
          onClick={() => setShown(!shown)}
          className="flex min-w-0 flex-1 basis-72 items-center gap-3 rounded-xl border bg-card px-3.5 py-2.5 text-left outline-none hover:border-primary/60 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", shown && "rotate-180")} />
          <span className="text-sm font-medium">The plan for the whole video</span>
          <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">Audience, story, look, sound and final checks</span>
        </button>
        <Button variant="outline" size="sm" asChild>
          <a href={`/download/${name}/script.md`}>
            <Download /> Download the full script
          </a>
        </Button>
      </div>
      {shown && (
      <>
      <ul className="mt-2 divide-y rounded-xl border bg-card">
        {PLAN_SECTIONS.map(([key, title, fields]) => {
          const section = (plan[key] as Record<string, string> | undefined) ?? {}
          const summary = fields.map(([field]) => section[field]).find(Boolean)
          return (
            <li key={key}>
              <button type="button" aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)} className={row}>
                <span className="w-44 shrink-0 text-sm font-medium">{title}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{open === key ? "" : (summary ?? "Not written yet")}</span>
                <ChevronDown className={cn("size-4 shrink-0 self-center text-muted-foreground transition-transform", open === key && "rotate-180")} />
              </button>
              {open === key && (
                <div className="grid gap-3 px-3.5 pb-4 sm:grid-cols-2">
                  {fields.map(([field, label]) => (
                    <Field key={field} label={label} htmlFor={`plan-${key}-${field}`}>
                      <Textarea
                        id={`plan-${key}-${field}`}
                        className="min-h-16"
                        value={section[field] ?? ""}
                        onChange={(event) => onChange({ ...plan, [key]: { ...section, [field]: event.target.value } })}
                      />
                    </Field>
                  ))}
                </div>
              )}
              {key === "creative" && (
                <>
                  <button type="button" aria-expanded={open === "specs"} onClick={() => setOpen(open === "specs" ? null : "specs")} className={cn(row, "border-t")}>
                    <span className="w-44 shrink-0 text-sm font-medium">Video specifications</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{open === "specs" ? "" : specs.map(([, value]) => value).join(" · ")}</span>
                    <ChevronDown className={cn("size-4 shrink-0 self-center text-muted-foreground transition-transform", open === "specs" && "rotate-180")} />
                  </button>
                  {open === "specs" && (
                    <div className="px-3.5 pb-4">
                      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                        {specs.map(([label, value]) => (
                          <div key={label}>
                            <dt className="text-muted-foreground">{label}</dt>
                            <dd>{value}</dd>
                          </div>
                        ))}
                      </dl>
                      <p className="mt-3 text-sm text-muted-foreground">
                        These come from the video's own settings. Change the formats on the Build step; the length follows the narration.
                      </p>
                    </div>
                  )}
                </>
              )}
            </li>
          )
        })}
        <li>
          <button type="button" aria-expanded={open === "checklist"} onClick={() => setOpen(open === "checklist" ? null : "checklist")} className={row}>
            <span className="w-44 shrink-0 text-sm font-medium">Final quality checklist</span>
            <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
              {open === "checklist" ? "" : checks.length ? `${checks.length} checks to make on the finished video` : "Not written yet"}
            </span>
            <ChevronDown className={cn("size-4 shrink-0 self-center text-muted-foreground transition-transform", open === "checklist" && "rotate-180")} />
          </button>
          {open === "checklist" && (
            <div className="space-y-2 px-3.5 pb-4">
              {checks.map((item, at) => (
                <div key={at} className="flex items-center gap-2">
                  <Input aria-label={`Check ${at + 1}`} value={item} onChange={(event) => onChange({ ...plan, checklist: checks.map((old, i) => (i === at ? event.target.value : old)) })} />
                  <Button variant="ghost" size="icon" aria-label={`Remove check ${at + 1}`} onClick={() => onChange({ ...plan, checklist: checks.filter((_, i) => i !== at) })}>
                    <X />
                  </Button>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={() => onChange({ ...plan, checklist: [...checks, ""] })}>
                <Plus /> Add a check
              </Button>
              {uncovered.length > 0 && (
                <p className="text-sm text-warning">
                  No check yet for: {uncovered.join(", ")}.{" "}
                  <button
                    type="button"
                    className="font-medium underline underline-offset-2"
                    onClick={() => onChange({ ...plan, checklist: [...checks.filter((check) => check.trim()), ...uncovered.map((area) => `${area}: `)] })}
                  >
                    Add them
                  </button>
                </p>
              )}
            </div>
          )}
        </li>
      </ul>
      <p className="mt-2 text-sm text-muted-foreground">
        The studio follows the script's words, on-screen text, colours and scene changes. The music, sound and camera directions are kept here as the plan for
        when music and footage are added.
      </p>
      </>
      )}
    </section>
  )
}

/** The script's notes for one scene: purpose, shot, generation prompt, sound and transition. */
export function ScenePlanFields({ id, plan, disabled, onChange }: { id: string; plan: ScenePlan; disabled: boolean; onChange: (plan: ScenePlan) => void }) {
  return (
    <div className="grid gap-3 rounded-lg border bg-panel p-3 sm:grid-cols-2">
      {SCENE_PLAN_FIELDS.filter(([field]) => field !== "shot" || plan.shot).map(([field, label, hint]) => (
        <div key={field} className={field === "prompt" || field === "purpose" || field === "dialogue" || field === "content" || field === "animation" || field === "continuity" ? "sm:col-span-2" : undefined}>
          <Field label={label} htmlFor={`scene-plan-${id}-${field}`} hint={hint}>
            <Textarea
              id={`scene-plan-${id}-${field}`}
              disabled={disabled}
              className={field === "content" || field === "animation" || field === "continuity" ? "min-h-28" : "min-h-16"}
              value={plan[field] ?? ""}
              onChange={(event) => onChange({ ...plan, [field]: event.target.value })}
            />
          </Field>
        </div>
      ))}
    </div>
  )
}
