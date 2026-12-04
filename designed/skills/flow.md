---
name: Process (flow)
when: the scene walks through steps in order - how an order, a payment, a request or a material moves from start to finish - as one line that draws itself through its stations
kinds: explainer
words: process, steps, step by step, first, then, next, finally, pipeline, workflow, journey, stages, how it works, hand over, from start to finish, automatically
example: flow.tsx
---
# Process: steps joined by one line

Use it when order matters: this happens, then this, then this. One line runs through three to six stations; a
marker travels it; the step being spoken is set large. Do not use it for a list whose items could be said in any
order, and never for an organisation chart.

Tools
- `stations(count, frame, "across" | "down")` gives the middle of each step: across on the wide stage, down on the
  tall one.
- `link(points, bend?)` is the line through them (one SVG path); `bend` above 0 swings a branch out and back.
- `drawn(d, p)` draws the line; `along(d, p)` is where the marker is and which way it faces.
- `when(voice, "word", fallback)` times each station to the moment its step is spoken.

Rules
- The line is the hero: thick, in the accent, never an arrow between boxes. Stations are small rings on it that
  fill when the marker arrives.
- One step is named large at a time, in the same place; the others are small labels at their stations.
- At most one branch. A process that needs more is two scenes.
- Step names come from BRIEF.md, two words at most each.
- Read `flow.tsx` in this folder in full before writing.
