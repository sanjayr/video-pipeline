---
name: Figures through time
when: the numbers are about when - a ranking that changes over the years, or a pattern across hours, days or months shown as a grid of cells from pale to strong
kinds: explainer
words: over the years, each year, since, decade, by hour, by day, every month, season, peak, busiest, overtook, overtaken, ranking, rank, history, quietest, weekday, weekend
example: time.tsx
---
# Figures through time

Two pictures. A ranking that changes: bars that pass one another as the years run (a race). A pattern: a grid
of cells, one for each hour, day or month, pale where little happened and strong where much did (a heat map).
For numbers at one moment use `charts.md` instead.

Tools
- `race(rows, at)` gives every series its `value`, its `share` of the leader and its `place` at a moment `at`
  between the columns of the table; places slide while two series pass. Draw each with the kit's `Bar` at a top
  worked out from `place`. Read `examples/bar-race.tsx` for a finished race.
- `heat(values, frame, gap?)` gives every cell of a table its place and its `level` (0 to 1). Colour a cell
  `alpha(c.accent, 0.1 + 0.9 * level)`.
- `examples/year-grid.tsx` is a finished grid of a year's days.

Rules
- Time runs left to right. Cells arrive in the order of time, column by column, never all at once.
- One cell or one bar is the point: it alone gets a ring or the full accent, and its figure is set large.
- Row and column names are small capitals or mono, on two sides only. No legend strip.
- Only figures from BRIEF.md; invented ones are labelled "sample".
- Read `time.tsx` in this folder in full before writing.
