---
name: Shape morph
when: the film's motif has to become a different object - a dot into an arrow, a tick, a star, a block, a pin - or something must ride a drawn path
kinds: explainer, advert
words: becomes, turns into, transform, change, convert, evolve, journey, path, step by step, from idea, grows into, upgrade, switch
example: morph.tsx
---
# Shape morph: one shape that becomes the next thing

Use it for the motif's hand-overs when the two things are different shapes (the kit's `morph` only goes between
rectangles and circles). It is what makes a film one object transforming instead of a set of slides.

Tools
- `shape.circle / rect / star / triangle / polygon / heart / arrow (x, y, ...)` SVG paths centred on a point.
- `shapeTo(from, to)(p)` the path a share `p` of the way between any two closed paths. Draw it as one
  `<path d fill>` inside an `<svg width={W} height={H}>`.
- `along(d, p)` the point (and heading) a share along any path: for the motif riding a route, a curve, a pipe.
- `drawn(d, p)` spread on a `<path>`: the stroke drawing itself.

Rules
- Build every stage round the same centre so the shape changes in place; move it with a transform, not by
  morphing between far-apart shapes.
- 0.7 to 0.9 s for a morph, on the `"inOut"` curve. Hold each shape at least a second.
- Large: the shape at rest covers a fifth of the frame or more. A small morph in a bare frame is a logo sting.
- Read `morph.tsx` in this folder in full before writing.
