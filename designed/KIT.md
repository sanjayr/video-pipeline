# How to write a coded scene

A coded scene is one React component in one file, `sNN.tsx`, that draws one scene of a film. It is drawn frame
by frame by Remotion. You write the scene; the studio adds the voice, the captions, the logo and the joins
between scenes.

The standard is a film a design studio would put its name to: an international corporate film, a product
launch, a broadcast explainer. Not a slide, not a dashboard, not an infographic template. Read "What a
professional scene looks like" before you write a line.

## The contract

```tsx
import React from "react"
import { PiShieldCheck } from "react-icons/pi"

import { appear, Camera, Shot, shots, Title, tween, type, when, type SceneProps } from "../../src/kit"

export default function Scene({ t, seconds, tall, W, H, c, voice }: SceneProps) {
  const [a, b, end] = shots(seconds, 2)
  return (
    <>
      <Shot t={t} from={a} to={b} W={W} H={H}>
        <Title c={c} t={t} tall={tall} eyebrow="Semicon 2.0">Every account, <b>watched</b></Title>
      </Shot>
      <Shot t={t} from={b} to={end} W={W} H={H}>
        <Camera t={t} seconds={seconds} W={W} H={H} from={b} move="push">{/* the picture */}</Camera>
      </Shot>
    </>
  )
}
```

- **Default export** a component taking `SceneProps`. One file per scene. No other exports are needed.
- **`t`** is the time in seconds since the scene began; **`seconds`** is how long it lasts. Everything is a
  pure function of `t`: no state, no effects, no timers, no `Math.random()`, no `Date`, no CSS animations or
  transitions, no `useCurrentFrame` (use `t`).
- **Two stages.** `tall` is false on the wide stage (1920 x 1080) and true on the tall stage (1080 x 1920).
  `W` and `H` are the stage's size. Place everything in stage pixels with absolute positions. Compose the
  scene separately for each stage (`tall ? ... : ...`): the tall stage is its own composition, not the wide one
  squeezed.
- **The ground is already drawn** in the film's look. Do not paint a full-stage background colour; a
  `Backdrop` picture is the only thing that covers it.
- **Colours** come from `c`. Do not invent a palette. One accent, used on the one thing that matters in each
  shot. A few fixed colours for real-world things (a red alert, a green tick) are fine.
- **Imports allowed:** `react`, `remotion` (only `Img`, `staticFile`, `interpolate`, `Easing`),
  `react-icons/pi` (Phosphor icons, names start with `Pi`; use the regular or light weight, never `Fill`
  or `Duotone`), `../../src/kit`, and `./shared` if you create that file for things several scenes use.
  Nothing else. No network, no fonts to load, no images from the web. Files listed under "Pictures you can
  use" in BRIEF.md are loaded by name: `<Backdrop src="name.jpg" />` or `staticFile("name.png")`.

## What a professional scene looks like

**One hero.** Each shot has one thing the eye goes to, and it is big: a figure that fills a third of the frame,
one product screen, one photograph, one line of type. Everything else is small, quiet and aligned to it. If
three things are the same size, nothing is the hero.

**Type does the work.** The film's faces are in `c.look` and the sizes in `type(tall)`. A headline is `Title`:
large, set tight, arriving word by word and then dead still. Supporting words are few, small and light
(`type(tall).body`, weight 400, `c.muted`). Never set text in bold everywhere; contrast comes from size, not
weight. Labels are `Label`: small capitals with wide spacing. A scene needs at most three sizes of type.

**No boxes by default.** Do not put things in cards, tiles, pills or badges because they need a home. Space,
alignment and a `Rule` organise a frame; a box is for a thing that is a box in the world (a screen, a ticket,
a document). No rounded square behind an icon. No row of three identical cards. No coloured status pills.
Icons are thin line icons used rarely, at the size of the text beside them, never as the picture itself.

**A grid.** The wide stage has a margin of 110 px and twelve columns; the tall stage 70 px and six. Align
every edge to a column or to another element's edge. Left-align on the wide stage; centre only a single hero.
Leave a third of the frame empty on purpose, on one side, not scattered around small things.

**Show the thing.** Build the real object the narration is about and make it work: the product's screen with
the alert arriving, a chart drawing itself to its real figure, a map, a document, a production line. Draw it
with care in plain SVG or HTML, in the film's colours, at a size where its detail is seen. A headline with an
icon beside it is not a scene.

**Pictures.** If BRIEF.md gives this scene a backdrop picture, it is the scene: `Backdrop` full-frame, type
over its dark side, little else. Do not cover a photograph with boxes.

**The tall stage fills its height.** Words stay in the reading area (below), but the picture, the backdrop
and large shapes run to the bottom edge. A tall scene whose lower third is empty ground has failed.

## Motion

- **Shots.** A scene longer than five seconds is two or three shots (`Shot`, `shots`): a different framing of
  the same idea each time: the line, then the thing, then the proof. Change the whole composition between
  shots; do not keep one layout for ten seconds and add things to it. Shots last two to four seconds.
- **Arrive slow, leave clean.** Arrivals take 0.4 to 0.7 s on a long soft landing (`appear`, `tween(..., "out")`).
  What leaves goes in half that time. The next thing starts when the one before is a third done: not all at
  once, not one after another.
- **Vary the entrance.** In one scene use two or three of: sharpening into place (`blurIn`), a short slide
  (`slide`), a line drawing itself (`Rule`, an SVG stroke), a figure counting (`countTo`), a wipe (`clip-path`),
  a growth from one edge (`scale` with an origin). Never fade-and-rise on everything.
