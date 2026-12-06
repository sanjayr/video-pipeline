# How to write a coded scene

A coded scene is one React component in one file, `sNN.tsx`, that draws one scene of a film. It is drawn frame
by frame by Remotion. You write the scene; the studio adds the voice, the captions, the logo and the joins
between scenes.

The standard is a film a design studio would put its name to: an international corporate film, a product
launch, a broadcast explainer. Not a slide, not a dashboard, not an infographic template. Read "What a
professional scene looks like" before you write a line.

## First: what kind of film is this?

BRIEF.md's direction opens with the film's kind. It decides which parts of this file lead.

**An explainer** tells how something works or what the figures are: a product, a process, a market, a report. The
rest of this file was written for it: one motif, the thing built from its numbers, charts and maps.

**An advert or invitation** asks a person to do something (register, join, book, buy, visit, apply) and speaks to
them as "you": a webinar, a course, an event, an offer, a school, a clinic, a sale. It is judged the way a person
judges an advert in their feed: in one second, with the sound off. For this kind, the rules below come first, and
they replace "one motif", "if it has a number, chart it", "at most three sizes of type" and "it leaves the way it
came" wherever they disagree.

- **Type is the picture.** The hero of most shots is the line itself, set very large: the one word or figure that
  matters ("forget?", "10x", "25,000+", "₹99") sized so it spans the reading width of the stage, the other words
  small and tucked into the space above or below it. In its main shot the type covers at least a third of the
  frame. A 100 px headline sitting over a diagram is an explainer, not an advert.
- **Feelings are said, not charted.** A worry, a promise or a benefit is carried by the words, their size and
  colour, and one plain strong shape or picture. Do not invent a bar chart, a timeline, a grid of dots or a
  diagram to illustrate a feeling. A real figure from the script is shown as the figure, huge, counting up.
- **Never draw people.** No faces, children, parents or figures drawn in code: they read as clip art. A person is a
  photograph listed under "Pictures you can use": give it at least half the frame, with the name set over or
  beside it. With no photograph, the name is set large in type and nothing stands in for the person.
- **The offer is shown as real things with their real words:** the date as a large date block ("SUN 6 DEC"), the
  time, the price huge with the later price struck through, the free extras as named covers, the button with its
  label. No laptop or phone filled with grey shapes, no calendar drawn only to circle one day, no empty tiles.
- **One full-frame composition for each beat.** A new beat every one and a half to three seconds, each using the
  whole frame, and no two neighbours alike: the page colour with dark type, then a flood of the accent with light
  type, then a photograph, then the figure. Hand over with a `Flood`, a wipe or type rising through its mask.
- **No empty blocks.** A block of colour holds type or a picture, or it is the ground of the whole frame. Never a
  large blank box standing in for a button, a card or a photograph. A button is drawn where its label can be read
  (on the tall stage, above y 1260) and always carries its label.
- **The thread is colour and type, not an object.** Do not carry a dot through every scene unless the direction
  names a motif that means something to the viewer.
- **The last scene is the call to action and it stays.** Price, deadline and button are on screen, still, for at
  least the last two seconds. It does not run back to bare ground.

## The contract

```tsx
import React from "react"
import { PiShieldCheck } from "react-icons/pi"

import { between, Camera, onBeat, Rise, tween, when, type SceneProps } from "../../src/kit"

/** The motif is ...; it becomes ..., then ...; the scene ends on it, alone. */
export default function Scene({ t, seconds, tall, W, H, c, voice, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  /* the moments of the scene */
  const turn = when(voice, "every account", 3.2)
  const leave = seconds - 0.8
  /* one layout for each stage */
  const L = tall ? { head: { left: 70, top: 250, size: 96 } } : { head: { left: 110, top: 104, size: 104 } }
  return (
    <>
      <div style={{ position: "absolute", ...L.head, fontFamily: c.look.display, fontSize: L.head.size, fontWeight: c.look.weight, letterSpacing: c.look.tracking, whiteSpace: "nowrap" }}>
        <Rise p={between(t, on(0.4), turn)}>Every account, <span style={{ color: c.accent }}>watched</span></Rise>
      </div>
      <Camera t={t} seconds={seconds} W={W} H={H} from={turn} to={leave}>{/* the picture, built from its numbers */}</Camera>
    </>
  )
}
```

