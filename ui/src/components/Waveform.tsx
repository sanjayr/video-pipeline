import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "lucide-react"

import { duration } from "@/lib/format"

const BARS = 120

/** The shape of a sound file as `BARS` heights between 0 and 1, measured from the file itself. */
async function peaksOf(source: string, signal: AbortSignal): Promise<number[]> {
  const data = await (await fetch(source, { signal })).arrayBuffer()
  const context = new AudioContext()
  try {
    const audio = await context.decodeAudioData(data)
    const samples = audio.getChannelData(0)
    const step = Math.max(1, Math.floor(samples.length / BARS))
    const peaks = Array.from({ length: BARS }, (_, bar) => {
      let top = 0
      for (let i = bar * step; i < Math.min((bar + 1) * step, samples.length); i += 8) top = Math.max(top, Math.abs(samples[i]))
      return top
    })
    const loudest = Math.max(...peaks, 0.0001)
    return peaks.map((peak) => peak / loudest)
  } finally {
    void context.close()
  }
}

/** A voice line you can see and play: its real waveform, play/pause, and a click anywhere on it to jump there. */
export function Waveform({ source, label }: { source: string; label: string }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [peaks, setPeaks] = useState<number[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [at, setAt] = useState(0)
  const [length, setLength] = useState(0)

  useEffect(() => {
    const stop = new AbortController()
    setPeaks(null)
    setFailed(false)
    setPlaying(false)
    setAt(0)
    peaksOf(source, stop.signal)
      .then(setPeaks)
      .catch(() => {
        if (!stop.signal.aborted) setFailed(true)
      })
    return () => stop.abort()
  }, [source])

  const played = length ? at / length : 0

  function toggle() {
    const player = audio.current
    if (!player) return
    if (player.paused) void player.play()
    else player.pause()
  }

  return (
    <div className="rounded-lg border bg-panel p-3">
      <audio
        ref={audio}
        src={source}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false)
          setAt(0)
        }}
        onTimeUpdate={(event) => setAt(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setLength(event.currentTarget.duration)}
      />
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? `Pause ${label}` : `Play ${label}`}
          className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground outline-none hover:bg-primary/85 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 translate-x-px fill-current" />}
        </button>
        <div
          role="slider"
          tabIndex={0}
          aria-label={`Position in ${label}`}
          aria-valuemin={0}
          aria-valuemax={Math.round(length)}
          aria-valuenow={Math.round(at)}
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect()
            if (audio.current && length) audio.current.currentTime = ((event.clientX - box.left) / box.width) * length
          }}
          onKeyDown={(event) => {
            if (!audio.current) return
            if (event.key === "ArrowRight") audio.current.currentTime = Math.min(length, at + 1)
            else if (event.key === "ArrowLeft") audio.current.currentTime = Math.max(0, at - 1)
            else if (event.key === " " || event.key === "Enter") {
              event.preventDefault()
              toggle()
            }
          }}
          className="flex h-14 min-w-0 flex-1 cursor-pointer items-center gap-px rounded outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {peaks ? (
            peaks.map((peak, index) => (
              <span
                key={index}
                className={index / BARS < played ? "min-w-0 flex-1 rounded-full bg-primary" : "min-w-0 flex-1 rounded-full bg-muted-foreground/45"}
                style={{ height: `${Math.max(6, peak * 100)}%` }}
              />
            ))
          ) : (
            <span className="text-sm text-muted-foreground">{failed ? "The waveform could not be drawn, but the line can still be played." : "Reading the sound…"}</span>
          )}
        </div>
      </div>
      <p className="mt-1.5 text-right font-mono text-xs text-muted-foreground tabular-nums">
        {duration(at)} / {duration(length)}
      </p>
    </div>
  )
}
