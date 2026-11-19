import { useState } from "react"
import { Archive, ArchiveRestore, Clapperboard, Ellipsis, Pencil, Plus, Settings2, Trash2, Undo2 } from "lucide-react"
import { DropdownMenu } from "radix-ui"
import { toast } from "sonner"

import { EmptyState, PageHeader, ProjectCard } from "@/components/shared"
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
import { api, type ProjectSummary } from "@/lib/api"
import { day } from "@/lib/format"
import { go, useStudio } from "@/lib/studio"

const item =
  "flex cursor-default items-center gap-2.5 rounded-md px-2.5 py-2 text-sm outline-none select-none data-[highlighted]:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground"

export function Projects() {
  const { state, refresh, job } = useStudio()
  const [showArchived, setShowArchived] = useState(false)
  /** The video the owner has asked to delete, until they confirm or cancel. */
  const [deleting, setDeleting] = useState<ProjectSummary | null>(null)
  const projects = state!.projects
  const archived = state!.archived ?? []
  const deleted = state!.deleted ?? []
  const count = projects.length

  async function done(result: { ok: boolean; problems?: string[] }, message: string, undo?: () => Promise<unknown>) {
    if (!result.ok) {
      toast.error((result.problems ?? []).join(" ") || "That did not work.")
      return
    }
    await refresh()
    toast(message, undo ? { duration: 12000, action: { label: "Undo", onClick: () => void undo().then(refresh) } } : undefined)
  }
  const archive = async (project: ProjectSummary, on: boolean) =>
    done(await api.archive(project.name, on), on ? `"${project.title}" archived` : `"${project.title}" is back in your videos`, on ? () => api.archive(project.name, false) : undefined)
  async function remove(project: ProjectSummary) {
    setDeleting(null)
    const result = await api.remove(project.name)
    await done(result, `"${project.title}" deleted`, result.ok && result.id ? () => api.restore(result.id!) : undefined)
  }
  const restore = async (id: string, title: string) => done(await api.restore(id), `"${title}" is back in your videos`)

  const menu = (project: ProjectSummary) => {
    const busy = job.running && job.project === project.name
    return (
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Options for ${project.title}`} className="size-8 text-muted-foreground">
            <Ellipsis />
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={4} className="z-50 min-w-44 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md">
            <DropdownMenu.Item className={item} onSelect={() => go("make/" + project.name)}>
              <Pencil /> Edit
            </DropdownMenu.Item>
            <DropdownMenu.Item className={item} onSelect={() => go(`p/${project.name}/brief`)}>
              <Settings2 /> Name and settings
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            <DropdownMenu.Item className={item} disabled={busy} onSelect={() => void archive(project, !project.archived)}>
              {project.archived ? <ArchiveRestore /> : <Archive />} {project.archived ? "Move back to videos" : "Archive"}
            </DropdownMenu.Item>
            <DropdownMenu.Item className={item + " text-destructive [&_svg]:text-destructive"} disabled={busy} onSelect={() => setDeleting(project)}>
              <Trash2 /> Delete
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }
  const grid = (list: ProjectSummary[]) => (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-5">
      {list.map((project) => (
        <ProjectCard key={project.name} project={project} languages={state!.options.languages} menu={menu(project)} />
      ))}
    </div>
  )

  return (
    <>
      <PageHeader label={`Videos · ${count} ${count === 1 ? "video" : "videos"}`} title="Every version, every format." hint={count ? "Click one to open it; use ··· on a card to archive or delete it." : undefined}>
        <Button onClick={() => go("new")}>
          <Plus /> New video
        </Button>
      </PageHeader>
      {count ? (
        grid(projects)
      ) : (
        <EmptyState
          icon={Clapperboard}
          title={archived.length ? "No videos in progress" : "No videos yet"}
          action={
            <Button onClick={() => go("new")}>
              <Plus /> {archived.length ? "New video" : "Create your first video"}
            </Button>
          }
        >
          Every video you make is kept here so you can reopen, rebuild or publish it.
        </EmptyState>
      )}

      {archived.length > 0 && (
        <section className="mt-8">
          <button
            type="button"
            aria-expanded={showArchived}
            onClick={() => setShowArchived(!showArchived)}
            className="mb-3 flex items-center gap-2 rounded text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Archive className="size-4 text-muted-foreground" /> Archived ({archived.length})
            <span className="font-normal text-primary-soft underline underline-offset-2">{showArchived ? "Hide" : "Show"}</span>
          </button>
          {showArchived && grid(archived)}
        </section>
      )}

      {deleted.length > 0 && (
        <section className="mt-8 max-w-3xl">
          <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold">
            <Trash2 className="size-4 text-muted-foreground" /> Deleted ({deleted.length})
          </h2>
          <p className="mb-2 text-sm text-muted-foreground">Deleted videos are kept on this computer, so any of them can be put back.</p>
          <ul className="divide-y rounded-xl border bg-card">
            {deleted.map((video) => (
              <li key={video.id} className="flex items-center gap-3 px-3.5 py-2.5 text-sm">
                <span className="min-w-0 flex-1 truncate">{video.title}</span>
                <span className="shrink-0 text-muted-foreground">deleted {day(new Date(video.deleted * 1000).toISOString())}</span>
                <Button variant="outline" size="sm" onClick={() => void restore(video.id, video.title)}>
                  <Undo2 /> Put it back
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleting?.title}"?</AlertDialogTitle>
            <AlertDialogDescription>
              It leaves your videos and goes to the Deleted list at the bottom of this page, where you can put it back.
              {deleting?.status === "Released" ? " The copy already published on GitHub is not removed." : ""} To only tidy it out of the way, archive it instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => deleting && void remove(deleting)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