This is only the skeleton. `examples/` holds eight complete scenes built on it.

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

## The reference scenes

The folder `examples/` holds eight finished scenes of ten seconds each, written with this kit, drawn on both
stages and approved. They are the standard. Before writing, read in full the one nearest to your scene and at
least one other. They are there to be read: do not import from them, change them or copy their subjects.

| File | What it shows | Read it when your scene has |
|---|---|---|
| `one-click.tsx` | A dot becomes a button, a cursor presses it, its colour floods the frame, the flood closes into the dot | a product screen, a form, anything pressed or sent |
| `moon.tsx` | A familiar drawing pulls back to true scale; a line measures a gap; one object is stamped along it | a comparison of sizes or distances, an explanation |
| `grow.tsx` | A figure's underline becomes a chart's floor; a curve draws to its real numbers; the gap is the point | a line chart, growth over time, two things diverging |
| `world-routes.tsx` | Land spreads out as dots from one place; arcs fly to cities; each lands with its real distance | a world or regional map, places, reach, routes |
| `city-route.tsx` | Streets draw outwards from a dot; the dot rides a route while the minutes count down | a street map, a journey, a delivery, a process with a path |
| `bar-race.tsx` | Bars grow as the years run; one bar climbs past another; the rest fall quiet | a ranking, a bar chart, a change of order over time |
| `donut.tsx` | Parts are drawn round a ring with their rows; one part is singled out and its figure takes the middle | shares of a whole, a budget, a breakdown |
| `year-grid.tsx` | One dot becomes 365; they fill; the same dots travel into three blocks | counts of things, days, people; a big number made graspable |

What all eight do, and yours must:

1. **Open with a comment that states the plan**: the motif, what it turns into shot by shot, how the scene ends on
   it. Decide this before any code. If you cannot say it in four lines, the scene has no idea yet.
2. **Name the moments at the top** (`const fly = 2.95`, `const click = on(5.4)`) and hang every animation on those
   names. Moments the voice does not fix sit on the music's beats: `const on = (m) => onBeat(beats, m)`.
3. **One layout table for each stage** (`const L = tall ? {...} : {...}`) holding every position and size, then one
   body of drawing code that reads from `L`. The tall stage is its own arrangement, using its height: a gap that
   runs across the wide stage runs up the tall one; a map is enlarged until the story's region fills the frame.
4. **One motif from the first frame to the last.** It is on screen before the first word and it is what is left
   when everything else has gone. In between it does the work: it flies, grows, draws the line, fills the ring.
5. **No `Shot` swaps.** The examples never use `Shot`. A new shot is the same drawing after something has happened
   to it: a morph, a flood, a pull back to scale, the camera leaning in. Only the headline and the figure are
   replaced, in the same place, each sinking and rising through its mask line (`Rise` with `between`).
6. **The thing is built from its numbers.** A chart's points come from a formula or a table in the file, a map's
   places from longitude and latitude, a count of dots from the count. The figure on screen is read from the same
   numbers as the drawing, so it counts exactly as the drawing moves.
7. **Something changes in every second, and it is never decoration.** Count what happens in `one-click.tsx`:
   a dot, two lines of type, a flight, a card growing, six rows, a cursor, a press, a flood, a figure, a rule,
   three words, a ring, a tick, a close. Fourteen events in ten seconds, each one caused by the one before.
8. **It leaves the way it came.** In the last 0.8 s everything runs back (the curve undraws, the arcs retract, the
   bars shrink) and the motif is alone on the ground.

## Size and substance

These are measured, and no film's direction overrides them. A scene that is tasteful but small and thin has failed.

- **The picture fills the frame.** In the scene's main shot, the drawing (everything except the headline) covers at
  least half of the frame: about 1100 x 600 px or more on the wide stage, about 900 x 1000 px or more on the tall
  one. Look at `bar-race.tsx`, `world-routes.tsx`, `year-grid.tsx`: the chart, the map and the grid run from margin
  to margin. Intentional empty space is one calm side of the frame, at most a third of it, never a bare frame
  with a small drawing in the middle.
- **Things have body.** What the scene is about is drawn as filled shapes in two or three tones of the film's
  colours, with the accent on the one that matters: bars, blocks, a ring 70 px thick, a card, carriers on a belt.
  Hairlines, ticks and outlines are for axes, rules and labels only. A scene made only of thin lines, ticks and
  dots is unfinished, however carefully they are spaced.
