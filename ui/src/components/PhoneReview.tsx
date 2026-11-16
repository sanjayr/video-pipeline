import { useEffect, useState } from "react"
import { Copy, Link2, Link2Off, Smartphone } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { api, type ReviewLink } from "@/lib/api"

/**
 * A link for watching this video's finished files on a phone on the same Wi-Fi. Off until asked for. The link
 * opens a separate watch-only page, never the studio, and stops working when it is switched off or the studio closes.
 */
export function PhoneReview({ name }: { name: string }) {
  const [review, setReview] = useState<ReviewLink | null>(null)
  const [working, setWorking] = useState(false)

  useEffect(() => {
    let alive = true
    api
      .review(name)
      .then((found) => alive && setReview(found))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [name])

  async function turn(on: boolean) {
    setWorking(true)
    const result = await api.setReview(name, on)
    setWorking(false)
    if (!result.ok) toast.error(result.problems.join(" "))
    else setReview(result)
  }

  if (!review) return null
  return (
    <section className="mt-5 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Smartphone className="size-5 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="font-medium">Watch on your phone</h2>
          <p className="text-sm text-muted-foreground">
            {review.on
              ? "Open this link on a phone that is on the same Wi-Fi. It can only play and save the finished files."
              : "Makes a private link for a phone on the same Wi-Fi. It shows only the finished files, never the studio."}
          </p>
        </div>
        <Button variant="outline" disabled={working} onClick={() => void turn(!review.on)}>
          {review.on ? <Link2Off /> : <Link2 />} {review.on ? "Turn the link off" : "Make a phone link"}
        </Button>
      </div>
      {review.on && review.link && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border bg-panel/60 px-3 py-2">
          <code className="min-w-0 flex-1 basis-64 text-sm break-all">{review.link}</code>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              void navigator.clipboard
                .writeText(review.link!)
                .then(() => toast.success("Link copied. Send it to your phone, for example in a WhatsApp message to yourself."))
                .catch(() => toast.error("Could not copy. Select the link and copy it by hand."))
            }
          >
            <Copy /> Copy
          </Button>
        </div>
      )}
      {review.on && !review.link && (
        <p role="alert" className="mt-3 text-sm text-warning">
          This computer is not on a network, so a phone cannot reach it. Connect to Wi-Fi and make the link again.
        </p>
      )}
      {review.on && review.link && (
        <p className="mt-2 text-xs text-muted-foreground">
          The first time, Windows may ask whether to allow Python on the network: choose Allow on private networks. The link stops working when you turn it
          off or close the studio, and a new one is made each time.
        </p>
      )}
    </section>
  )
}
