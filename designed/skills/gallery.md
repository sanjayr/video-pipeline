---
name: Gallery
when: the scene shows several things of one kind - a range of products, a portfolio, a menu, a set of screens - as pictures standing in a row in depth that travels past, one in front at a time
kinds: advert, explainer
words: range, collection, gallery, portfolio, catalogue, menu, showcase, our products, choose from, varieties, designs, templates, options
example: gallery.tsx
---
# Gallery: several pictures, one in front

Use it when BRIEF.md lists two or more pictures for the scene, or when the scene names three to seven things of
one kind that can each be a simple drawn tile. The row travels; whichever is in front is named in large type.

Tools
- `carousel(count, at, spacing?)` gives each picture its sideways place (in picture widths), `scale`, `clear`
  and `order` when picture `at` is in front. Tween `at` from 0 to `count - 1`, pausing on each.
- `Img` from remotion for the brief's pictures (`staticFile(name)`), each in a frame of one size and radius.

Rules
- Every picture has the same frame. The one in front is full size and clear; the others stand back and fade.
- Pause on each for at least 0.8 seconds; name it in one place, replacing the name before.
- Without pictures in the brief, each tile is a flat drawing of the thing in the film's colours, never a stock
  photograph and never a grey placeholder.
- Read `gallery.tsx` in this folder in full before writing.