- **Strokes can be seen on a phone.** A line that carries meaning (a route, a curve, a connection) is at least 6 px
  on the wide stage and 8 px on the tall one. A hairline (`Rule`, 2 px) is never the subject.
- **The motif has body too.** It is a solid thing in the accent colour, at least 24 px across when it is small,
  and for part of the scene it is large: the button, the bar, the ring, the block that fills the gap.
- **Enough is drawn.** At least eight separately drawn parts that belong to the thing (rows, bars, stations,
  carriers, places, labels with their real words), and at least one thing happening in every second.
- **Check it at a glance.** The check pictures are half size. If in the middle picture you cannot tell at once what
  the thing is, or the drawing looks like a detail in an empty frame, enlarge it until it cannot be missed.

If the film's direction asks for something thin ("a hairline", "small ticks", "drawn as lines only"), keep its idea
and its colours but build it with body at this size: a rule becomes a belt, ticks become carriers, a gap becomes an
empty place the size of the things around it.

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

**Draw flat and exact; never imitate a photograph.** BRIEF.md's "What the picture shows" was written for a camera
("wide shot of a factory corridor, warm light from a doorway"). Do not try to draw that: perspective rooms, light
blooms, reflections and gradients drawn in code look cheap. Find the one idea inside the description (a gap in a
line, a door opening, three stations joined by a pipe) and draw it as a diagram: flat shapes, exact strokes, the
film's three colours, as the reference scenes do. Likewise, where BRIEF.md's editing notes or "How it develops" say
only "the headline fades in, then the points slide in", take that as the order of ideas, not as the animation.

**If the scene has a number, chart it; if it has a place, map it.** A figure with a label under it is a slide. Show
what the figure measures: bars for a ranking, a curve for growth, a ring for shares, dots for a count, the dotted
world map with arcs for reach. The reference scenes show each of these built properly.

**Pictures.** If BRIEF.md gives this scene a backdrop picture, it is the scene: `Backdrop` full-frame, type
over its dark side, little else. Do not cover a photograph with boxes.

**The tall stage fills its height.** Words stay in the reading area (below), but the picture, the backdrop
and large shapes run to the bottom edge. A tall scene whose lower third is empty ground has failed.

## One film, not six scenes

BRIEF.md opens with **the film's direction**: its concept in one line, the motif that is on screen in every scene,
how type and colour are used, the camera rule, the entrances, and what is banned. It was written for this film.
Follow it before anything in this file that is more general, and read the scenes before and after yours so the
motif arrives in your scene as the last one left it.

**One idea that transforms.** The best code-made films are one thing changing, not things replacing each other: a
dot becomes a button, the button a field, the field a chart. Inside your scene, hand one shot to the next that way:
`morph` the motif into its next form, `Flood` the frame with a colour from the thing the eye is on, open an `Iris`,
or bring type up through a mask line (`Rise`). A blur swap or a hard cut between shots is the fallback, not the plan.

**The first scene is the hook.** When BRIEF.md says a scene opens the film, its strongest picture is fully on
screen within a second and a half and has already changed by two seconds. Every other scene may build; this one
may not.

**A sound is a moment.** If BRIEF.md lists sound effects for your scene with their times, something lands on
each: a figure arrives, a button is pressed, a shape closes. A sound with nothing happening is a mistake.

**Something happens on every beat.** If BRIEF.md lists the music's beats for your scene, land moves on them
(`onBeat(beats, wanted)` gives the beat nearest a moment, a hair early so the move arrives on it). What follows a
spoken word keeps the word's time; everything else sits on a beat. No stretch longer than a second and a half with
nothing changing: dead time is the first thing a viewer notices.

**Software is used, not shown.** When the scene shows an app or a site, a `Cursor` drives it: it glides to the
control, presses, and the screen answers. Use the product's real words and the script's real numbers; never grey
placeholder bars where the point is, never a dashboard invented to fill space.

**It must work with the sound off.** The scene's point is in what moves and in a few words on screen.

**Never, in any film:** glows and neon; particle bursts; lens flares; camera shake; colour-split glitches;
crossfades between shots; bouncy or elastic easing; gradients on interface chrome; mismatched icon strokes; text
that pops in; rows of identical cards; anything that looks like a template.

## Motion

