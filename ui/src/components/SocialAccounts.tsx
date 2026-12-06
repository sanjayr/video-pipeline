import { useEffect, useState } from "react"
import { Check, CircleCheck, CircleDashed, ExternalLink, Plug, Unplug, Wrench, X } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { api, type SocialAccount } from "@/lib/api"

/** Setting up one platform: where its keys are made, the steps in order, and what each key is called on that page. */
const SETUP: Record<string, { site: string; address: string; steps: string[]; labels: Record<string, string>; then: string }> = {
  youtube: {
    site: "Google Cloud Console",
    address: "https://console.cloud.google.com/apis/credentials",
    steps: [
      "Create a project (any name), then under APIs & Services, Library, switch on YouTube Data API v3.",
      "Under OAuth consent screen choose External, fill in the app name and your email, and add your own Google account as a test user.",
      "Under Credentials press Create credentials, OAuth client ID, and choose the type Desktop app.",
      "Copy the Client ID and Client secret it shows and paste them below.",
    ],
    labels: { YOUTUBE_CLIENT_ID: "Client ID", YOUTUBE_CLIENT_SECRET: "Client secret" },
    then: "Saved. Now press Connect and sign in to the Google account that owns the channel.",
  },
  linkedin: {
    site: "LinkedIn Developers",
    address: "https://www.linkedin.com/developers/apps",
    steps: [
      "Press Create app. Give it a name, link it to your LinkedIn company page and add a logo.",
      "On the Products tab add Share on LinkedIn and Sign In with LinkedIn using OpenID Connect.",
      "On the Auth tab, under Authorized redirect URLs, add exactly: http://localhost:8765/oauth/linkedin",
      "Copy the Client ID and Client Secret from the Auth tab and paste them below.",
    ],
    labels: { LINKEDIN_CLIENT_ID: "Client ID", LINKEDIN_CLIENT_SECRET: "Client Secret" },
    then: "Saved. Now press Connect and sign in to LinkedIn.",
  },
  instagram: {
    site: "Meta for Developers",
    address: "https://developers.facebook.com/apps",
    steps: [
      "Your Instagram account must be a Business or Creator account (Instagram app, Settings, Account type).",
      "Press Create app, choose Other, then Business, and add the Instagram product.",
      "Under Instagram, API setup with Instagram login, add your Instagram account and press Generate token.",
      "Copy the token and paste it below. It lasts 60 days; paste a new one here when it runs out.",
    ],
    labels: { INSTAGRAM_TOKEN: "Access token" },
    then: "Saved. Instagram is ready to post to.",
  },
}

/**
 * The owner's social accounts: which are connected, as whom, and how to connect the rest. Each platform is set up
 * once: the steps and the boxes for its keys open right here, so no file has to be edited by hand. Signing in happens
 * on the platform's own page in a new tab; the studio only ever receives permission to post.
 */
export function SocialAccounts() {
  const [accounts, setAccounts] = useState<SocialAccount[] | null>(null)
  const [waiting, setWaiting] = useState<string | null>(null)
  /** The platform whose setup steps are open, and what has been typed into its boxes. */
  const [open, setOpen] = useState<string | null>(null)
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const read = () => api.social().then((found) => setAccounts(found.platforms))
  useEffect(() => {
    void read()
  }, [])
  // While a sign-in is open in another tab, look for its result every few seconds.
  useEffect(() => {
    if (!waiting) return
    let looking = false // a slow answer is not overtaken by the next look
    const timer = window.setInterval(async () => {
      if (document.hidden || looking) return
      looking = true
      try {
        const found = (await api.social()).platforms
        setAccounts(found)
        if (found.find((account) => account.id === waiting)?.connected) {
          setWaiting(null)
          toast.success("Connected.")
        }
      } catch {
        /* the next look tries again */
      } finally {
        looking = false
      }
    }, 3000)
    return () => window.clearInterval(timer)
  }, [waiting])

  async function connect(platform: string) {
    const result = await api.socialConnect(platform)
    if (!result.ok) return void toast.error(result.problems.join(" "))
    window.open(result.url, "_blank", "noopener")
    setWaiting(platform)
  }

  async function saveKeys(account: SocialAccount) {
    setSaving(true)
    const result = await api.socialKeys(account.id, Object.fromEntries(account.missing.map((key) => [key, typed[key] ?? ""])))
    setSaving(false)
    if (!result.ok) return void toast.error(result.problems.join(" "))
    setAccounts(result.platforms)
    setTyped({})
    setOpen(null)
    toast.success(SETUP[account.id].then)
  }

  if (!accounts) return null
  return (
    <ul className="divide-y">
      {accounts.map((account) => {
        const setup = SETUP[account.id]
        const needsKeys = !account.connected && account.missing.length > 0
        return (
          <li key={account.id} className="py-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {account.connected ? <CircleCheck className="size-5 shrink-0 text-success" /> : <CircleDashed className="size-5 shrink-0 text-muted-foreground" />}
              <div className="min-w-0 flex-1 basis-64">
                <p className="font-medium">{account.name}</p>
                <p className="text-sm text-muted-foreground">
                  {account.connected
                    ? `Connected${account.account ? " as " + account.account : ""}${account.expires ? ". Sign in again before " + account.expires : ""}.`
                    : needsKeys
                      ? "Not set up yet. It takes about ten minutes, once."
                      : waiting === account.id
                        ? "Finish signing in on the page that opened…"
                        : "Set up. Press Connect and sign in."}
                </p>
              </div>
              {needsKeys && (
                <Button variant={open === account.id ? "ghost" : "outline"} size="sm" onClick={() => setOpen(open === account.id ? null : account.id)}>
                  {open === account.id ? <X /> : <Wrench />} {open === account.id ? "Close" : "Set up"}
                </Button>
              )}
              {account.signs_in && !account.connected && !needsKeys && (
                <Button size="sm" onClick={() => void connect(account.id)}>
                  <Plug /> Connect
                </Button>
              )}
              {account.signs_in && account.connected && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground"
                  onClick={async () => {
                    await api.socialDisconnect(account.id)
                    void read()
                  }}
                >
                  <Unplug /> Disconnect
                </Button>
              )}
            </div>

            {needsKeys && open === account.id && (
              <div className="mt-3 ml-9 max-w-2xl rounded-lg border bg-panel/60 p-4">
                <a href={setup.address} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-soft underline underline-offset-2">
                  Open {setup.site} <ExternalLink className="size-3.5" />
                </a>
                <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
                  {setup.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {account.missing.map((key) => (
                    <label key={key} className="block text-sm">
                      <span className="mb-1 block font-medium">{setup.labels[key] ?? key}</span>
                      <Input
                        type="password"
                        autoComplete="off"
                        value={typed[key] ?? ""}
                        onChange={(event) => setTyped((old) => ({ ...old, [key]: event.target.value.trim() }))}
                      />
                    </label>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Button size="sm" disabled={saving || account.missing.some((key) => !typed[key])} onClick={() => void saveKeys(account)}>
                    <Check /> Save
                  </Button>
                  <p className="min-w-0 flex-1 basis-56 text-xs text-muted-foreground">
                    Kept only in the keys file on this computer, never in a video project or on GitHub.
                  </p>
                </div>
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
