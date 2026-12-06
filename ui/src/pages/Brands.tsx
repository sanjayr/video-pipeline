import { useState } from "react"
import { ArrowLeft, BookOpenText, CircleAlert, FileQuestion, Globe, LoaderCircle, Palette, Plus, RectangleHorizontal, Save, Sparkles, Upload, X } from "lucide-react"
import { toast } from "sonner"

import { Colour, DEFAULT_ACCENT, DEFAULT_BACKGROUND, EndCardPreview, kitLogo, LogoPicker } from "@/components/brand"
import { Field, NumberInput } from "@/components/fields"
import { EmptyState, PageHeader, Panel } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { api, type Brand, type BrandKit, type EndCard } from "@/lib/api"
import { go, useStudio } from "@/lib/studio"

export function Brands({ form }: { form: { id: string | null } | null }) {
  const state = useStudio().state!
  if (!form) return <BrandList kits={state.brands} />
  const kit = form.id ? state.brands.find((brand) => brand.id === form.id) : null
  if (form.id && !kit)
    return (
      <EmptyState
        icon={FileQuestion}
        title="This brand kit could not be found"
        action={
          <Button onClick={() => go("brands")}>
            <ArrowLeft /> Back to brand kits
          </Button>
        }
      >
        It may have been renamed or removed.
      </EmptyState>
    )
  return <BrandForm key={form.id ?? "new"} kit={kit ?? null} />
}

function Swatch({ colour, label }: { colour: string; label: string }) {
  return <span title={`${label} ${colour}`} aria-label={`${label} ${colour}`} className="size-5 rounded-full border border-white/25" style={{ background: colour }} />
}

