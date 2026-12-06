---
name: Countdown
when: a deadline or a time left matters - an offer that ends, a sale that closes, a window that runs out - and the figure counts down to zero with its digits rolling over like an odometer
kinds: advert, explainer
words: ends in, closes, closing, deadline, countdown, count down, time left, last chance, hurry, expires, before it closes, runs out, running out
example: countdown.tsx
---
# Countdown

Use it when the time left is the reason to act. The figure is the clock: it is worked out from the scene's own time
every frame, never stored and decremented, so it reaches zero exactly on the moment the scene says it does.

Tools (all from `../../src/kit`)
- `tween(t, [from, to], [0, FROM], "linear")` turns the scene's time into the count; `Math.floor` gives the whole
  seconds, and the fraction of each second decides how far the digits have rolled.
- `Bar` drains with the same value (`value` is the count over its total), so the figure and the bar agree.
- `Label` and `Rise` for the words above and below; `between` for the headline's arrival and its leaving.

Rules
- The number is a function of `t`. Do not use a timer, a state or a clock of the real day.
- Each whole second holds still and the digits roll during its last part, so every second reads exactly.
- The figures are the brief's own: a real deadline from the script, not an invented one. A count of sample seconds
  is labelled as a sample in the scene's comment.
- At zero the count stops on zero and the call to action stays on screen: it does not run back.
- Read `countdown.tsx` in this folder in full before writing.
