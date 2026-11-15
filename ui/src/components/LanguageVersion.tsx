import { useState } from "react"
import { CircleAlert, Languages, LoaderCircle } from "lucide-react"
import { toast } from "sonner"

import { Field, Pick } from "@/components/fields"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/api"
import { go } from "@/lib/studio"

/**
 * "Make another language version": copies a saved video with its narration translated.
 * `blocked` says why it cannot be used right now (never saved, or unsaved changes), or is null.
 */
export function LanguageVersion({
  name,
  language,
  languages,
  blocked,
  onCreated,
}: {
  name: string | null
  language: string
  languages: Record<string, string>
  blocked: string | null
  onCreated: () => void
}) {
  const others = Object.entries(languages).filter(([code]) => code !== language)
  const [open, setOpen] = useState(false)
  const [chosen, setChosen] = useState("")
  const [working, setWorking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const target = others.some(([code]) => code === chosen) ? chosen : (others[0]?.[0] ?? "")
  const targetName = languages[target] || target

  async function make() {
    if (!name || !target || working) return
    setWorking(true)
    setProblem(null)
    const result = await api.languageVersion(name, target)
    setWorking(false)
    if (!result.ok) {
      setProblem(result.problems.join(" "))
      return
    }
    setOpen(false)
    toast.success(`${targetName} version created`, {
      description: "Its narration is translated. Choose its voice, then press Save and build video.",
      duration: 10000,
    })
    onCreated()
    if (result.name) go("p/" + result.name)
  }

  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-panel/60 p-3.5">
      <Button
        variant="outline"
        disabled={Boolean(blocked) || !others.length}
        onClick={() => {
          setProblem(null)
          setOpen(true)
        }}
      >
        <Languages /> Make another language version
      </Button>
      <p className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground">
        Makes a copy of this video with the narration translated and the same pictures and brand. The new version needs its voice
        chosen and a build.
        {blocked && <span className="block text-warning">{blocked}</span>}
      </p>

      <AlertDialog open={open} onOpenChange={(next) => !working && setOpen(next)}>
        <AlertDialogContent className="data-[size=default]:sm:max-w-md" aria-busy={working}>
          <AlertDialogHeader>
            <AlertDialogTitle>Make another language version</AlertDialogTitle>
            <AlertDialogDescription>
              A new video is created with the same pictures, brand and settings, and the narration translated by Claude Code on this
              computer. This video is not changed. The new version needs its voice chosen and a build.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <Field label="Language of the new version" htmlFor="new-language">
            <Pick id="new-language" value={target} disabled={working} onChange={setChosen} options={others} />
          </Field>

          {working && (
            <p role="status" className="flex items-center gap-2.5 text-sm">
              <LoaderCircle className="size-4 shrink-0 animate-spin text-primary-soft" />
              Translating into {targetName}… usually under a minute. Please keep this page open.
            </p>
          )}
          {problem && (
            <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-destructive/50 bg-destructive/10 px-3.5 py-3 text-sm">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
              <span className="min-w-0 break-words">{problem}</span>
            </p>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={working}>Cancel</AlertDialogCancel>
            <Button disabled={working || !target} onClick={() => void make()}>
              {working ? <LoaderCircle className="animate-spin" /> : <Languages />}
              {working ? "Working…" : `Make the ${targetName} version`}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