- **Shots.** A scene longer than five seconds is two or three shots: a different framing of the same idea each
  time: the line, then the thing, then the proof. Shots last two to four seconds. Get from one to the next by
  changing the drawing (a morph, a flood, a pull back, the camera leaning in), as the reference scenes do; `Shot`
  and `shots`, which blur one composition out and the next in, are the last resort for two pictures that truly
  share nothing. Do not keep one layout for ten seconds and add things to it.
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
- **Leave clean.** In the last 0.35 s the picture leaves in one motion (a wipe, a flood back to the ground, the
  motif shrinking to where the next scene picks it up), so the scene ends on the bare ground or on the motif alone.
  The next scene begins from the same, and the cut between them disappears. A title may stay if the direction says
  the next scene keeps it.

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

## Techniques (`skills/`)

The studio knows more ways to draw than the basic kit below. Each is a page in `skills/` (when to use it, its
tools, its rules), most with a finished scene beside it. The film's director has already chosen the one or two
that suit each scene: BRIEF.md names them on the scene's "Techniques" line. Read those pages, and the scene each
points to, before writing; use what they give you where the scene calls for it, on top of everything in this
file. Do not reach for a technique the brief did not choose unless the scene plainly cannot be drawn without it.

| Page | What it adds | Tools (all from `../../src/kit`) |
|---|---|---|
| `space.md` | Real depth: a turning globe, solid objects, a camera that circles | `Space`, `Solid`, `Globe`, `orbit` |
| `morph.md` | One filled shape becoming any other; things riding a path | `shape`, `shapeTo`, `along`, `drawn` |
| `charts.md` | Line, area, pie, ring and treemap worked out from figures | `plot`, `slices`, `tiles` |
| `type.md` | Type as the picture: lines fitted to the measure, letter by letter | `fitType`, `Letters`, `textWidth` |
| `organic.md` | Movement that is alive: waves, drift | `wave`, `wander` |
| `sketch.md` | Hand-drawn strokes that draw themselves | `sketch`, `Sketch` |
| `captions.md` | A line of words that light up one by one as they are spoken | `appear`, `alpha` (the line's timing is copied into the scene) |
| `countdown.md` | A deadline counting to zero, digits rolling over | `tween`, `Bar`, `Rise`, `Label` |
| `infographic.md` | Three to five key facts, each an icon, a counting figure and a label, joined by rules | `Figure`, `countTo`, `Label`, `Rule`, `appear` |
| `layers.md` | A thing taken apart into named layers | `apart`, `seen` (with `Space`, `Solid`) |
| `flow.md` | A process as one line through its steps | `stations`, `link` (with `drawn`, `along`) |
| `time.md` | A ranking that changes; a heat map of hours, days or months | `race`, `heat` |
| `light.md` | A lit, printed surface: drifting light, one sweep, living grain | `Light`, `Sweep`, `Grain` |
| `code.md` | A few lines of code typed, the line that matters marked | `Code`, `typed` |
| `chat.md` | A question and its answer as messages arriving | `Bubble`, `Writing` |
| `names.md` | A person quoted or introduced: their words large, their name a caption | `NameStrip` |
| `gallery.md` | Several pictures in a row in depth, one in front at a time | `carousel` |
| `maps.md`, `product.md`, `counts.md`, `photo.md` | Which part of the basic kit and which reference scene to use | see each page |

A scene with no "Techniques" line is drawn with the basic kit alone.

## The kit (`../../src/kit`)

Time and motion
- `appear(t, start, length = 0.6)` 0 to 1 from `start` seconds, soft landing.
- `tween(v, [a, b], [c, d], role)` maps a range on the curve for its role: `"out"` an arrival, `"inOut"` a camera
  move or colour change, `"in"` a leaving, `"linear"`.
- `spring(t, start, damping = 0.85)` 0 to 1 with a settle, for position and size only. `settle(t, start, w = 20)`
  the same without ever passing its target (`w` 12 heavy, 40 light): the curve for a shape changing size or place.
- `onBeat(beats, wanted)` the music's beat nearest a moment. `beats` comes in the scene's props.
- `during(t, from, to, edge = 0.4)` 1 between two moments with soft edges.
- `between(t, from, to, length = 0.6, out = 0.3)` 1 between two moments, arriving on a soft landing and leaving
  faster: the `p` of a `Rise` headline or figure that is later replaced by the next one in the same place.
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
- `morph(p, from, to)` the style of one element on its way between two shapes `{ left, top, width, height, radius?,
  colour? }`. `<Flood p x y W H colour>` a colour filling the frame from a point. `<Iris p x y W H>` its children
  through a round opening that grows from a point. `<Rise p>` a line of type rising through a mask line.
- `<Cursor t stops>` a pointer gliding between `{ at, x, y, click? }` stops and pressing where marked.

Things
- `<Rule c left top width p>` a hairline drawing itself (give `height` instead of `width` for an upright one).
- `<Panel c left top width height strong?>` a tinted surface with a hairline, in the film's style.
- `<Bar c left top width value p>` a bar filling to `value`.
- `<Phone c left top width>` a phone (height is width x 2.05); `<Browser c left top width height address?>`;
  `<Card c ...>` a white surface: these three are for product screens only.
- `<Line width height? colour?>` a bar standing in for a line of text in a mock screen.
- `linePath(values, x, y, width, height)` the SVG path of a line chart. Plain `<svg>` is welcome.
- A stroke that draws itself: give any SVG `path` `pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p}`.
  An arc of a ring: a `circle` with `strokeDasharray={`${length} ${around}`}` (see `donut.tsx`).

Maps
- `<WorldMap c left top width p? from? colour? dot?>` the land of the world as dots (coastlines only: no countries,
  no borders), `width` wide and `mapHeight(width)` high. `p` spreads the dots outwards from `from` (`[lon, lat]`).
- `mapPoint(lon, lat, left, top, width)` where a place is on that map, as `{ x, y }`. Always place by longitude and
  latitude. Use coordinates you are sure of (capital and major cities); if unsure, leave the place out.
- `arc(a, b, lift = 0.22)` an arc between two points: `.d` is its path, `.at(p)` the point part-way along, for a
  travelling tip. `kmBetween(lon1, lat1, lon2, lat2)` the real distance over the Earth's surface.
- `<Atlas c W H view lit? land? border?>` the world with its countries, filling the stage. `view` is
  `{ lon, lat, span }`: the place at the centre of the stage and how many degrees of longitude fit across its width
  (170 the world, 80 a continent, 35 a sea). Move and close in by changing the view: `viewBetween(a, b, p)`.
  `lit` picks countries out by three-letter code (`{ code: "IND", colour?, p?, fill? }`): a tint and an outline.
  `atlasPoint(view, W, H, lon, lat)` is where a place is on the stage in that view.
- `route(view, W, H, places)` one smooth line through places (`[lon, lat]` each): `.d` its path, `.at(p)` the point
  part-way along. For a sea route give enough places to keep it at sea (straits, capes, mid-ocean points).
- Never draw the outline of a country or a border by hand: an outline from memory is wrong. Countries come only
  from `Atlas`, whose outlines show India with its official boundaries; do not bring outlines from anywhere else.
  When the story is not about countries, prefer the dotted `WorldMap`. For a town, draw streets as plain strokes
  (see `city-route.tsx`) and say nothing that makes it a real town.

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
the scene. It also measures them: a line starting `TOO EMPTY` names a picture where the frame holds almost nothing
and says what to do; a line starting `TOO STILL` names a second and a half in which nothing moves (a slow
`Camera` push over the hold, the next entrance or a figure still counting clears it). Every such line must be gone
before the scene is finished. Then open each picture with Read
and judge them as a design director seeing the film for the first time:

- For an advert: would this frame stop a thumb? Is the type large enough to read at arm's length on a phone, and is
  there anything drawn (a person, a diagram, a mock screen) that a photograph or the words alone would do better?

- Would this frame look at home in a film from a top design studio, or does it look like a slide?
- Is there one hero, and is it large? Is the frame aligned, with space left on purpose?
- Does the drawing cover at least half the frame in the middle picture, on both stages, in filled shapes? If it is
  thin, small or mostly bare ground, it fails "Size and substance": enlarge and build it before anything else.
- Are there boxes, pills, tiles or icons that could simply go?
- Do the three moments differ, as three shots, or is it one layout with more things on it?
- Is anything cut off, overlapping, in the keep-clear areas, or too small to read on a phone?
- Does the tall stage use its whole height?

Fix what is weak, then check again. Two rounds of fixes at most. If the command reports a build error, the
message names the file and line: fix it and run the command again.
