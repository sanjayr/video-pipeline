import { useEffect, useRef, useState } from "react"
import { Check, CircleAlert, LoaderCircle, Sparkles, TriangleAlert, X } from "lucide-react"
import { toast } from "sonner"

import { Field, NumberInput } from "@/components/fields"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { api, type DraftScript } from "@/lib/api"
import { cn } from "@/lib/utils"

const LENGTHS = [15, 30, 45, 60, 90]
const SHORTEST = 10
const LONGEST = 240

/**
 * "Write my script": the owner describes the video, Claude Code on this computer drafts the scenes,
 * and the draft is shown for review. Nothing changes in the form until "Use this script" is pressed.
 */
export function ScriptWriter({
  languageName,
  language,
  filled,
  ownFiles,
  onUse,
}: {
  language: string
  languageName: string
  /** How many of the video's present scenes have narration or a picture description. */
  filled: number
  /** How many of the video's present scenes use the owner's own image or video. */
  ownFiles: number
  onUse: (script: DraftScript) => void
}) {
  const [open, setOpen] = useState(false)
  const [brief, setBrief] = useState("")
  const [seconds, setSeconds] = useState(60)
  const [writing, setWriting] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [script, setScript] = useState<DraftScript | null>(null)
  /** Stops a second press before React has redrawn the button as busy. */
  const sent = useRef(false)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  async function write() {
    if (sent.current) return
    if (!brief.trim()) {
      setProblem("Describe the video first.")
      return
    }
    sent.current = true
    setWriting(true)
    setProblem(null)
    const result = await api.write(brief.trim(), language, Math.max(SHORTEST, Math.min(LONGEST, Math.round(seconds))))
    sent.current = false
    if (!alive.current) return
    setWriting(false)
    if (!result.ok) {
      const message = result.problems.join(" ")
      setProblem(message)
      toast.error(message)
      return
    }
    setScript(result.script)
    toast.success("Your script is ready to review")
  }

  function use() {
    if (!script) return
    onUse(script)
    setScript(null)
    setOpen(false)
  }

  if (!open)
    return (
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-primary/40 bg-primary/10 p-3.5">
        <Button onClick={() => setOpen(true)}>
          <Sparkles /> Write my script
        </Button>
        <p className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground">
          Describe the video in a few lines and get the scenes written for you. Free: it uses Claude Code on this computer.
        </p>
      </div>
    )

  const suggestions = script ? Object.entries(script.pronunciation ?? {}) : []

  return (
    <div className="mb-5 rounded-xl border border-primary/40 bg-primary/10 p-4" aria-busy={writing}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <p className="flex items-center gap-2 font-semibold">
          <Sparkles className="size-4 shrink-0 text-primary-soft" /> Write my script
        </p>
        {!writing && !script && (
          <Button variant="ghost" size="icon-sm" aria-label="Close Write my script" onClick={() => setOpen(false)}>
            <X />
          </Button>
        )}
      </div>

      {!script ? (
        <div className="space-y-4">
          <Field
            label="What is the video about?"
            htmlFor="brief"
            hint="Say who it is for, what the product does and what the viewer should do next. Only the facts you give are used."
          >
            <Textarea
              id="brief"
              className="min-h-28 bg-card"
              disabled={writing}
              value={brief}
              placeholder="60-second promo for FinShield for chartered accountants. It watches bank logins and flags unusual activity. Call to action: book a demo at sales@knobly.in"
              onChange={(e) => {
                setBrief(e.target.value)
                setProblem(null)
              }}
            />
          </Field>

          <div className="grid gap-x-4 gap-y-4 sm:grid-cols-[minmax(0,1fr)_auto]">
            <Field label="How long?" hint={`Seconds of narration, ${SHORTEST} to ${LONGEST}. Pick one or type a number.`}>
              <div className="flex flex-wrap items-center gap-2">
                <div role="radiogroup" aria-label="Length in seconds" className="flex flex-wrap gap-2">
                  {LENGTHS.map((length) => (
                    <button
                      key={length}
                      type="button"
                      role="radio"
                      aria-checked={seconds === length}
                      disabled={writing}
                      onClick={() => setSeconds(length)}
                      className={cn(
                        "rounded-lg border bg-card px-3 py-2 text-sm font-medium text-muted-foreground transition outline-none hover:border-primary/60 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
                        seconds === length && "border-primary bg-primary/20 text-foreground",
                      )}
                    >
                      {length}s
                    </button>
                  ))}
                </div>
                <NumberInput
                  aria-label="Length in seconds"
                  whole
                  min={SHORTEST}
                  max={LONGEST}
                  disabled={writing}
                  className="w-24 bg-card"
                  value={seconds}
                  onChange={setSeconds}
                />
              </div>
            </Field>
            <Field label="Language" hint="Set in section 1.">
              <p className="flex h-9 items-center rounded-lg border bg-card px-3 text-sm">{languageName}</p>
            </Field>
          </div>

          {problem && (
            <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-destructive/50 bg-destructive/10 px-3.5 py-3 text-sm">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
              <span className="min-w-0 break-words">{problem}</span>
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button disabled={writing} onClick={() => void write()}>
              {writing ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
              {writing ? "Writing…" : "Write script"}
            </Button>
            <p className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground" role="status">
              {writing
                ? "Writing… usually under a minute. Please keep this page open."
                : "You see the script before anything changes. Nothing is saved, and nothing is spent on voice or video."}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground">Suggested title</p>
            <p className="font-medium break-words">{script.title}</p>
          </div>

          <ol className="space-y-2.5" aria-label="Scenes in the new script">
            {script.scenes.map((scene, index) => (
              <li key={index} className="flex gap-3 rounded-xl border bg-card p-3.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/20 text-sm text-primary-soft">{index + 1}</span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="break-words">{scene.narration}</p>
                  <p className="text-sm break-words text-muted-foreground">
                    <span className="font-medium text-foreground/85">Picture:</span> {scene.visual.prompt}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          {suggestions.length > 0 && (
            <div>
              <p className="mb-1.5 text-sm font-medium text-foreground/85">Suggested pronunciations</p>
              <ul className="flex flex-wrap gap-2">
                {suggestions.map(([written, spoken]) => (
                  <li key={written} className="rounded-lg border bg-card px-2.5 py-1.5 text-sm break-words">
                    {written} <span className="text-muted-foreground">is spoken as</span> {spoken}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {filled > 0 && (
            <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-3 text-sm text-warning">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              <span className="min-w-0">
                Using this script replaces the {filled === 1 ? "scene" : `${filled} scenes`} you have now.
                {ownFiles > 0 &&
                  ` ${ownFiles === 1 ? "One of them uses" : `${ownFiles} of them use`} your own image or video: ${
                    ownFiles === 1 ? "it" : "they"
                  } will no longer be in the video, and you would need to add ${ownFiles === 1 ? "it" : "them"} to the new scenes again.`}
              </span>
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <Button onClick={use}>
              <Check /> Use this script
            </Button>
            <Button variant="outline" onClick={() => setScript(null)}>
              <X /> Discard
            </Button>
            <p className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground">
              You can edit every line afterwards. Discard takes you back to your description.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