- **Then hold.** A title that has landed does not move, drift, breathe or pulse. Life comes from the picture
  working and from the camera: wrap the picture in `Camera` for one slow move per shot (`push` most often).
  No floating, no idle bobbing, no pulsing rings.
- **With the voice.** `voice` holds the narration word by word with its time. `when(voice, "chemical suppliers", 2.4)`
  is the moment that phrase is spoken (or the fallback before the voice is recorded): bring each thing in
  as its word is said, and cut to the next shot on the sentence that introduces it.
- **Nothing leaves at the very end.** The last shot stays to the end of `seconds`; the studio makes the join.

## Keep clear

The studio draws over these parts of the frame afterwards. Put nothing that must be read there.

| Stage | Logo (top right) | Captions | Words and detail live in |
|---|---|---|---|
| Wide 1920 x 1080 | right 300 px of the top 200 px | bottom 150 px | x 110 to 1810, y 96 to 900 |
| Tall 1080 x 1920 | right 300 px of the top 220 px | y 1290 to 1580 | x 70 to 1010, y 250 to 1260 |

On the tall stage the area below y 1580 is covered by the phone's buttons: no words there, but the picture and
backdrop must continue through it to the bottom edge.

`Title` sits top-left on the wide stage and top-centre on the tall one unless you place it.

## Rules that do not bend

- **Readable on a phone.** Nothing to be read under `type(tall).label`; mock screens may use smaller filler.
- **Short words on screen.** The on-screen text in BRIEF.md is the text to show; the narration is spoken, not
  shown. At most eight words in a title. Write on-screen words in the language given in BRIEF.md.
- **Consistent across scenes.** Read the other `sNN.tsx` files and match them: the same margins, the same way
  of drawing the product, the same two or three entrances. Put what repeats in `shared.tsx`.
- **Only facts from BRIEF.md.** Do not invent numbers, names, logos of real companies or claims. Sample data in
  a mock screen must look like sample data.

## The kit (`../../src/kit`)

Time and motion
- `appear(t, start, length = 0.6)` 0 to 1 from `start` seconds, soft landing.
- `tween(v, [a, b], [c, d], role)` maps a range on the curve for its role: `"out"` an arrival, `"inOut"` a camera
  move or colour change, `"in"` a leaving, `"linear"`.
- `spring(t, start, damping = 0.85)` 0 to 1 with a settle, for position and size only.
- `during(t, from, to, edge = 0.4)` 1 between two moments with soft edges.
- `blurIn(p)` the style that sharpens something into place; `slide(p, "left" | "right" | "up" | "down", by)`;
  `rise(p, by)` fade and lift.
- `countTo(to, p, decimals = 0)` a figure counting up, Indian digit grouping.
- `shots(seconds, n)` the moments that split a scene into `n` shots. `when(voice, "phrase", fallback)`.

Type
- `type(tall)` gives `hero`, `display`, `title`, `body`, `label`, `micro` sizes. `c.look.display`, `c.look.text`,
  `c.look.mono`, `c.look.numeral` are the faces; `c.look.weight` the headline weight.
- `<Title c t tall at? size? left? top? width? align? eyebrow? sub?>` the line of type; `<b>word</b>` inside it
  is set in the accent colour (one word, the one that carries the meaning).
- `<Words t at? gap?>text</Words>` any text arriving word by word.
- `<Figure c size colour?>` a very large number. `<Label c size? colour?>` small capitals.

Stage
- `<Shot t from to W H enter?>` children on screen between two moments (`enter`: `"blur"`, `"rise"`, `"cut"`).
- `<Camera t seconds W H move? amount? from? to? origin?>` one slow move over its children (`push`, `pull`,
  `left`, `right`, `up`, `down`).
- `<Backdrop c src t seconds W H move? scrim? side?>` a picture filling the frame, darkened on the `side`
  where the words go (`"left"`, `"bottom"`, `"all"`).
- `<Box left top width height style>` a placed box.

Things
- `<Rule c left top width p>` a hairline drawing itself (give `height` instead of `width` for an upright one).
- `<Panel c left top width height strong?>` a tinted surface with a hairline, in the film's style.
- `<Bar c left top width value p>` a bar filling to `value`.
- `<Phone c left top width>` a phone (height is width x 2.05); `<Browser c left top width height address?>`;
  `<Card c ...>` a white surface: these three are for product screens only.
- `<Line width height? colour?>` a bar standing in for a line of text in a mock screen.
- `linePath(values, x, y, width, height)` the SVG path of a line chart. Plain `<svg>` is welcome.

Colours, `c`
- `c.bg`, `c.text`, `c.muted`, `c.hair` (hairlines), `c.dark`. `c.accent`, `c.accentSoft`, `c.accentDeep`.
- `c.card`, `c.cardText`, `c.cardMuted`, `c.line` for white product screens. `c.good`, `c.warn`, `c.bad`.
- `alpha(colour, 0.5)` and `mix(a, b, 0.5)`. An accent under 15% opacity vanishes after encoding.

## Check your work

After writing the scene, run exactly:

```
node ../../check.mjs . sNN
```

It draws six pictures into `_check/`: the wide and tall stages, each early, in the middle and near the end of
the scene. Open each with Read and judge them as a design director seeing the film for the first time:

- Would this frame look at home in a film from a top design studio, or does it look like a slide?
- Is there one hero, and is it large? Is the frame aligned, with space left on purpose?
- Are there boxes, pills, tiles or icons that could simply go?
- Do the three moments differ, as three shots, or is it one layout with more things on it?
- Is anything cut off, overlapping, in the keep-clear areas, or too small to read on a phone?
- Does the tall stage use its whole height?

Fix what is weak, then check again. Two rounds of fixes at most. If the command reports a build error, the
message names the file and line: fix it and run the command again.
