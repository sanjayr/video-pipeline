---
name: Charts from figures
when: the narration gives numbers that change over time, compare, or share out a whole - a smooth line or area chart, a pie or ring, a treemap of where something went
kinds: explainer
words: percent, %, growth, grew, increase, decrease, rose, fell, revenue, sales, figures, data, statistics, compared, share, budget, cost, doubled, average, per year, trend, market
example: charts.tsx
---
# Charts worked out from their figures

Use it whenever a scene has more than one number. A chart is drawn from a table of numbers at the top of the
file, never by eye, and the figure on screen is read from the same table.

Tools
- `plot(values, frame, { from?, to?, smooth? })` returns `line` and `area` (SVG paths), `at(i)` (each point),
  `y(value)` and `ticks(n)` (round values for gridlines).
- `slices(values, x, y, radius, inner?, p?)` a pie or ring swept round by `p`; each slice has `d`, `share`, `mid`.
- `tiles(values, frame, gap?)` a treemap: tiles whose areas are the values.
- `drawn(d, p)` to draw the line; clip the area with a rectangle that grows with the same `p`.
- For bars and a ranking use the kit's `Bar` and read `examples/bar-race.tsx`; for a ring, `examples/donut.tsx`.

Rules
- Only numbers from BRIEF.md. If the brief has no figures, the scene has no chart; invented figures are labelled
  "sample".
- One series in the accent; everything else in tones of the text colour. No legend of coloured boxes.
- The chart fills at least half the frame. Gridlines are hairlines; labels are small capitals or mono.
- Read `charts.tsx` in this folder in full before writing.
