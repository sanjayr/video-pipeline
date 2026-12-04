---
name: Organic motion
when: the subject is something that flows or lives - water, wind, sound, a signal, breath, calm, uncertainty, the market's ups and downs - and mechanical movement would feel wrong
kinds: explainer, advert
words: flow, wave, water, calm, breath, stress, sound, signal, voice, music, wind, nature, ups and downs, uncertain, float, relax, health, sleep, memory, mind
example: organic.tsx
---
# Organic motion

Use it for movement that should feel alive: bands of water, a signal, a field of slow lines, a thing that floats.

Tools
- `wave(seed, t, x, y, width, height, speed?, detail?)` a line that breathes as `t` runs. Close it down to the
  foot of the frame (`+ " L... Z"`) for a filled band. Different seeds never move together.
- `wander(seed, t, amount?, speed?)` a slow drift to add to a position.

Rules
- Slow: speeds of 0.2 to 0.4. If it reads as wobble, halve the speed.
- Depth by tone: the palest band at the back, the accent at full strength in front.
- It is the ground of the scene, not the subject: there is still one hero (a float, a figure, a line of type).
- Never particles, never sparkle.
- Read `organic.tsx` in this folder in full before writing.
