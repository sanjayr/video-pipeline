import { useEffect, useState } from "react"
import { Copy, KeyRound, LoaderCircle, Power, RefreshCw, Share2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { api, holdSignIn, type Sharing } from "@/lib/api"
import { useStudio } from "@/lib/studio"

function copy(text: string, said: string) {
  void navigator.clipboard
    .writeText(text)
    .then(() => toast.success(said))
    .catch(() => toast.error("Could not copy. Select it and copy by hand."))
}

/**
 * Sharing the studio with testers: one switch. Switching it on puts a login in front of the whole studio, makes a
 * tester password and asks for a web link to this computer. The owner signs in with their own password; testers
 * get a limited studio. Everything stops when it is switched off.
 */
export function ShareStudio() {
  const [sharing, setSharing] = useState<Sharing | null>(null)
  const [password, setPassword] = useState("")
  /** The tester password, known only right after it is made: the studio keeps no readable copy. */
  const [tester, setTester] = useState<string | null>(null)
  const [working, setWorking] = useState(false)
  const { refresh } = useStudio()

  useEffect(() => {
    api.sharing().then(setSharing).catch(() => undefined)
  }, [])
  // The link takes a few seconds to arrive after sharing starts: keep looking until it is there.
  useEffect(() => {
    if (!sharing?.on || sharing.link || sharing.problem) return
    const timer = window.setInterval(() => {
      if (document.hidden) return // no need to look while the tab is in the background
      api.sharing().then(setSharing).catch(() => undefined) // the next tick tries again
    }, 2000)
    return () => window.clearInterval(timer)
  }, [sharing])

  async function change(run: () => Promise<({ ok: true; tester_password?: string } & Sharing) | { ok: false; problems: string[] }>) {
    setWorking(true)
    holdSignIn(6000)
    const result = await run()
    setWorking(false)
    if (!result.ok) return void toast.error(result.problems.join(" "))
    setSharing(result)
    if (result.tester_password) setTester(result.tester_password)
    void refresh() // the rest of the page learns that sharing is on or off (Sign out appears or goes)
  }

  if (!sharing) return null
  if (!sharing.on)
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Lets friends try the studio from their own computers through a private web link. While it is on, the studio asks everyone for a password, you
          included. Testers get a limited studio: only videos made by testers, no keys, social accounts, GitHub, backups or paid generation, and a daily
          allowance of {sharing.limits.animate} animated scenes and {sharing.limits.claude} writing requests.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block w-72 max-w-full text-sm">
            <span className="mb-1 block font-medium">Choose your own password</span>
            <Input type="password" autoComplete="new-password" value={password} placeholder="At least 8 characters" onChange={(event) => setPassword(event.target.value)} />
          </label>
          <Button disabled={working || password.length < 8} onClick={() => void change(() => api.setSharing(true, password)).then(() => setPassword(""))}>
            {working ? <LoaderCircle className="animate-spin" /> : <Share2 />} Start sharing
          </Button>
        </div>
        {!sharing.tool && (
          <p className="text-sm text-warning">
            The link needs a free tool from Cloudflare called cloudflared, which is not on this computer yet. Without it the login still works, but only
            on this computer. The User Guide says how to add it.
          </p>
        )}
      </div>
    )

  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-panel/60 p-4">
        <p className="text-sm font-medium">Link for testers</p>
        {sharing.link ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 basis-64 text-sm break-all">{sharing.link}</code>
            <Button variant="ghost" size="sm" onClick={() => copy(sharing.link!, "Link copied.")}>
              <Copy /> Copy
            </Button>
          </div>
        ) : sharing.problem === "missing" ? (
          <p className="mt-1.5 text-sm text-warning">
            cloudflared is not on this computer, so there is no link yet. Add it (see the User Guide), then press New link.
          </p>
        ) : sharing.problem ? (
          <p className="mt-1.5 text-sm text-warning">{sharing.problem}</p>
        ) : (
          <p role="status" className="mt-1.5 flex items-center gap-2 text-sm text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin" /> Asking for a link… a few seconds
          </p>
        )}
        <p className="mt-4 text-sm font-medium">Tester password</p>
        {tester ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 basis-64 text-sm">{tester}</code>
            <Button variant="ghost" size="sm" onClick={() => copy(tester, "Password copied.")}>
              <Copy /> Copy
            </Button>
          </div>
        ) : (
          <p className="mt-1.5 text-sm text-muted-foreground">Shown only when it is made. Make a new one if you did not note it down.</p>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          Send testers the link and this password. The link changes each time sharing starts or the studio is restarted. This computer must stay on, and
          only one build or animation runs at a time.
        </p>
      </div>
      <p className="text-sm text-muted-foreground">
        Used today by testers: {sharing.used.animate ?? 0} of {sharing.limits.animate} animated scenes, {sharing.used.claude ?? 0} of {sharing.limits.claude}{" "}
        writing requests. Videos made by testers: {sharing.videos}.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" disabled={working} onClick={() => void change(() => api.sharingChange("password"))}>
          <KeyRound /> New tester password
        </Button>
        <Button variant="outline" size="sm" disabled={working} onClick={() => void change(() => api.sharingChange("link"))}>
          <RefreshCw /> New link
        </Button>
        <Button variant="outline" size="sm" disabled={working} onClick={() => void change(() => api.setSharing(false, "")).then(() => setTester(null))}>
          <Power /> Stop sharing
        </Button>
      </div>
    </div>
  )
}
