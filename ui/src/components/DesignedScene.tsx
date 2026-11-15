import { useEffect, useRef, useState, type ReactNode } from "react"
import { ImageOff, LoaderCircle, Plus, Sparkles, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { api, type Design, type DesignTemplate } from "@/lib/api"
import { MAX_POINTS, MIN_POINTS } from "@/lib/project"
import { cn } from "@/lib/utils"

/** A tiny drawing of what each template looks like. */
function Sketch({ template }: { template: DesignTemplate }) {
  const soft = "currentColor"
  return (
    <svg viewBox="0 0 48 30" aria-hidden="true" className="h-[30px] w-12 shrink-0 rounded-[5px] bg-muted text-foreground/85">
      {template === "title" && (
        <>
          <rect x="6" y="8" width="7" height="1.6" rx="0.8" className="fill-primary" />
          <rect x="6" y="12" width="30" height="3.4" rx="1" fill={soft} />
          <rect x="6" y="17" width="22" height="3.4" rx="1" fill={soft} />
          <rect x="6" y="23" width="26" height="1.6" rx="0.8" fill={soft} opacity="0.45" />
        </>
      )}
      {template === "bullets" && (
        <>
          <rect x="6" y="5.5" width="20" height="3" rx="1" fill={soft} />
          {[12, 17.5, 23].map((y) => (
            <g key={y}>
              <rect x="6" y={y} width="3.4" height="3.4" rx="1" className="fill-primary" />
              <rect x="12" y={y + 0.9} width={y === 17.5 ? 22 : 28} height="1.7" rx="0.85" fill={soft} opacity="0.7" />
            </g>
          ))}
        </>
      )}
      {template === "stat" && (
        <>
          <text x="24" y="16.5" textAnchor="middle" fontSize="11.5" fontWeight="700" fill={soft} fontFamily="inherit">
            95%
          </text>
          <rect x="19.5" y="19.5" width="9" height="1.6" rx="0.8" className="fill-primary" />
          <rect x="12" y="23.5" width="24" height="1.6" rx="0.8" fill={soft} opacity="0.5" />
        </>
      )}
      {template === "screenshot" && (
        <>
          <rect x="7" y="5" width="34" height="20" rx="2" fill="none" stroke={soft} strokeWidth="1.2" />
          <path d="M7 9.5h34" stroke={soft} strokeWidth="1.2" />
          <circle cx="10" cy="7.3" r="0.8" fill={soft} />
          <circle cx="12.6" cy="7.3" r="0.8" fill={soft} />
          <rect x="10.5" y="12.5" width="11" height="9" rx="1" className="fill-primary" opacity="0.8" />
          <rect x="24.5" y="13" width="13" height="1.6" rx="0.8" fill={soft} opacity="0.6" />
          <rect x="24.5" y="16.5" width="10" height="1.6" rx="0.8" fill={soft} opacity="0.6" />
        </>
      )}
    </svg>
  )
}

const TEMPLATES: { template: DesignTemplate; name: string; about: string }[] = [
  { template: "title", name: "Title", about: "A big headline with an optional second line." },
  { template: "bullets", name: "Bullet points", about: "A heading and 2 to 5 short points that appear one by one." },
  { template: "stat", name: "Big number", about: "One figure that counts up, with a few words under it." },
  { template: "screenshot", name: "Your screen", about: "A picture of your product in a browser window." },
]

function Line({
  id,
  label,
  hint,
  children,
}: {
  id: string
  label: string
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className="leading-snug text-foreground/85">
        {label}
      </Label>
      {children}
      {hint && <p className="text-[0.82rem] leading-snug text-muted-foreground">{hint}</p>}
    </div>
  )
}

/**
 * The form for one designed scene: pick a template, fill in its few fields, or let Claude fill them
 * from the narration. Fields of the other templates are kept while editing, so switching back loses
 * nothing; `clean` saves only the chosen template's fields.
 */
export function DesignedScene({
  index,
  design,
  narration,
  language,
  project,
  onChange,
}: {
  index: number
  design: Design
  narration: string
  language: string
  /** The video's folder name, or null while the video has never been saved. */
  project: string | null
  onChange: (design: Design) => void
}) {
  const [designing, setDesigning] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [percent, setPercent] = useState<number | null>(null)
  const [uploadProblem, setUploadProblem] = useState<string | null>(null)
  const [broken, setBroken] = useState(false)
  const pressed = useRef(false)
  const input = useRef<HTMLInputElement>(null)
  const alive = useRef(true)
  const latest = useRef({ design, onChange })
  latest.current = { design, onChange }
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const id = (field: string) => `design-${field}-${index}`
  const set = (patch: Partial<Design>) => onChange({ ...design, ...patch })
  const uploading = percent !== null
  const items = design.items?.length ? design.items : []
  const points = [...items, ...Array<string>(Math.max(0, MIN_POINTS - items.length)).fill("")]
  const stored = design.image ? design.image.split("/").pop()! : ""
  const source = design.image && project ? `/asset/${encodeURIComponent(project)}/${encodeURIComponent(stored)}` : null
  const canDesign = narration.trim().length > 0

  async function designIt() {
    // The answer takes a while: a second press must not start a second request.
    if (pressed.current || !canDesign) return
    pressed.current = true
    setDesigning(true)
    setProblem(null)
    const result = await api.design(narration.trim(), language)
    pressed.current = false
    if (!alive.current) return
    setDesigning(false)
    if (!result.ok) {
      const message = result.problems.join(" ")
      setProblem(message)
      toast.error(message)
      return
    }
    // The answer can arrive most of a minute later: fill in the form as it is now, not as it was.
    latest.current.onChange({ ...latest.current.design, ...result.design })
    toast.success("Designed from your narration", { description: "Change any of the words, or pick another layout." })
  }

  async function send(chosen: File | undefined) {
    if (!chosen || !project) return
    setUploadProblem(null)
    if (!/^image\/(png|jpeg|webp)$/.test(chosen.type) && !/\.(png|jpe?g|webp)$/i.test(chosen.name)) {
      setUploadProblem("Choose a picture: a PNG, JPG or WebP file.")
      return
    }
    setPercent(0)
    const result = await api.upload(project, chosen, setPercent)
    if (!alive.current) return
    setPercent(null)
    if (!result.ok || result.kind !== "image") {
      const message = result.ok ? "Choose a picture: a PNG, JPG or WebP file." : result.problems.join(" ")
      setUploadProblem(message)
      toast.error(message)
      return
    }
    setBroken(false)
    set({ image: result.file })
    toast.success("Picture added. Press Save to keep it in this scene.")
  }

  return (
    <div className="flex min-w-0 flex-col gap-3.5" aria-busy={designing}>
      <p className="text-[0.82rem] leading-snug text-muted-foreground">
        The studio draws this scene itself. It costs nothing, uses this video's brand colours, and is drawn separately for every format, so
        nothing is cropped.
      </p>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-primary/30 bg-primary/5 p-3">
        <Button variant="outline" size="sm" disabled={designing || !canDesign} onClick={() => void designIt()}>
          {designing ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
          {designing ? "Designing…" : "Design it for me"}
        </Button>
        <p className="min-w-0 flex-1 basis-44 text-[0.82rem] leading-snug text-muted-foreground" role={designing ? "status" : undefined}>
          {designing
            ? "Reading the narration and choosing a layout. This takes up to a minute."
            : canDesign
              ? "Fills in the layout and words from this scene's narration. Free, and you can change anything after."
              : "Write this scene's narration first, then the studio can design it for you."}
        </p>
      </div>
      {problem && (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}

      <fieldset disabled={designing} className="flex min-w-0 flex-col gap-3.5 disabled:opacity-60">
        <div role="radiogroup" aria-label={`Scene ${index + 1} layout`} className="grid gap-2 min-[30rem]:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
          {TEMPLATES.map(({ template, name, about }) => {
            const on = design.template === template
            return (
              <button
                key={template}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set({ template })}
                className={cn(
                  "flex items-start gap-3 rounded-lg border bg-panel/60 p-3 text-left transition outline-none hover:border-primary/60 focus-visible:ring-3 focus-visible:ring-ring/50",
                  on && "border-primary bg-primary/10",
                )}
              >
                <Sketch template={template} />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{name}</span>
                  <span className="block text-[0.82rem] leading-snug text-muted-foreground">{about}</span>
                </span>
              </button>
            )
          })}
        </div>

        {design.template === "title" && (
          <>
            <Line id={id("headline")} label="Headline">
              <Input id={id("headline")} value={design.headline ?? ""} placeholder="A CRM built for your sales team" onChange={(e) => set({ headline: e.target.value })} />
            </Line>
            <Line id={id("subline")} label="Second line (optional)">
              <Input id={id("subline")} value={design.subline ?? ""} placeholder="Every lead and follow-up in one place" onChange={(e) => set({ subline: e.target.value })} />
            </Line>
          </>
        )}

        {design.template === "bullets" && (
          <>
            <Line id={id("heading")} label="Heading">
              <Input id={id("heading")} value={design.heading ?? ""} placeholder="Everything your team needs" onChange={(e) => set({ heading: e.target.value })} />
            </Line>
            <div className="flex min-w-0 flex-col gap-1.5">
              <p className="text-sm leading-snug font-medium text-foreground/85">Points</p>
              <ul className="space-y-2">
                {points.map((point, at) => (
                  <li key={at} className="flex items-center gap-2">
                    <span className="w-4 shrink-0 text-center text-sm text-muted-foreground">{at + 1}</span>
                    <Input
                      aria-label={`Point ${at + 1}`}
                      value={point}
                      placeholder={["Automatic follow-up reminders", "Quotes and invoices in two taps", "Daily reports for every branch"][at % 3]}
                      onChange={(e) => set({ items: points.map((old, i) => (i === at ? e.target.value : old)) })}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove point ${at + 1}`}
                      className="text-muted-foreground hover:text-destructive"
                      disabled={points.length <= MIN_POINTS}
                      onClick={() => set({ items: points.filter((_, i) => i !== at) })}
                    >
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Button variant="ghost" size="sm" disabled={points.length >= MAX_POINTS} onClick={() => set({ items: [...points, ""] })}>
                  <Plus /> Add a point
                </Button>
                <p className="text-[0.82rem] leading-snug text-muted-foreground">
                  {MIN_POINTS} to {MAX_POINTS} short points. They appear one after another while the narration plays.
                </p>
              </div>
            </div>
          </>
        )}

        {design.template === "stat" && (
          <>
            <Line id={id("value")} label="Number" hint="For example 95%, ₹2.4 lakh or 70+. The number counts up; the words around it stay.">
              <Input id={id("value")} value={design.value ?? ""} placeholder="95%" onChange={(e) => set({ value: e.target.value })} />
            </Line>
            <Line id={id("label")} label="What the number means" hint="A few words shown under the number.">
              <Input id={id("label")} value={design.label ?? ""} placeholder="of follow-ups done on time" onChange={(e) => set({ label: e.target.value })} />
            </Line>
            <Line id={id("note")} label="Small note (optional)">
              <Input id={id("note")} value={design.note ?? ""} placeholder="Based on 120 customers" onChange={(e) => set({ note: e.target.value })} />
            </Line>
          </>
        )}

        {design.template === "screenshot" && (
          <>
            <div className="flex min-w-0 flex-col gap-1.5">
              <p className="text-sm leading-snug font-medium text-foreground/85">Picture of your screen</p>
              <input
                ref={input}
                type="file"
                accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                className="sr-only"
                aria-label={`Choose a picture of your screen for scene ${index + 1}`}
                onChange={(e) => {
                  void send(e.target.files?.[0])
                  e.target.value = ""
                }}
              />
              <div className="flex min-h-24 flex-wrap items-center gap-3.5 rounded-xl border border-dashed bg-panel/60 p-3.5">
                {uploading ? (
                  <div className="w-full space-y-2" role="status">
                    <p className="text-sm">Uploading… {percent}%</p>
                    <Progress value={percent} className="h-1.5" />
                  </div>
                ) : design.image ? (
                  <>
                    <div className="grid h-24 w-40 shrink-0 place-items-center overflow-hidden rounded-lg border bg-media">
                      {source && !broken ? (
                        <img src={source} alt="" onError={() => setBroken(true)} className="size-full object-contain" />
                      ) : (
                        <span className="flex flex-col items-center gap-1 px-2 text-center text-xs text-muted-foreground">
                          <ImageOff className="size-6 opacity-70" />
                          Picture not found
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 basis-40 space-y-2">
                      <p className="text-sm font-medium break-all">{stored}</p>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" onClick={() => input.current?.click()}>
                          <Upload /> Replace
                        </Button>
                        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive" onClick={() => set({ image: "" })}>
                          <Trash2 /> Remove picture
                        </Button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    <Button variant="outline" disabled={!project} onClick={() => input.current?.click()}>
                      <Upload /> Choose a picture
                    </Button>
                    <p className="text-[0.82rem] leading-snug text-muted-foreground">
                      {project ? "A PNG, JPG or WebP screenshot of your product." : "Save the video once to add a picture."}
                    </p>
                  </div>
                )}
              </div>
              {uploadProblem && (
                <p role="alert" className="text-sm text-destructive">
                  {uploadProblem}
                </p>
              )}
              <p className="text-[0.82rem] leading-snug text-muted-foreground">
                The whole picture is shown in a browser-style window that moves in slowly. A wide screenshot looks best.
              </p>
            </div>
            <Line id={id("caption")} label="Words under the picture (optional)">
              <Input id={id("caption")} value={design.caption ?? ""} placeholder="Every lead in one simple dashboard" onChange={(e) => set({ caption: e.target.value })} />
            </Line>
          </>
        )}
      </fieldset>
    </div>
  )
}
