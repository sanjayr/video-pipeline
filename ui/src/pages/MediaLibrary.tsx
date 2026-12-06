import { useEffect, useMemo, useState } from "react"
import { AudioLines, Check, Download, FileText, Grid2x2, Images, List, Search, X } from "lucide-react"

import { Pick } from "@/components/fields"
import { EmptyState, PageHeader, tone } from "@/components/shared"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { api, type Asset } from "@/lib/api"
import { day, duration, fileSize, shape, variantName } from "@/lib/format"
import { useStudio } from "@/lib/studio"
import { useRemembered } from "@/lib/theme"
import { cn } from "@/lib/utils"

const TYPES: [Asset["type"] | "all", string][] = [
  ["all", "Everything"],
  ["final", "Finished videos"],
  ["clip", "Scene clips"],
  ["image", "Scene images"],
  ["character", "Characters"],
  ["voice", "Voice lines"],
  ["thumbnail", "Thumbnails"],
  ["captions", "Captions"],
  ["own", "Your own files"],
]
const TYPE_NAME = Object.fromEntries(TYPES) as Record<string, string>
const ALL = "all"
const PAGE = 60

/** A small look at an asset: the picture, a frame of the video, or an icon for sound and text. */
function Preview({ asset, controls = false, className }: { asset: Asset; controls?: boolean; className?: string }) {
  const box = cn("grid place-items-center overflow-hidden bg-media text-media-foreground", className)
  if (asset.kind === "image")
    return (
      <div className={box}>
        <img src={asset.url} alt="" loading="lazy" className="size-full object-contain" />
      </div>
    )
  if (asset.kind === "video")
    return (
      <div className={box}>
        {asset.url.startsWith("/media/") && !controls ? (
          <img src={asset.url.replace("/media/", "/media-still/") + ".jpg"} alt="" loading="lazy" className="size-full object-contain" />
        ) : (
          <video
            key={asset.url}
            src={asset.url + "#t=0.5"}
            poster={asset.url.startsWith("/media/") ? asset.url.replace("/media/", "/media-still/") + ".jpg" : undefined}
            preload="metadata"
            muted={!controls}
            playsInline
            controls={controls}
            className="size-full object-contain"
          />
        )}
      </div>
    )
  if (asset.kind === "audio")
    return (
      <div className={cn(box, "gap-2 p-3")}>
        {controls ? <audio key={asset.url} src={asset.url} controls className="w-full" /> : <AudioLines className="size-7 opacity-70" />}
      </div>
    )
  return (
    <div className={box}>
      <FileText className="size-7 opacity-70" />
    </div>
  )
}

function label(asset: Asset) {
  if (asset.type === "final") return `${shape(asset.format ?? "")}${asset.variant ? " " + variantName(asset.variant) : ""} video`
  return asset.name
}

