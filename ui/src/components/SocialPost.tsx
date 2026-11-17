import { useEffect, useState } from "react"
import { ExternalLink, Send, Settings } from "lucide-react"
import { toast } from "sonner"

import { Field, Pick } from "@/components/fields"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { api, type BuiltFile, type SocialAccount, type SocialPostRecord } from "@/lib/api"
import { shape } from "@/lib/format"

/** The shape each platform shows best, most wanted first. */
const BEST: Record<string, string[]> = {
  youtube: ["16x9", "9x16", "1x1", "4x5"],
  instagram: ["9x16", "4x5", "1x1", "16x9"],
  linkedin: ["4x5", "1x1", "16x9", "9x16"],
}

/**
 * Posts this video's finished files to the owner's own YouTube, Instagram and LinkedIn. One title and one text
 * for all; each platform gets the shape that suits it. Nothing is posted until the owner confirms.
 */
export function SocialPost({
  name,
  files,
  title: videoTitle,
  suggestion,
  busy,
  stamp,
  onPost,
}: {
  name: string
  files: BuiltFile[]
  title: string
  /** Words to start the post's text with: the script's key message and call to action. */
  suggestion: string
  busy: boolean
  /** Changes whenever a job ends, so the list of posts is read again. */
  stamp: number
  onPost: (posts: { platform: string; file: string }[], title: string, text: string, privacy: string) => void
}) {
  const [accounts, setAccounts] = useState<SocialAccount[] | null>(null)
  const [posts, setPosts] = useState<SocialPostRecord[]>([])
  const [chosen, setChosen] = useState<Record<string, boolean>>({})
  const [formats, setFormats] = useState<Record<string, string>>({})
  const [title, setTitle] = useState(videoTitle)
  const [text, setText] = useState(suggestion)
  const [privacy, setPrivacy] = useState("private")
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    let alive = true
    void api.social().then((found) => alive && setAccounts(found.platforms))
    return () => {
      alive = false
    }
  }, [])
  useEffect(() => {
    let alive = true
    void api.posts(name).then((found) => alive && setPosts(found.posts))
    return () => {
      alive = false
    }
  }, [name, stamp])

  // Only whole, checked, full-size videos can be posted; the lighter copies and WhatsApp versions are not offered.
  const videos = files.filter((file) => file.exists && file.passed !== false && !file.variant && file.name.endsWith(".mp4"))
  if (!accounts || !videos.length) return null
  const connected = accounts.filter((account) => account.connected)
  const fileFor = (platform: string) => {
    const wanted = formats[platform] ?? BEST[platform].find((format) => videos.some((file) => file.format === format))
    return videos.find((file) => file.format === wanted) ?? videos[0]
  }
  const going = connected.filter((account) => chosen[account.id])
  const names = going.map((account) => account.name).join(", ")
  const publicly = going.some((account) => account.id !== "youtube") || privacy === "public"

  return (
    <section className="mt-5 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Send className="size-5 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="font-medium">Post to social media</h2>
          <p className="text-sm text-muted-foreground">
            {connected.length ? "Straight to your own accounts. Nothing is posted until you confirm." : "Connect YouTube, Instagram or LinkedIn once, then post from here."}
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <a href="#settings">
            <Settings className="size-4" /> {connected.length ? "Accounts" : "Connect an account"}
          </a>
        </Button>
      </div>

      {connected.length > 0 && (
        <div className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {accounts.map((account) => {
              const file = fileFor(account.id)
              return (
                <div key={account.id} className={account.connected ? "rounded-lg border p-3" : "rounded-lg border border-dashed p-3 opacity-70"}>
                  <label className="flex items-center gap-2.5 font-medium">
                    <input
                      type="checkbox"
                      className="size-4 accent-primary"
                      disabled={!account.connected || busy}
                      checked={Boolean(account.connected && chosen[account.id])}
                      onChange={(event) => setChosen((old) => ({ ...old, [account.id]: event.target.checked }))}
                    />
                    {account.name}
                  </label>
                  <p className="mt-1 truncate text-sm text-muted-foreground">{account.connected ? (account.account ?? "Connected") : "Not connected"}</p>
                  {account.connected && videos.length > 1 && (
                    <div className="mt-2">
                      <Pick
                        id={`post-format-${account.id}`}
                        value={file.format}
                        onChange={(value) => setFormats((old) => ({ ...old, [account.id]: value }))}
                        options={videos.map((item) => [item.format, shape(item.format)] as [string, string])}
                      />
                    </div>
                  )}
                  {account.id === "instagram" && account.connected && file.format !== "9x16" && (
                    <p className="mt-1.5 text-xs text-warning">Reels look best in 9:16.</p>
                  )}
                </div>
              )
            })}
          </div>

          <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Field label="Title" htmlFor="post-title" hint="Shown on YouTube and LinkedIn.">
              <Input id="post-title" value={title} maxLength={100} onChange={(event) => setTitle(event.target.value)} />
            </Field>
            {chosen.youtube && (
              <Field label="On YouTube, who can see it" htmlFor="post-privacy">
                <Pick
                  id="post-privacy"
                  value={privacy}
                  onChange={setPrivacy}
                  options={[
                    ["private", "Only me (check it first)"],
                    ["unlisted", "Anyone with the link"],
                    ["public", "Everyone"],
                  ]}
                />
              </Field>
            )}
          </div>
          <Field label="Text" htmlFor="post-text" hint="The YouTube description, the Instagram caption and the LinkedIn post. Add hashtags here.">
            <Textarea id="post-text" className="min-h-24" value={text} onChange={(event) => setText(event.target.value)} />
          </Field>
          <Button disabled={busy || !going.length || !title.trim()} onClick={() => setConfirming(true)}>
            <Send /> Post{going.length ? ` to ${names}` : ""}
          </Button>
        </div>
      )}

      {posts.length > 0 && (
        <div className="mt-5 border-t pt-4">
          <h3 className="text-sm font-medium">Already posted</h3>
          <ul className="mt-2 divide-y">
            {posts.map((post) => (
              <li key={post.platform + post.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                <span className="w-24 font-medium">{accounts.find((account) => account.id === post.platform)?.name ?? post.platform}</span>
                <span className="text-muted-foreground">{new Date(post.posted).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
                {post.privacy && post.privacy !== "public" && <span className="text-muted-foreground">({post.privacy})</span>}
                <a href={post.url} target="_blank" rel="noopener" className="ml-auto inline-flex items-center gap-1 text-primary-soft underline underline-offset-2">
                  Open <ExternalLink className="size-3.5" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Post to {names}?</AlertDialogTitle>
            <AlertDialogDescription>
              {publicly
                ? "This goes out on your own account where other people can see it. To take it back you delete the post on the platform itself."
                : "On YouTube it will be visible only to you until you change that in YouTube Studio."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not yet</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!title.trim()) return toast.error("Give the post a title first.")
                onPost(
                  going.map((account) => ({ platform: account.id, file: fileFor(account.id).name })),
                  title.trim(),
                  text.trim(),
                  privacy,
                )
              }}
            >
              Post now
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