function BrandList({ kits }: { kits: BrandKit[] }) {
  const [stamp] = useState(() => Date.now())
  const count = kits.length
  return (
    <>
      <PageHeader
        title="Brand kits"
        hint="Save a product's logo, colours and end card once. Then just pick the kit in any video."
      >
        <Button onClick={() => go("brands/new")}>
          <Plus /> New brand kit
        </Button>
      </PageHeader>
      {count ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-5">
          {kits.map((kit) => {
            const logo = kitLogo(kit, stamp)
            return (
              <button
                key={kit.id}
                type="button"
                onClick={() => go("brands/edit/" + kit.id)}
                className="group overflow-hidden rounded-xl border bg-panel text-left transition hover:border-primary/70 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <div
                  className="grid aspect-video place-items-center overflow-hidden p-5"
                  style={{ background: kit.colours.background || DEFAULT_BACKGROUND }}
                >
                  {logo ? (
                    <img src={logo} alt={kit.name + " logo"} className="max-h-full max-w-[70%] object-contain" />
                  ) : (
                    <span className="flex flex-col items-center gap-1.5 text-sm text-white/60">
                      <Palette className="size-7 opacity-70" />
                      No logo yet
                    </span>
                  )}
                </div>
                <div className="space-y-2 p-3.5">
                  <p className="truncate font-medium" title={kit.name}>
                    {kit.name}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <Swatch colour={kit.colours.background || DEFAULT_BACKGROUND} label="Background" />
                    <Swatch colour={kit.colours.accent || DEFAULT_ACCENT} label="Button colour" />
                    <span className="ml-1 text-sm text-muted-foreground">End card colours</span>
                  </div>
                  <p className="truncate text-sm text-muted-foreground" title={kit.end_card.headline}>
                    {kit.end_card.headline ? `End card: ${kit.end_card.headline}` : "No end card text"}
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={Palette}
          title="No brand kits yet"
          action={
            <Button onClick={() => go("brands/new")}>
              <Plus /> Create your first brand kit
            </Button>
          }
        >
          A brand kit keeps one product's logo, end card colours and end card text together, so you do not have to enter them again for every video.
        </EmptyState>
      )}
    </>
  )
}

function BrandForm({ kit }: { kit: BrandKit | null }) {
  const { refresh } = useStudio()
  const [name, setName] = useState(kit?.name ?? "")
  const [colours, setColours] = useState<Brand>(kit?.colours ?? {})
  const [card, setCard] = useState<Partial<EndCard>>(kit?.end_card ?? {})
  const [logoData, setLogoData] = useState<string | null>(null)
  const [stamp] = useState(() => Date.now())
  const [problems, setProblems] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [guidelines, setGuidelines] = useState<Record<string, string>>(kit?.guidelines ?? {})
  const [link, setLink] = useState("")
  /** Reading a website or a screenshot: what is being read, and how it went. */
  const [reading, setReading] = useState<string | null>(null)
  const [read, setRead] = useState<{ ok: boolean; text: string } | null>(null)

  /** Fills the form from a website address or a screenshot of the site. Nothing is saved until Save is pressed. */
  async function fill(from: File | string) {
    setRead(null)
    setReading(typeof from === "string" ? from : from.name)
    const result = await api.suggestBrand(from)
    setReading(null)
    if (!result.ok) {
      setRead({ ok: false, text: result.problems.join(" ") })
      return
    }
    const found = result.kit
    if (found.name) setName((old) => old.trim() || found.name)
    if (found.colours.background) setColours(found.colours)
    if (Object.keys(found.end_card).length) setCard((old) => ({ ...old, ...found.end_card }))
    if (found.guidelines) setGuidelines(found.guidelines)
    if (result.logo) setLogoData(result.logo)
    setRead({ ok: true, text: `Filled in from ${typeof from === "string" ? "the website" : "your screenshot"}${result.logo ? ", logo included" : "; no logo was found, so add one below"}. Check it, change what you like, then save.` })
  }

  const logoShown = logoData || kitLogo(kit, stamp)
  const setLine = (patch: Partial<EndCard>) => setCard((old) => ({ ...old, ...patch }))

  async function save() {
    setSaving(true)
    const result = await api.saveBrand(kit?.id ?? null, { name, colours, end_card: card, guidelines }, logoData)
    setSaving(false)
    if (!result.ok) {
      setProblems(result.problems)
      toast.error(result.problems.length === 1 ? result.problems[0] : `${result.problems.length} things need fixing`, {
        description: result.problems.length === 1 ? undefined : "They are listed at the top of the page.",
      })
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }
    toast.success("Brand kit saved")
    await refresh()
    go("brands")
  }

  return (
    <>
      <PageHeader
        title={kit ? kit.name : "New brand kit"}
        hint={kit ? "Changes apply to every video that uses this kit the next time it is built." : "Fill in what you have. Everything except the name is optional."}
      >
        <Button variant="outline" onClick={() => go("brands")}>
          <ArrowLeft /> All brand kits
        </Button>
      </PageHeader>

      {problems.length > 0 && (
        <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-destructive/50 bg-destructive/10 p-4">
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Please fix {problems.length === 1 ? "this" : "these"} before saving:</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              {problems.map((problem, index) => (
                <li key={index} className="break-words">
                  {problem}
                </li>
              ))}
            </ul>
          </div>
          <Button variant="ghost" size="icon-sm" aria-label="Hide this message" onClick={() => setProblems([])}>
            <X />
          </Button>
        </div>
      )}

      <div className="space-y-5">
        <Panel icon={Sparkles} title="Fill it in from the website" hint="Give the website's address, or a screenshot of it. The name, logo, colours, end card and brand guidelines below are worked out for you.">
          <div className="flex flex-wrap gap-2">
            <Input
              aria-label="Website address"
              className="min-w-0 flex-1 basis-64"
              value={link}
              placeholder="finshield.matsyaai.com"
              onChange={(event) => setLink(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && link.trim() && !reading) void fill(link.trim())
              }}
            />
            <Button disabled={!link.trim() || reading !== null} onClick={() => void fill(link.trim())}>
              <Globe /> Read the website
            </Button>
            <Button variant="outline" disabled={reading !== null} asChild>
              <label className="cursor-pointer">
                <Upload /> Use a screenshot
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp"
                  className="sr-only"
                  onChange={(event) => {
                    const chosen = event.target.files?.[0]
                    event.target.value = ""
                    if (chosen) void fill(chosen)
                  }}
                />
              </label>
            </Button>
          </div>
          {reading && (
            <p role="status" className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" /> Looking at {reading}… about half a minute.
            </p>
          )}
          {read && (
            <p role={read.ok ? "status" : "alert"} className={read.ok ? "mt-3 text-sm text-success" : "mt-3 text-sm text-destructive"}>
              {read.text}
            </p>
          )}
        </Panel>

        <Panel icon={Palette} title="Name and logo">
          <div className="space-y-5">
            <Field label="Name" htmlFor="brand-name" className="max-w-md" hint="Usually the product's name, for example FinShield.">
              <Input id="brand-name" value={name} placeholder="FinShield" onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Logo" hint="Shown top-right on the video and on the end card. A PNG with a transparent background works best.">
              <LogoPicker shown={logoShown} pending={logoData !== null} onPick={setLogoData} onUndo={() => setLogoData(null)} />
            </Field>
          </div>
        </Panel>

        <Panel icon={RectangleHorizontal} title="End card" hint="The closing screen of the video. Leave the headline empty for no end card.">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="grid content-start gap-x-4 gap-y-5 sm:grid-cols-2">
              <Field label="End card headline" htmlFor="brand-headline" className="sm:col-span-2">
                <Input id="brand-headline" value={card.headline || ""} placeholder="Book a free demo" onChange={(e) => setLine({ headline: e.target.value })} />
              </Field>
              <Field label="End card second line" htmlFor="brand-subline">
                <Input id="brand-subline" value={card.subline || ""} onChange={(e) => setLine({ subline: e.target.value })} />
              </Field>
              <Field label="End card button text" htmlFor="brand-cta">
                <Input id="brand-cta" value={card.cta || ""} placeholder="sales@knobly.in" onChange={(e) => setLine({ cta: e.target.value })} />
              </Field>
              <Field label="End card length (seconds)" htmlFor="brand-seconds" hint="Between 1 and 10.">
                <NumberInput
                  id="brand-seconds"
                  min={1}
                  max={10}
                  step={0.5}
                  value={card.seconds || 3}
                  onChange={(seconds) => setLine({ seconds: Math.min(10, Math.max(1, seconds)) })}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Colour
                  label="Background"
                  id="brand-background"
                  value={colours.background || DEFAULT_BACKGROUND}
                  onChange={(background) => setColours((old) => ({ ...old, background }))}
                />
                <Colour
                  label="Button colour"
                  id="brand-accent"
                  value={colours.accent || DEFAULT_ACCENT}
                  onChange={(accent) => setColours((old) => ({ ...old, accent }))}
                />
              </div>
            </div>

            <div className="max-w-sm lg:max-w-none">
              <p className="mb-2 text-sm font-medium text-foreground/85">End card preview</p>
              <EndCardPreview card={card} colours={colours} logo={logoShown} />
              <p className="mt-2 text-[0.82rem] text-muted-foreground">A rough guide only. The real end card is drawn when you build.</p>
            </div>
          </div>
        </Panel>

        <Panel icon={BookOpenText} title="Brand guidelines" hint="The brand in words. The studio follows these when it writes a script for a video that uses this kit.">
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
            {(
              [
                ["tagline", "Tagline", "See, control and protect your business cash."],
                ["about", "What it does", "One sentence on the product or company."],
                ["audience", "Who it talks to", "Owners of small businesses in India"],
                ["tone", "Tone of voice", "Calm, expert, plain-spoken"],
                ["fonts", "Typeface", "Geometric sans-serif, bold headlines"],
                ["palette", "Brand colours", "#0D9488, #F59E0B, #0F172A"],
              ] as const
            ).map(([key, label, example]) => (
              <Field key={key} label={label} htmlFor={`brand-${key}`}>
                <Textarea
                  id={`brand-${key}`}
                  className="min-h-16"
                  value={guidelines[key] ?? ""}
                  placeholder={example}
                  onChange={(event) => setGuidelines((old) => ({ ...old, [key]: event.target.value }))}
                />
              </Field>
            ))}
          </div>
        </Panel>
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 mt-5 border-t bg-background/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 side:-mx-8 side:px-8">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground">
            A video uses these unless it sets its own logo, colours or end card.
          </p>
          <Button size="lg" disabled={saving} onClick={() => void save()}>
            {saving ? <LoaderCircle className="animate-spin" /> : <Save />} Save brand kit
          </Button>
        </div>
      </div>
    </>
  )
}