export function MediaLibrary() {
  const { state, finished } = useStudio()
  const [assets, setAssets] = useState<Asset[] | null>(null)
  const [type, setType] = useState<string>(ALL)
  const [project, setProject] = useState(ALL)
  const [words, setWords] = useState("")
  const [inUse, setInUse] = useState(false)
  const [grid, setGrid] = useRemembered("studio-library-grid", true)
  const [selected, setSelected] = useState<string | null>(null)
  const [shown, setShown] = useState(PAGE)

  useEffect(() => {
    api
      .library()
      .then((answer) => setAssets(answer.assets))
      .catch(() => setAssets([]))
  }, [finished])

  const counts = useMemo(() => {
    const result: Record<string, number> = { [ALL]: assets?.length ?? 0 }
    for (const asset of assets ?? []) result[asset.type] = (result[asset.type] ?? 0) + 1
    return result
  }, [assets])

  const matching = useMemo(() => {
    const wanted = words.trim().toLowerCase()
    return (assets ?? []).filter(
      (asset) =>
        (type === ALL || asset.type === type) &&
        (project === ALL || asset.project === project) &&
        (!inUse || asset.in_use || asset.type === "final" || asset.type === "captions") &&
        (!wanted || `${asset.name} ${asset.title} ${asset.prompt ?? ""} ${asset.model ?? ""}`.toLowerCase().includes(wanted)),
    )
  }, [assets, type, project, words, inUse])

  useEffect(() => setShown(PAGE), [type, project, words, inUse])

  const languages = state!.options.languages
  const open = matching.find((asset) => asset.id === selected) ?? null

  if (!assets)
    return (
      <>
        <PageHeader title="Media Library" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </>
    )

  return (
    <>
      <PageHeader title="Media Library" hint="Every file the studio has made or been given, across all your videos. Nothing here is ever deleted by the studio." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            aria-label="Search the library"
            placeholder="Search by name, description or words spoken"
            value={words}
            onChange={(event) => setWords(event.target.value)}
            className="h-9 w-full rounded-lg border bg-card pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
          />
        </div>
        <div className="w-56">
          <Pick label="Video" value={project} onChange={setProject} options={[[ALL, "All videos"], ...state!.projects.map((item) => [item.name, item.title] as [string, string])]} />
        </div>
        <label className={cn("flex h-9 cursor-pointer items-center gap-2 rounded-lg border bg-card px-3 text-sm select-none", inUse && "border-primary bg-primary/10")}>
          <input type="checkbox" className="accent-primary" checked={inUse} onChange={(event) => setInUse(event.target.checked)} /> In use only
        </label>
        <div role="group" aria-label="Layout" className="flex rounded-lg border bg-card p-0.5">
          {(
            [
              [true, Grid2x2, "Grid"],
              [false, List, "List"],
            ] as const
          ).map(([value, Icon, name]) => (
            <button
              key={name}
              type="button"
              aria-pressed={grid === value}
              aria-label={name + " view"}
              title={name}
              onClick={() => setGrid(value)}
              className={cn("grid size-8 place-items-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50", grid === value && "bg-muted text-foreground")}
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Kind of file">
        {TYPES.filter(([key]) => key === ALL || counts[key]).map(([key, name]) => (
          <button
            key={key}
            type="button"
            aria-pressed={type === key}
            onClick={() => setType(key)}
            className={cn(
              "rounded-full border px-3 py-1 text-sm outline-none hover:border-primary/60 focus-visible:ring-3 focus-visible:ring-ring/50",
              type === key ? "border-primary bg-primary/10 font-medium" : "bg-card text-muted-foreground",
            )}
          >
            {name} <span className="ml-1 font-mono text-xs">{counts[key] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className={cn("grid items-start gap-5", open && "wide:grid-cols-[minmax(0,1fr)_360px]")}>
        <div className="min-w-0">
          {matching.length === 0 ? (
            <EmptyState icon={Images} title={assets.length ? "Nothing matches" : "The library is empty"}>
              {assets.length ? "Try other words, another kind of file, or all videos." : "Build a video and its files appear here."}
            </EmptyState>
          ) : grid ? (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-3">
              {matching.slice(0, shown).map((asset) => (
                <li key={asset.id}>
                  <button
                    type="button"
                    aria-pressed={selected === asset.id}
                    onClick={() => setSelected(asset.id)}
                    className={cn(
                      "w-full overflow-hidden rounded-xl border bg-card text-left outline-none hover:border-primary/70 focus-visible:ring-3 focus-visible:ring-ring/50",
                      selected === asset.id && "border-primary",
                    )}
                  >
                    <Preview asset={asset} className="aspect-video" />
                    <span className="block p-2.5">
                      <span className="block truncate text-sm font-medium">{label(asset)}</span>
                      <span className="block truncate text-xs text-muted-foreground">{asset.title}</span>
                      <span className="mt-1 flex items-center justify-between gap-2 font-mono text-xs text-muted-foreground">
                        <span>{TYPE_NAME[asset.type]}</span>
                        {asset.in_use && <Check className="size-3.5 text-success" aria-label="In use" />}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="divide-y rounded-xl border bg-card">
              {matching.slice(0, shown).map((asset) => (
                <li key={asset.id}>
                  <button
                    type="button"
                    aria-pressed={selected === asset.id}
                    onClick={() => setSelected(asset.id)}
                    className={cn("flex w-full items-center gap-3 px-3 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50", selected === asset.id && "bg-primary/10")}
                  >
                    <Preview asset={asset} className="aspect-video w-20 shrink-0 rounded-md" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{label(asset)}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {asset.title} · {TYPE_NAME[asset.type]}
                      </span>
                    </span>
                    {asset.in_use && <Badge className={cn(tone.success, "max-sm:hidden")}>In use</Badge>}
                    <span className="w-20 shrink-0 text-right font-mono text-xs text-muted-foreground max-sm:hidden">{fileSize(asset.bytes)}</span>
                    <span className="w-24 shrink-0 text-right text-xs text-muted-foreground max-md:hidden">{day(asset.created)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {matching.length > shown && (
            <Button variant="outline" className="mt-4" onClick={() => setShown(shown + PAGE)}>
              Show {Math.min(PAGE, matching.length - shown)} more of {matching.length}
            </Button>
          )}
        </div>

        {open && (
          <aside className="top-20 rounded-xl border bg-card wide:sticky" aria-label="File details">
            <header className="flex items-center justify-between gap-2 border-b px-3.5 py-2.5">
              <h2 className="truncate text-sm font-semibold">{label(open)}</h2>
              <Button variant="ghost" size="icon-sm" aria-label="Close details" onClick={() => setSelected(null)}>
                <X />
              </Button>
            </header>
            <div className="p-3.5">
              <Preview asset={open} controls className={cn("rounded-lg", open.kind === "audio" || open.kind === "text" ? "h-24" : "aspect-video")} />
              {open.prompt && (
                <p className="mt-3 text-sm">
                  <span className="text-muted-foreground">{open.type === "voice" ? "It says: " : open.type === "thumbnail" ? "Headline: " : "Made from: "}</span>
                  {open.prompt}
                </p>
              )}
              <dl className="mt-3 space-y-1.5 text-sm">
                {(
                  [
                    ["Type of file", TYPE_NAME[open.type]],
                    ["Video", open.title],
                    ["Version", `v${open.version} · ${languages[open.language] || open.language}`],
                    ["Model", [open.provider, open.model].filter(Boolean).join(" · ")],
                    ["Attempt", open.take != null ? String(open.take) : ""],
                    ["Length", open.seconds != null ? duration(open.seconds) : ""],
                    ["Made", day(open.created)],
                    ["Size", fileSize(open.bytes)],
                    ["Cost", open.cost && (open.cost.usd || open.cost.inr) ? [open.cost.usd ? `$${open.cost.usd}` : "", open.cost.inr ? `₹${open.cost.inr}` : ""].filter(Boolean).join(" + ") : ""],
                    ["Used now", open.in_use == null ? "" : open.in_use ? "Yes" : "No"],
                  ] as [string, string][]
                )
                  .filter(([, value]) => value)
                  .map(([name, value]) => (
                    <div key={name} className="flex justify-between gap-3">
                      <dt className="shrink-0 text-muted-foreground">{name}</dt>
                      <dd className="truncate text-right">{value}</dd>
                    </div>
                  ))}
              </dl>
              {open.sha256 && (
                <p className="mt-3 font-mono text-[0.7rem] break-all text-muted-foreground" title="Checksum (SHA-256): proves the file has not changed">
                  sha256 {open.sha256}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild size="sm">
                  <a href={open.url} download={open.type === "final" || open.type === "captions" || open.type === "thumbnail" || open.type === "own" ? open.name : `${open.project}_${open.name.replace(/[^A-Za-z0-9]+/g, "_")}`}>
                    <Download /> Download
                  </a>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <a href={`#p/${open.project}`}>Open the video</a>
                </Button>
              </div>
            </div>
          </aside>
        )}
      </div>
    </>
  )
}
