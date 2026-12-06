---
name: Key facts at a glance
when: three to five facts belong together - each an icon, a figure counting up to its real number and a short label - revealed one after another and joined by a rule that draws from one to the next
kinds: explainer
words: at a glance, by the numbers, key facts, key figures, in short, three things, infographic, summary, recap, what it means, quick facts
example: infographic.tsx
---
# Key facts at a glance

Use it when the scene is a summary: a few facts that together say what the film is about. It is composed before it
moves. Each fact has a place on each stage, fixed in one table, and the reveal only decides when each one arrives.
For one number at its true scale use `counts.md`; for a changing series use `charts.md`; for a ranking over years use
`time.md`.

Tools (all from `../../src/kit`)
- `Figure` for each number and `Label` for its words; `countTo(to, p)` counts the number up, with Indian grouping.
- Icons from `react-icons/pi` (regular or light weight only), sized and coloured in the accent.
- `Rule` for the connector, drawn with `p`; `appear` for each fact's arrival; `tween` for the count.

Rules
- Three to five facts, one line of label each. More than five and the reveal reads as a crowd.
- Reveal order follows importance: icon, then figure, then label, then the rule to the next fact. One figure counts
  at a time, and each count starts only once the one before has settled.
- The layout is complete before the first fact moves. On the tall stage the facts stack down the frame; they do not
  shrink into a row.
- The figures are the brief's own. The sample figures in `infographic.tsx` are labelled as samples in its comment;
  replace them, never ship them.
- Read `infographic.tsx` in this folder in full before writing.
