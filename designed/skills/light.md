---
name: Light and texture
when: the scene is about a feeling more than a fact - craft, warmth, calm, heritage, a premium product - and the ground should feel lit and printed, not flat
kinds: advert, explainer
words: warm, calm, premium, craft, crafted, handmade, heritage, tradition, morning, evening, memory, luxury, gentle, natural, slow, quiet, story of
example: light.tsx
---
# Light and texture

Use it with another technique (usually `type` or `photo`), never alone: it is the surface the scene is printed
on. Soft pools of light drift under the type, a band of light crosses once as the title lands, and fine grain
sits over everything. Leave it out of scenes with charts, maps or screens, where a clean ground reads better.

Tools
- `<Light c t W H seed? colour? strength? pools?>` first in the scene: slow pools of the accent under everything.
- `<Sweep c p W H lean? strength?>` a band of light crossing once as `p` goes 0 to 1: over a change of shot, or as
  the title lands. Once in a scene.
- `<Grain t W H amount?>` last in the scene: living film grain. 0.05 to 0.12.
- `wander(seed, t)` to let the hero float a few pixels.

Rules
- The light must never be seen as a shape: keep `strength` at or under 0.8 and never give it an edge.
- One `Sweep` in a scene, lasting 0.8 to 1.4 seconds. Two is a lens-flare advert.
- Type keeps full contrast: light goes under it, never over it, except the one `Sweep`.
- The same `seed` through a film, so the light carries on from scene to scene.
- Read `light.tsx` in this folder in full before writing.
