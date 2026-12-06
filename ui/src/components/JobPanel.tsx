import { useEffect, useRef, useState } from "react"
import { Check, ChevronDown, ChevronUp, CircleAlert, CircleCheck, LoaderCircle, Square, Wallet } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { api, type Job, type Money } from "@/lib/api"
import { cn } from "@/lib/utils"

const STAGES: [string, string][] = [
  ["validate", "Checking the project"],
  ["voice", "Recording the voice"],
  ["timing", "Working out the timing"],
  ["captions", "Writing the captions"],
  ["mix", "Balancing the sound"],
  ["estimate", "Estimating the cost"],
  ["picture", "Making the pictures"],
  ["assemble", "Putting each format together"],
  ["qc", "Final checks"],
]
const RUNNING = { quick: "Making the whole video straight through", styles: "Drawing the style catalogue", mockup: "Making the mockup", social: "Posting to social media", build: "Building your video", animate: "Animating the scene", footage: "Google Flow is making the clip", clips: "Making the clips", images: "Making the images with Google Flow", characters: "Making the characters with Google Flow", voice: "Recording the voice", backup: "Backing up", "backup-check": "Checking every backed-up file", sync: "Saving the video projects to GitHub", publish: "Publishing to GitHub", verify: "Checking the published copy" }
const STOPPED = { quick: "The video was not finished.", styles: "The style catalogue was not made.", mockup: "The mockup was not made.", social: "Not everything was posted.", build: "The build stopped.", animate: "The scene was not animated.", footage: "The clip was not made.", clips: "Making the clips stopped.", images: "Making the images stopped.", characters: "Making the characters stopped.", voice: "Recording stopped.", backup: "The backup stopped.", "backup-check": "The check stopped.", sync: "Saving to GitHub stopped.", publish: "Publishing stopped.", verify: "The check stopped." }
const DONE = {
  quick: "The whole video is made. Look at each scene, then publish when you are happy.",
  styles: "The style catalogue is ready. Open it and pick a style.",
  mockup: "The mockup is ready. Open it, then approve it or say what to change.",
  social: "Posted. The links are under Already posted.",
  build: "Build finished. Every file passed its checks.",
  animate: "The scene is ready to watch.",
  footage: "The clip is ready to watch.",
  clips: "The clips are ready. Build the video to put them into every format.",
  characters: "The characters are ready. Tick who appears in each scene, then make its image.",
  images: "The images are ready. Look at each one and approve it, or make another.",
  backup: "Backup finished. Every copied file was checked against its original.",
  "backup-check": "Every backed-up file was read again and matches its original.",
  sync: "The video projects are saved on GitHub.",
  voice: "The voice lines are recorded. Build the video to put them into every format.",
  publish: "Published to GitHub and verified.",
  verify: "The published files match your originals exactly.",
}

/** Jobs that can be cut short safely; publishing and backups always run to the end. */
const STOPPABLE = ["build", "quick", "animate", "styles", "mockup", "footage", "clips", "images", "characters", "voice"]

function stage(log: string[]): number {
  for (let i = log.length - 1; i >= 0; i--) {
    const index = STAGES.findIndex(([key]) => log[i].split(/\s+/)[0] === key)
    if (index >= 0) return index
  }
  return -1
}

