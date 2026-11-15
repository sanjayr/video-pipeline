import { Clapperboard, Plus } from "lucide-react"

import { EmptyState, PageHeader, ProjectCard } from "@/components/shared"
import { Button } from "@/components/ui/button"
import { go, useStudio } from "@/lib/studio"

export function Projects() {
  const state = useStudio().state!
  const count = state.projects.length
  return (
    <>
      <PageHeader title="Projects" hint={count ? `${count} ${count === 1 ? "video" : "videos"}. Click one to open it.` : undefined}>
        <Button onClick={() => go("new")}>
          <Plus /> Create new video
        </Button>
      </PageHeader>
      {count ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-5">
          {state.projects.map((project) => (
            <ProjectCard key={project.name} project={project} languages={state.options.languages} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Clapperboard}
          title="No videos yet"
          action={
            <Button onClick={() => go("new")}>
              <Plus /> Create your first video
            </Button>
          }
        >
          Every video you make is kept here so you can reopen, rebuild or publish it.
        </EmptyState>
      )}
    </>
  )
}
