import { useId } from "react"

import { Checkbox } from "@/components/ui/checkbox"
import type { Project } from "@/lib/api"
import { FORMAT_INFO, shape } from "@/lib/format"

type Sizes = Record<string, [number, number]>
/** Smaller versions the studio can make: id -> [label, shorter side in pixels] (from `versions` in settings.yaml). */
type Offered = Record<string, [string, number]>
type Chosen = Pick<Project, "formats" | "whatsapp_formats" | "versions">

/** The offered versions, largest first (the studio sends them in alphabetical order). */
function ordered(offered: Offered): [string, [string, number]][] {
  return Object.entries(offered).sort((a, b) => b[1][1] - a[1][1])
}

/** Width × height of a format when its shorter side is `short` pixels. */
function pixels(sizes: Sizes, format: string, short?: number): string {
  const [width, height] = sizes[format] ?? [0, 0]
  const scale = short ? short / Math.min(width, height) : 1
  return `${Math.round((width * scale) / 2) * 2} × ${Math.round((height * scale) / 2) * 2}`
}

/** The versions kept when the list of formats changes: a format that is no longer made loses its versions. */
export function versionsFor(versions: Project["versions"], formats: string[]): Project["versions"] {
  const kept = Object.fromEntries(Object.entries(versions ?? {}).filter(([format, list]) => formats.includes(format) && list.length))
  return Object.keys(kept).length ? kept : undefined
}

/** In words, what is made beside the full-size files: "9:16 also in HD (720p) and WhatsApp size". Empty when nothing is. */
export function versionWords(project: Chosen, offered: Offered): string {
  return project.formats
    .map((format) => {
      const extra = [
        ...ordered(offered).filter(([id]) => project.versions?.[format]?.includes(id)).map(([, [label]]) => label),
        ...(project.whatsapp_formats.includes(format) ? ["WhatsApp size"] : []),
      ]
      return extra.length ? `${shape(format)} also in ${extra.join(" and ")}` : ""
    })
    .filter(Boolean)
    .join("; ")
}

function Choice({ label, note, checked, disabled, onChange }: { label: string; note: string; checked: boolean; disabled?: boolean; onChange?: (on: boolean) => void }) {
  const id = useId()
  return (
    <label htmlFor={id} className="flex items-center gap-2 text-sm select-none">
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={(state) => onChange?.(state === true)} />
      <span>
        {label} <span className="text-muted-foreground">{note}</span>
      </span>
    </label>
  )
}

/**
 * For each format the video is made in: which sizes of file to make. The full-size file is always made
 * (every other version is cut from it); the smaller ones and the WhatsApp version are ticked as wanted.
 */
export function VersionChoices({
  project,
  sizes,
  offered,
  onChange,
}: {
  project: Chosen
  sizes: Sizes & { whatsapp_short_side: number }
  offered: Offered
  onChange: (patch: Pick<Project, "whatsapp_formats" | "versions">) => void
}) {
  if (!project.formats.length) return <p className="text-sm text-muted-foreground">Choose at least one format above first.</p>

  function setVersion(format: string, id: string, on: boolean) {
    const list = ordered(offered).map(([item]) => item).filter((item) => (item === id ? on : project.versions?.[format]?.includes(item)))
    onChange({ whatsapp_formats: project.whatsapp_formats, versions: versionsFor({ ...project.versions, [format]: list }, project.formats) })
  }
  function setWhatsApp(format: string, on: boolean) {
    onChange({ whatsapp_formats: project.formats.filter((item) => (item === format ? on : project.whatsapp_formats.includes(item))), versions: project.versions })
  }

  return (
    <ul className="grid gap-2.5">
      {project.formats.map((format) => {
        const full = Math.min(...(sizes[format] ?? [0, 0]))
        return (
          <li key={format} className="rounded-xl border bg-panel/60 px-3.5 py-3">
            <p className="mb-2 text-sm font-semibold">
              {shape(format)} <span className="font-normal text-muted-foreground">{FORMAT_INFO[format]?.name}</span>
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <Choice label={full === 1080 ? "Full HD (1080p)" : `${full}p`} note={`${pixels(sizes, format)} · always made`} checked disabled />
              {ordered(offered).map(([id, [label, short]]) => (
                <Choice
                  key={id}
                  label={label}
                  note={pixels(sizes, format, short)}
                  checked={project.versions?.[format]?.includes(id) ?? false}
                  onChange={(on) => setVersion(format, id, on)}
                />
              ))}
              <Choice label="WhatsApp" note="under 16 MB" checked={project.whatsapp_formats.includes(format)} onChange={(on) => setWhatsApp(format, on)} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
