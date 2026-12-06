import { LoaderCircle, Plus, Sparkles, Trash2, UserRound } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { Character } from "@/lib/api"

/**
 * The video's recurring people. Google Flow makes each one once (a portrait and a turnaround sheet);
 * scenes that cast a character then keep the same face and outfit.
 */
export function Characters({
  characters,
  portraits,
  saved,
  busy,
  making,
  onChange,
  onMake,
}: {
  characters: Character[]
  /** Portrait in the cache for each saved character Flow has made; null or missing while it has not. */
  portraits: Record<string, string | null>
  /** The characters as last saved, to tell whether one has changed since Flow made it. */
  saved: Character[]
  busy: boolean
  making: boolean
  onChange: (characters: Character[]) => void
  onMake: () => void
}) {
  const set = (index: number, patch: Partial<Character>) => onChange(characters.map((person, at) => (at === index ? { ...person, ...patch } : person)))
  const madeAs = (person: Character) => {
    const before = saved.find((item) => item.name === person.name)
    return before && before.description === person.description ? (portraits[person.name] ?? null) : null
  }
  const waiting = characters.filter((person) => person.name.trim() && person.description.trim() && !madeAs(person)).length

  return (
    <div>
      {characters.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No characters. Add the people who appear in more than one scene, so they look the same every time.
        </p>
      )}
      <ul className="space-y-3">
        {characters.map((person, index) => {
          const portrait = madeAs(person)
          return (
            <li key={index} className="rounded-lg border bg-panel/60 p-2.5">
              <div className="flex items-center gap-2">
                <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-media text-media-foreground">
                  {portrait ? <img src={`/character/${portrait}.jpg`} alt="" className="size-full object-cover" /> : <UserRound className="size-5 opacity-60" />}
                </span>
                <Input
                  aria-label="Character name"
                  placeholder="MEERA"
                  className="font-mono"
                  value={person.name}
                  onChange={(event) => set(index, { name: event.target.value.toUpperCase().replace(/[^A-Z0-9 _-]/g, "").slice(0, 40) })}
                />
                <Button variant="ghost" size="sm" aria-label={`Remove ${person.name || "this character"}`} className="shrink-0 text-muted-foreground hover:text-destructive" onClick={() => onChange(characters.filter((_, at) => at !== index))}>
                  <Trash2 /> Remove
                </Button>
              </div>
              <Textarea
                aria-label={`How ${person.name || "the character"} looks`}
                placeholder="Woman in her thirties, slim, short black hair. Navy blazer, white shirt, grey trousers, black shoes."
                className="mt-2 min-h-16 text-sm"
                value={person.description}
                onChange={(event) => set(index, { description: event.target.value })}
              />
              <p className="mt-1 text-xs text-muted-foreground">{portrait ? "Made in Google Flow." : "Not made yet with this description."}</p>
            </li>
          )
        })}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => onChange([...characters, { name: "", description: "" }])}>
          <Plus /> Add a character
        </Button>
        {characters.length > 0 && (
          <Button size="sm" disabled={busy || waiting === 0} onClick={onMake}>
            {making ? <LoaderCircle className="animate-spin" /> : <Sparkles />} {waiting ? `Make ${waiting === 1 ? "it" : `all ${waiting}`} in Google Flow` : "All made"}
          </Button>
        )}
      </div>
      {characters.length > 0 && (
        <p className="mt-3 text-[0.82rem] text-muted-foreground">
          Describe build, hair and every piece of clothing with its colour. Flow keeps characters inside the Flow project that is open, so make this video's
          characters, images and clips with the same Flow project open, and keep the Flow window maximised while a character is made (a few minutes each).
        </p>
      )}
    </div>
  )
}