function Note({ kind, icon, children }: { kind: "ok" | "warn" | "bad"; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div
      role={kind === "bad" ? "alert" : undefined}
      className={cn(
        "flex items-start gap-3 rounded-xl border p-4",
        kind === "ok" && "border-success/40 bg-success/10",
        kind === "warn" && "border-warning/40 bg-warning/10",
        kind === "bad" && "border-destructive/50 bg-destructive/10",
      )}
    >
      <span className={cn("mt-0.5 shrink-0", kind === "ok" && "text-success", kind === "warn" && "text-warning", kind === "bad" && "text-destructive")}>
        {icon}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

/** Progress, result and the live log of the job for this video. Shows nothing for other videos' jobs. */
export function JobPanel({
  job,
  name,
  estimate,
  busy,
  onApprove,
}: {
  job: Job
  name: string | null
  estimate: Money | undefined
  busy: boolean
  onApprove: () => void
}) {
  const log = useRef<HTMLPreElement>(null)
  const [stopping, setStopping] = useState(false)
  const [showLog, setShowLog] = useState(false) // the full log is for people who want the detail; closed by default
  useEffect(() => {
    if (!job.running) setStopping(false)
  }, [job.running])
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [job.log.length, showLog])

  if (!name || job.project !== name || job.status === "idle" || !job.action) return null
  const at = stage(job.log)
  const needsApproval = job.message.includes("--approve")
  const steps = job.action === "clips" ? 7 : job.action === "voice" ? 2 : STAGES.length // partial runs end after "picture" or "voice"

  return (
    <div className="space-y-3">
      {job.running ? (
        <Note kind="warn" icon={<LoaderCircle className="size-5 animate-spin" />}>
          <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
            <div className="min-w-0 flex-1 basis-64">
              <p role="status" className="font-medium">{stopping ? "Stopping…" : `${RUNNING[job.action]}…`}</p>
              <p className="text-sm text-muted-foreground">This page updates by itself. You can leave it open and wait.</p>
            </div>
            {STOPPABLE.includes(job.action) && (
              <Button
                variant="outline"
                size="sm"
                disabled={stopping}
                onClick={async () => {
                  setStopping(true)
                  const result = await api.stopJob()
                  if (!result.ok) {
                    setStopping(false)
                    toast.error(result.problems.join(" "))
                  }
                }}
              >
                <Square /> Stop
              </Button>
            )}
          </div>
          {(job.action === "animate" || job.action === "mockup" || job.action === "styles" || job.action === "footage") && (
            <p className="mt-2 text-sm text-muted-foreground">
              {job.action === "animate" && `${job.log.filter((line) => /ready to watch/.test(line)).length} scenes ready so far · `}
              {job.began ? `${Math.max(0, Math.floor((Date.now() / 1000 - job.began) / 60))} minutes so far` : "Starting…"}
            </p>
          )}
          {(job.action === "build" || job.action === "clips" || job.action === "voice") && (
            <div className="mt-3">
              <Progress value={at < 0 ? 3 : ((at + 1) / steps) * 100} className="h-2" />
              <p className="mt-1.5 text-sm text-muted-foreground">
                {at < 0 ? "Starting…" : `Step ${at + 1} of ${steps} · ${STAGES[at][1]}`}
              </p>
            </div>
          )}
        </Note>
      ) : job.status === "done" ? (
        <Note kind="ok" icon={<CircleCheck className="size-5" />}>
          <p className="font-medium">{DONE[job.action]}</p>
        </Note>
      ) : needsApproval ? (
        <Note kind="warn" icon={<Wallet className="size-5" />}>
          <p className="font-medium">This uses paid video generation.</p>
          <p className="mt-0.5">
            Estimated cost: <b>${estimate?.usd ?? "?"}</b> and <b>₹{estimate?.inr ?? "?"}</b> at most; clips already made are reused and not
            charged again. Nothing has been spent yet.
          </p>
          <Button className="mt-3" disabled={busy} onClick={onApprove}>
            <Check /> {job.action === "clips" ? "Approve and make the clips" : "Approve and build"}
          </Button>
        </Note>
      ) : (
        <Note kind="bad" icon={<CircleAlert className="size-5" />}>
          <p className="font-medium">{STOPPED[job.action]}</p>
          <p className="mt-0.5 break-words whitespace-pre-wrap">{job.message || "Something went wrong."}</p>
        </Note>
      )}

      {job.log.length > 0 && (
        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 truncate text-sm text-muted-foreground">
              <span className="font-medium">Activity log</span>
              {!showLog && <span className="ml-2 font-mono text-xs">{job.log[job.log.length - 1]}</span>}
            </p>
            <Button variant="ghost" size="sm" aria-expanded={showLog} onClick={() => setShowLog((open) => !open)}>
              {showLog ? <ChevronUp className="text-brand" /> : <ChevronDown className="text-brand" />}
              {showLog ? "Hide details" : "Show details"}
            </Button>
          </div>
          {showLog && (
          <pre
            ref={log}
            tabIndex={0}
            role="region"
            aria-label="Activity log"
            className="max-h-72 overflow-auto rounded-xl border bg-media p-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-[#d9d6cf]"
          >
            {job.log.map((line, index) => {
              const match = /^([a-z]+)(\s+)(.*)$/.exec(line)
              const known = match && (STAGES.some(([key]) => key === match[1]) || ["publish", "release", "restore", "cache"].includes(match[1]))
              return (
                <div key={index} className={cn("min-h-[1.4em]", /\bFAIL\b/.test(line) && "text-destructive")}>
                  {known && match ? (
                    <>
                      <span className="text-[#f2a160]">{match[1]}</span>
                      {match[2]}
                      {match[3]}
                    </>
                  ) : (
                    line
                  )}
                </div>
              )
            })}
          </pre>
          )}
        </div>
      )}
    </div>
  )
}
