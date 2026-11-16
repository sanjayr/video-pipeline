import { Link2, Send, Users, Wallet } from "lucide-react"

import { Integrations, PageHeader, Panel } from "@/components/shared"
import { ShareStudio } from "@/components/ShareStudio"
import { SocialAccounts } from "@/components/SocialAccounts"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useStudio } from "@/lib/studio"

export function Settings() {
  const state = useStudio().state!
  const { prices } = state.options
  const rows = [
    ...Object.entries(prices.sarvam).map(([model, price]) => ["Sarvam voice", model, `₹${price} per 10,000 characters`]),
    ...Object.entries(prices.fal).map(([model, price]) => ["fal.ai video", model, `$${price} per second`]),
  ]
  return (
    <>
      <PageHeader title="Settings" hint="Which services are connected, and the prices used to estimate cost." />
      <div className="space-y-5">
        <Panel icon={Link2} title="Integrations" hint="Restart the studio after adding a key.">
          <Integrations state={state} detailed />
        </Panel>

        <Panel
          icon={Send}
          title="Social accounts"
          hint={
            <>
              For posting finished videos from the Publish step. Each needs a one-time setup, described step by step in the{" "}
              <a href="#guide" className="text-primary-soft underline underline-offset-2">
                User Guide
              </a>
              .
            </>
          }
        >
          <SocialAccounts />
        </Panel>

        <Panel icon={Users} title="Share with testers">
          <ShareStudio />
        </Panel>

        <Panel icon={Wallet} title="Prices used for cost estimates">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-muted-foreground">Service</TableHead>
                <TableHead className="text-muted-foreground">Model</TableHead>
                <TableHead className="text-muted-foreground">Price</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(([service, model, price]) => (
                <TableRow key={service + model}>
                  <TableCell className="py-3 font-medium">{service}</TableCell>
                  <TableCell className="whitespace-normal">{model}</TableCell>
                  <TableCell>{price}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="mt-4 text-sm text-muted-foreground">
            Prices, sizes, loudness and backup folders are edited in{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-foreground">D:\VideoPipeline\config\settings.yaml</code>.
          </p>
        </Panel>
      </div>
    </>
  )
}
