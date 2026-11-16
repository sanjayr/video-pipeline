import { useRef, type ReactNode } from "react"
import { ImagePlus, Undo2 } from "lucide-react"
import { toast } from "sonner"

import { Field } from "@/components/fields"
import { Button } from "@/components/ui/button"
import type { Brand, BrandKit, EndCard } from "@/lib/api"

export const DEFAULT_BACKGROUND = "#0b0d1a"
export const DEFAULT_ACCENT = "#7c5cff"
export const DEFAULT_TEXT = "#ffffff"

/** Where the page can load a brand kit's logo from, or null when the kit has none. */
export function kitLogo(kit: BrandKit | null | undefined, stamp?: number): string | null {
  if (!kit?.logo) return null
  return `/brand/${encodeURIComponent(kit.id)}/${encodeURIComponent(kit.logo)}${stamp ? "?" + stamp : ""}`
}

export function Colour({ label, id, value, onChange }: { label: string; id: string; value: string; onChange: (value: string) => void }) {
  return (
    <Field label={label} htmlFor={id}>
      <label htmlFor={id} className="flex h-10 items-center gap-2.5 rounded-lg border border-input bg-input/30 px-2">
        <input id={id} type="color" value={value} onChange={(e) => onChange(e.target.value)} className="size-6 shrink-0 cursor-pointer rounded-md" />
        <span className="font-mono text-sm uppercase">{value}</span>
      </label>
    </Field>
  )
}

/** The logo box with its "Choose image" button. The chosen file is handed back as a data URL. */
export function LogoPicker({
  shown,
  pending,
  onPick,
  onUndo,
  children,
}: {
  shown: string | null
  /** A new image has been chosen but not saved yet. */
  pending: boolean
  onPick: (dataUrl: string) => void
  onUndo: () => void
  children?: ReactNode
}) {
  const input = useRef<HTMLInputElement>(null)

  function pick(file: File | undefined) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => onPick(reader.result as string)
    reader.onerror = () => toast.error("That image could not be read. Try another file.")
    reader.readAsDataURL(file)
  }

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-panel/60 p-3.5">
      <div className="grid h-16 w-44 shrink-0 place-items-center rounded-lg border border-dashed bg-muted p-2">
        {shown ? (
          <img src={shown} alt="Logo" className="max-h-full max-w-full object-contain" />
        ) : (
          <span className="text-sm text-muted-foreground">No logo yet</span>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        aria-label="Choose a logo image"
        onChange={(e) => {
          pick(e.target.files?.[0])
          e.target.value = ""
        }}
      />
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => input.current?.click()}>
          <ImagePlus /> {shown ? "Change image" : "Choose image"}
        </Button>
        {pending && (
          <Button variant="ghost" onClick={onUndo}>
            <Undo2 /> Undo
          </Button>
        )}
        {pending && <span className="text-sm text-warning">New logo: press Save to keep it</span>}
        {children}
      </div>
    </div>
  )
}

/** A rough picture of the end card, as drawn at the end of the video. */
export function EndCardPreview({
  card,
  colours,
  logo,
  empty = "Type a headline to add an end card",
  className,
}: {
  card: Partial<EndCard>
  colours: Brand
  logo: string | null
  empty?: string
  className?: string
}) {
  return (
    <div
      className={"relative grid aspect-video place-items-center overflow-hidden rounded-xl border p-4 text-center " + (className ?? "")}
      style={{ background: card.headline ? colours.background || DEFAULT_BACKGROUND : undefined }}
    >
      {card.headline ? (
        <div className="flex max-w-full flex-col items-center gap-1.5" style={{ color: colours.text || DEFAULT_TEXT }}>
          {logo && <img src={logo} alt="" className="mb-1 max-h-8 max-w-24 object-contain" />}
          <p className="max-w-full text-lg leading-tight font-bold break-words">{card.headline}</p>
          {card.subline && <p className="max-w-full text-xs break-words opacity-80">{card.subline}</p>}
          {card.cta && (
            <span
              className="mt-1.5 max-w-full truncate rounded-full px-3.5 py-1 text-xs font-semibold text-white"
              style={{ background: colours.accent || DEFAULT_ACCENT }}
            >
              {card.cta}
            </span>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{empty}</p>
      )}
    </div>
  )
}
