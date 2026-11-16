import { useEffect, useState } from "react"
import { Download, SquarePlay } from "lucide-react"

import { EmptyState, PageHeader } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { api, type Sample } from "@/lib/api"
import { fileSize } from "@/lib/format"
import { cn } from "@/lib/utils"

/** The sample videos: what the studio's animated scenes can look like. One plays large; the rest are a click away. */
export function Samples() {
  const [samples, setSamples] = useState<Sample[] | null>(null)
  const [problem, setProblem] = useState("")
  const [open, setOpen] = useState<string | null>(null)

  useEffect(() => {
    api
      .samples()
      .then((reply) => {
        setSamples(reply.samples)
        setOpen((now) => now ?? reply.samples[0]?.file ?? null)
      })
      .catch(() => setProblem("The samples could not be loaded. Check that the studio is still running, then reload this page."))
  }, [])

  const playing = samples?.find((sample) => sample.file === open) ?? null

  return (
    <div>
      <PageHeader title="Samples" hint="Ten-second videos that show what an animated scene can look like: product screens, maps and charts. The studio's animator learns from these same scenes." />

      {problem && <p className="rounded-xl border bg-card p-6 text-muted-foreground" role="alert">{problem}</p>}

      {!samples && !problem && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="aspect-video rounded-xl" />
          ))}
        </div>
      )}

      {samples && !samples.length && (
        <EmptyState icon={SquarePlay} title="No samples on this computer yet">
          Sample videos are kept in the studio's demos folder. Put MP4 files there and they appear here.
        </EmptyState>
      )}

      {playing && (
        <section className="mb-8 overflow-hidden rounded-xl border bg-card" aria-label={`Now playing: ${playing.title}`}>
          <video key={playing.file} src={playing.url} poster={playing.still} controls autoPlay loop playsInline className="aspect-video w-full bg-media" />
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <h2 className="font-heading text-lg font-bold tracking-tight">{playing.title}</h2>
              {playing.shows && <p className="mt-0.5 text-muted-foreground">{playing.shows}</p>}
            </div>
            <Button asChild variant="outline">
              <a href={playing.url} download={playing.file}>
                <Download aria-hidden="true" />
                Download ({fileSize(playing.bytes)})
              </a>
            </Button>
          </div>
        </section>
      )}

      {samples && samples.length > 1 && (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {samples.map((sample) => (
            <li key={sample.file}>
              <button
                type="button"
                onClick={() => {
                  setOpen(sample.file)
                  window.scrollTo({ top: 0, behavior: "smooth" })
                }}
                aria-pressed={sample.file === open}
                className={cn(
                  "block w-full overflow-hidden rounded-xl border bg-card text-left outline-none transition-colors hover:border-primary/60 focus-visible:ring-3 focus-visible:ring-ring/50",
                  sample.file === open && "border-primary ring-1 ring-primary",
                )}
              >
                <img src={sample.still} alt="" loading="lazy" className="aspect-video w-full bg-media object-cover" />
                <span className="block p-3">
                  {sample.kind && <span className="block text-xs font-medium tracking-wide text-muted-foreground uppercase">{sample.kind}</span>}
                  <span className="mt-0.5 block font-medium">{sample.title}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
