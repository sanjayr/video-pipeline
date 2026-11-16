import { useState } from "react"
import { Check, ClipboardPaste, Copy, LoaderCircle, NotebookText, X } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { api, type DraftScript } from "@/lib/api"

/** The request to paste into NotebookLM. Its answer comes back in a layout the studio reads exactly. */
export function notebookPrompt(languageName: string) {
  return `Using my sources, write the script for a short video of about 60 seconds, narrated in ${languageName}.
Reply in exactly this layout and nothing else. No headings, no notes, no table.

Title: <the video's title>
Character: <NAME IN CAPITALS> | <how they look: age, build, hair, clothes and their colours>
Scene 1
Narration: <one or two sentences, exactly as they will be spoken>
Visual: <one sentence in English describing what the viewer sees; no on-screen text>
Scene 2
Narration: ...
Visual: ...

Rules: one "Character:" line for each person who appears in more than one scene, or none if there are no such people. 6 to 10 scenes. Open with a hook and end with a clear call to action. Use only facts from my sources.`
}

/**
 * Brings in scenes written elsewhere, above all in Google NotebookLM, which no program can reach directly:
 * copy a prompt into NotebookLM, paste its answer here, and the scenes (and any characters) fill the video.
 */
export function ImportScenes({ languageName, filled, onUse }: { languageName: string; filled: number; onUse: (script: DraftScript) => void }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const [reading, setReading] = useState(false)
  const [script, setScript] = useState<DraftScript | null>(null)
  const [copied, setCopied] = useState(false)
  const prompt = notebookPrompt(languageName)

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      toast.error("Could not copy. Select the text in the box and copy it yourself.")
    }
  }

  async function read() {
    setReading(true)
    setScript(null)
    const result = await api.importScenes(text)
    setReading(false)
    if (!result.ok) toast.error(result.problems.join(" "))
    else setScript(result.script)
  }

  if (!open)
    return (
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-panel/60 p-3.5">
        <Button variant="outline" onClick={() => setOpen(true)}>
          <NotebookText /> Import scenes from NotebookLM
        </Button>
        <p className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground">
          Already wrote the scenes in Google NotebookLM, or in a document? Paste them in and the studio fills in the narration, visuals and characters.
        </p>
      </div>
    )

  return (
    <div className="mb-5 rounded-xl border bg-panel/60 p-4" aria-busy={reading}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <p className="flex items-center gap-2 font-semibold">
          <NotebookText className="size-4 text-muted-foreground" /> Import scenes from NotebookLM
        </p>
        <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={() => setOpen(false)}>
          <X />
        </Button>
      </div>

      <ol className="space-y-4">
        <li>
          <p className="mb-1.5 text-sm font-medium">1 · In NotebookLM, open the notebook with your sources and send it this request</p>
          <pre className="max-h-40 overflow-auto rounded-lg border bg-card p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap" tabIndex={0}>
            {prompt}
          </pre>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => void copy()}>
            {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy the request"}
          </Button>
        </li>
        <li>
          <label htmlFor="import-text" className="mb-1.5 block text-sm font-medium">
            2 · Paste NotebookLM's answer here
          </label>
          <Textarea id="import-text" className="min-h-36 bg-card" value={text} placeholder={"Title: …\nScene 1\nNarration: …\nVisual: …"} onChange={(event) => setText(event.target.value)} />
          <p className="mt-1.5 text-[0.82rem] text-muted-foreground">
            Scenes written any other way can be pasted too: the studio then asks Claude Code on this computer to sort them into scenes, which takes up to a minute.
            The narration is kept word for word.
          </p>
          <Button className="mt-2" disabled={reading || !text.trim()} onClick={() => void read()}>
            {reading ? <LoaderCircle className="animate-spin" /> : <ClipboardPaste />} {reading ? "Reading…" : "Read the scenes"}
          </Button>
        </li>
      </ol>

      {script && (
        <div className="mt-4 border-t pt-4">
          <p className="mb-2 text-sm font-medium">
            {script.scenes.length} {script.scenes.length === 1 ? "scene" : "scenes"}
            {script.characters?.length ? ` and ${script.characters.length} ${script.characters.length === 1 ? "character" : "characters"}` : ""} found
            {script.title ? ` · ${script.title}` : ""}
            <span className="font-normal text-muted-foreground">{script.how === "claude" ? " · sorted out by Claude Code; check each line" : ""}</span>
          </p>
          <ol className="max-h-72 space-y-2 overflow-auto">
            {script.scenes.map((scene, index) => (
              <li key={scene.id} className="flex gap-3 rounded-lg border bg-card p-2.5 text-sm">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted font-mono text-xs">{index + 1}</span>
                <span className="min-w-0">
                  <span className="block">{scene.narration}</span>
                  <span className="block text-muted-foreground">
                    <span className="font-medium text-foreground/85">Visual:</span> {scene.visual.prompt || "none given; add one before building"}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          {(script.characters?.length ?? 0) > 0 && (
            <p className="mt-2 text-sm text-muted-foreground">
              Characters: {script.characters!.map((person) => person.name).join(", ")}. With Google Flow chosen for this video, make them in Scene Studio and tick who
              appears in each scene.
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button
              onClick={() => {
                onUse(script)
                setOpen(false)
                setScript(null)
                setText("")
              }}
            >
              <Check /> Use these scenes
            </Button>
            {filled > 0 && <p className="text-sm text-warning">This replaces the {filled === 1 ? "scene" : `${filled} scenes`} already filled in.</p>}
          </div>
        </div>
      )}
    </div>
  )
}
