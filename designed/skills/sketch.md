---
name: Hand-drawn
when: the whole film is in a hand-drawn, whiteboard, notebook or classroom style - a teacher's explanation, a simple process sketched out, a friendly how-to
kinds: explainer
words: whiteboard, hand-drawn, sketch, doodle, notebook, classroom, teacher, lesson, simple steps, how to, explain like, chalk, marker
example: sketch.tsx
---
# Hand-drawn strokes

Use it only when the film's style is hand-drawn from its first scene to its last. Mixed with exact drawing it
looks like a mistake.

Tools
- `sketch.line / rect / circle / oval / path / arrow (..., seed)` the strokes of a shape as a hand would make it.
- `<Sketch d p colour width>` inside an `<svg>`: the strokes drawing themselves in turn.

Rules
- A shape's `seed` is fixed. Never change it with `t`: strokes that re-roll every frame flicker.
- Thick (8 px or more), few and large. Text colour for everything, the accent for the one thing circled.
- Words are set in the film's face, not faked handwriting.
- Read `sketch.tsx` in this folder in full before writing.
