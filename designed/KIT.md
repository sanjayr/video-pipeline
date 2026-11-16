# How to write a coded scene

A coded scene is one React component in one file, `sNN.tsx`, that draws one scene of a marketing video.
It is drawn frame by frame by Remotion. You write the scene; the studio adds the voice, the captions, the
logo and the joins between scenes.

## The contract

```tsx
import React from "react"
import { FaShieldHalved } from "react-icons/fa6"

import { appear, Box, Card, Headline, IconTile, rise, type SceneProps } from "../../src/kit"

export default function Scene({ t, seconds, tall, W, H, c }: SceneProps) {
  return (
    <>
      <Headline c={c} t={t} tall={tall}>Every account, watched</Headline>
      {/* the picture: built from real things, moving */}
    </>
  )
}
```

- **Default export** a component taking `SceneProps`. One file per scene. No other exports are needed.
- **`t`** is the time in seconds since the scene began; **`seconds`** is how long it lasts. Everything is a
  pure function of `t`: no state, no effects, no timers, no `Math.random()`, no `Date`, no CSS animations or
  transitions, no `useCurrentFrame` (use `t`).
- **Two stages.** `tall` is false on the wide stage (1920 x 1080) and true on the tall stage (1080 x 1920).
  `W` and `H` are the stage's size. Place everything in stage pixels with absolute positions. Lay the scene
  out separately for each stage (`tall ? ... : ...`): on the tall stage things stack top to bottom and are
  larger; never just squeeze the wide layout.
- **The background is already drawn** (the brand colour with soft glows). Do not draw a full-stage background.
- **Colours** come from `c` (see below). Do not invent a palette; a few fixed colours for real-world things
  (a red alert, a green tick, a bank's blue) are fine.
- **Imports allowed:** `react`, `remotion` (only `Img`, `staticFile`, `interpolate`, `Easing`),
  `react-icons/fa6` (Font Awesome 6 icons, names start with `Fa`), `../../src/kit`, and `./shared` if you
  create that file for things several scenes use. Nothing else. No network, no fonts to load, no images from
  the web. Files listed under "Pictures you can use" in BRIEF.md are loaded with `staticFile("name.png")`.

## Keep clear

The studio draws over these parts of the frame afterwards. Put nothing important there.

| Stage | Logo (top right) | Captions (bottom) | So the picture lives in |
|---|---|---|---|
| Wide 1920 x 1080 | right 300 px of the top 240 px | bottom 150 px | x 110 to 1810, y 84 to 910 |
| Tall 1080 x 1920 | right 300 px of the top 240 px | bottom 640 px | x 70 to 1010, y 250 to 1280 |

`Headline` already sits in the right place: top-left on the wide stage (to y about 330 when it has two lines
and a small line), top-centre on the tall stage (to y about 620). Start the picture below it.

## What makes a scene good

- **Show the thing, do not describe it.** Build the real object the narration is about and make it work on
  screen: the app's screen inside a phone with an alert sliding in, a dashboard with a chart drawing itself,
  a row of bank cards with one freezing over, a calendar ticking, a rupee total counting up, a list being
  ticked off. A headline with an icon beside it is NOT enough.
- **One idea per scene**, told by movement: something changes on screen that makes the narrator's point.
- **Time it to the voice.** Things arrive in the order the narrator mentions them. Everything has arrived
  by about 70% of `seconds`; after that keep a little life in it (a slow drift, a pulse on the key thing).
  Nothing leaves at the end: the studio handles the join to the next scene.
- **Large and readable.** People watch on phones. No text under 28 px on the wide stage or 32 px on the tall
  one; mock screens can use smaller text for filler, never for something the viewer must read. Fill the
  space: the picture should use most of the area in the table above.
- **Short words on screen.** The on-screen text in BRIEF.md is the text to show; the narration is spoken,
  not shown. Write on-screen words in the language given in BRIEF.md.
- **Movement is ease-out, never bouncy.** Use `appear` and `ease`. Things rise 20 to 40 px as they fade in,
  or slide a short way. No spinning text, no flashes.
- **Consistent across scenes.** Read the other `sNN.tsx` files that exist and match their look: same card
  style, same icon style, same character or product drawn the same way.
- **Only facts from BRIEF.md.** Do not invent numbers, names, logos of real companies or claims. Sample data
  inside a mock screen must look like sample data (round, plausible, no real people).

## The kit (`../../src/kit`)

Motion
- `appear(t, start, length = 0.6)` gives 0 to 1 starting at `start` seconds.
- `ease(v, [a, b], [c, d])` maps `v` from one range to another, ease-out, held outside the range.
- `during(t, from, to, edge = 0.4)` is 1 between two moments with soft edges (things that come and go).
- `drift(t, seed, speed = 1)` is a slow value between -1 and 1 for idle movement.
- `rise(p, by = 28)` is the style `{ opacity, transform }` that fades and lifts something in as `p` goes 0 to 1.
- `countTo(to, p, decimals = 0)` is a number counting up as text, with Indian digit grouping.

Colours, `c`
- Page: `c.bg`, `c.text`, `c.muted` (quiet text on the page), `c.dark` (true when the page is dark).
- Brand: `c.accent`, `c.accentSoft` (a tint), `c.accentDeep`.
- Surfaces: `c.card` (white), `c.cardText`, `c.cardMuted`, `c.line` (hairlines on cards).
- Meanings: `c.good`, `c.warn`, `c.bad`.
- `alpha(colour, 0.5)` and `mix(a, b, 0.5)` make tints and blends of hex colours.

Pieces (all absolutely placed with `left`, `top`, `width`, `height`, and a `style` for transforms)
- `<Headline c t tall at? eyebrow? small?>` the scene's on-screen line, same place in every scene.
- `<Box left top width height style>` a plain placed box.
- `<Card c left top width height radius? style>` a white surface with a soft shadow.
- `<Phone c left top width style>` a phone (height is width x 2.05); children are its screen.
- `<Browser c left top width height address? style>` a browser window; children are its page.
- `<Pill colour solid? size?>` a rounded label. `<IconTile colour size? solid?>` a rounded square for an icon.
- `<Line width height? colour?>` a grey bar standing in for a line of text in a mock screen.
- `linePath(values, x, y, width, height)` the SVG path of a line chart (values 0 to 1).
- Plain `<svg>` is welcome for charts, shapes, illustrations and simple figures of people.

## Check your work

After writing the scene, run exactly:

```
node ../../check.mjs . sNN
```

It draws four pictures into `_check/`: the wide and tall stages, each at the middle and near the end of the
scene. Open each with Read and look hard:

- Is anything cut off, overlapping, outside the stage, or in the keep-clear areas?
- Is every word readable and inside its box?
- Does the picture fill the space, or is it small in an empty frame?
- Would a viewer understand the scene's point with the sound off?

Fix what is wrong and check again. Two rounds of fixes at most. If the command reports a build error, the
message names the file and line: fix it and run the command again.
