---
name: Space (real 3D)
when: one solid subject seen in depth - the globe for a story about reach across the world, a physical product or object turned slowly, stacked layers, coins or blocks that have weight
kinds: explainer
words: global, globe, world, worldwide, countries, planet, earth, international, 3d, layers, stack, device, hardware, product shot, rotate, orbit
example: space.tsx
---
# Space: real 3D

Use it when depth is the point: the Earth turning to the places the story names, one object shown from a slowly
moving eye, layers that stack. Do not use it to decorate a scene that is flat by nature (a chart, a list, type).
One scene in three is the most a film should spend here: 3D is the heaviest thing the studio draws.

Tools (from `../../src/kit`)
- `<Space W H eye? target? fov?>` fills the stage with a lit space over the film's own ground. Children are solids.
- `orbit(turn, distance, height)` gives the `eye` for a camera circling the middle: tween `turn` by 15 to 30
  degrees over the whole scene. Never a full spin.
- `<Solid shape size position? rotation? scale? colour opacity? matte?>`: `box`, `slab`, `ball`, `rod`, `ring`,
  `cone`. Rotation in degrees. Colours come from `c` (`c.accent`, `c.text`, `mix(c.bg, c.text, 0.1)`).
- `<Globe c spin tilt? p? pins?>` the Earth as land dots (coastlines only). `spin` is the longitude facing the
  camera; `pins` are `[longitude, latitude]` places. Use coordinates you are sure of.
- Plain three.js elements (`<mesh>`, `<group>`, geometries, `meshStandardMaterial`) are welcome inside `Space`.

Rules
- Everything is a function of `t`. Never `useFrame`, never a clock, never anything that moves by itself.
- The tall stage is narrow: stand further back (`orbit(turn, tall ? 17 : 10, ...)`) and aim the `target` so the
  subject sits below the headline.
- Type stays flat, laid over the space as ordinary elements. Never 3D letters.
- Matte, few colours, one light direction. No chrome, no glass, no reflections, no shadows on the ground.
- Read `space.tsx` in this folder in full before writing.
