---
name: Taken apart (layers)
when: the scene says what a thing is made of or what is inside it - a product, a device, a service or a price shown as layers that lift apart, each named by a thin line and a label
kinds: explainer
words: inside, parts, components, made of, built from, under the hood, anatomy, taken apart, exploded, assembled, how it is made, what goes into, ingredients
example: layers.tsx
---
# Taken apart: a thing shown as its layers

Use it when the point is what something is made of: a device, a package, the parts of a service, what a price
pays for. The thing sits whole, lifts apart, each layer is named, and it closes again. Three to six layers; more
cannot be read. Do not use it for a list that has no order or no whole.

Tools (from `../../src/kit`)
- `<Space>` and `<Solid shape="slab">` draw the layers (read `space.md` for both).
- `apart(index, count, p, gap?, rest?)` is the height of each layer as the stack opens with `p`.
- `seen(point, eye, target, W, H, fov?)` is where a point of the space lands on the stage: the start of a leader
  line. Give it the same `eye` and `target` as the `Space`.
- `orbit` for the eye: 15 to 25 degrees over the scene, looking a little down on the stack.

Rules
- One layer carries the accent: the one the narration is about. The rest are tones of the text colour.
- Labels are flat type beside the stack, joined to their layer by a hairline that draws out. Never 3D letters,
  never a label floating without its line.
- The stack opens once and closes once. Layers never spin.
- Name only parts BRIEF.md gives. Invented parts are labelled "sample".
- Read `layers.tsx` in this folder in full before writing.
