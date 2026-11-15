# Designed scenes

Short animated clips drawn in code with [Remotion](https://www.remotion.dev): a template (`title`,
`bullets`, `stat`, `screenshot`) plus a few words, in the video's brand colours. The pipeline calls
`render.mjs` once per scene and format; nothing here is paid for or sent anywhere.

## Licence

Remotion is free for individuals and for companies of up to three people, which is how it is used here.
A larger company needs a Remotion company licence before using this folder: https://www.remotion.dev/docs/license

## Run a render by hand

```
cd /d D:\VideoPipeline\designed
npm ci
node render.mjs D:\_cache\designed-test\jobs\title-en_16x9.json D:\_cache\designed-test\out\title.mp4
```

`npm ci` is needed once (and after `package-lock.json` changes). The job file looks like this:

```json
{
  "template": "stat",
  "props": { "value": "₹2.4 lakh", "label": "saved every month", "note": "Based on 120 customers" },
  "width": 1920, "height": 1080, "fps": 30, "seconds": 4.5,
  "brand": { "background": "#0b0d1a", "accent": "#7c5cff", "text": "#ffffff" },
  "logo": null,
  "language": "en-IN"
}
```

| template | props |
| --- | --- |
| `title` | `headline`, `subline?` |
| `bullets` | `heading`, `items` (2 to 5 lines) |
| `stat` | `value` (the first number in it counts up), `label`, `note?` |
| `screenshot` | `image` (full path to a PNG, JPG or WebP), `caption?` |

The result is H.264, yuv420p, limited range, no sound, exactly `round(seconds * fps)` frames (halves round
to the even number, as Python's `round` does). Exit code 0 means `out.mp4` is complete. Anything else
prints one line starting `designed scene failed:` on stderr (exit code 2 for a bad job, 1 for a failed
render) and leaves no `out.mp4`.

## How it works

- `src/` is the Remotion project: `Root.tsx` (one composition sized by the job), `Scene.tsx`,
  `Background.tsx`, `Fit.tsx` (text that shrinks to fit its box), `lib.ts` (safe areas, colours, timing)
  and one file per template in `src/templates/`.
- Every template is laid out from the canvas size, so 16:9, 9:16, 4:5 and 1:1 each get their own layout.
  Text stays out of the top-right logo corner and the caption strip at the bottom (`layout()` in `lib.ts`).
  The `logo` in the job is not drawn; the pipeline overlays it later.
- Text uses the Windows fonts Segoe UI and Nirmala UI (all Indian scripts). Nothing is downloaded for fonts.
- The page is bundled once into `.bundle/<hash of src, package.json and package-lock.json>` and reused
  until one of those files changes. The first render after a change takes about half a minute longer.
- The browser that draws the frames (Chrome Headless Shell) is fetched by Remotion on the first render
  into `node_modules/.remotion`. The npm cache is on D: (`.npmrc`).
- Frames are drawn in two browser tabs at once, which suits 8 GB of memory; run one render at a time.
  `DESIGNED_CONCURRENCY=3` is a little faster if memory allows. Drawing uses the graphics card and falls
  back to plain drawing by itself if that fails; `DESIGNED_GL=plain` forces plain drawing.
- `npm run typecheck` checks the sources with the TypeScript installed in `../ui`.
