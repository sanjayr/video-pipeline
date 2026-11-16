import React from "react"

import { appear, between, blurIn, Camera, countTo, Label, mix, onBeat, Rise, settle, tween, type SceneProps } from "../../src/kit"

/**
 * REFERENCE SCENE 2, "How far is the Moon?" (editorial look, 10 seconds).
 *
 * The motif is the Earth. First the picture everyone knows (Earth and Moon side by side), then the same two bodies
 * pull back to true scale, a line measures the gap while the figure counts, and the Earth itself is stamped along
 * the line thirty times. At the end everything retracts and the two bodies are left alone.
 *
 * What to take from it: one picture that changes instead of three pictures; the headline and the figure are
 * replaced in the same place by sinking and rising through a mask line; a number counts while the thing it measures
 * is drawn; flat, exact drawing in the film's three colours instead of an attempt at a photograph; on the tall stage
 * the gap runs up the frame, so the picture uses the whole height.
 */
export default function Scene({ t, seconds, tall, W, H, c, beats }: SceneProps) {
  const on = (moment: number) => onBeat(beats, moment)
  const look = c.look

  /* the moments of the scene */
  const pullAt = 3.2
  const swap = 5.75
  const stamp = 6.25
  const leave = 9.2

  /* one layout for each stage: `usual` is the textbook drawing, `scale` the true one (the Moon is 30 Earth-widths away) */
  const L = tall
    ? {
        head: { left: 70, top: 250, size: 96 },
        figure: { left: 64, top: 560, size: 170, unit: 70 },
        label: { left: 70, top: 762 },
        drawn: { left: 70, top: 1230 },
        usual: { earth: { x: 430, y: 960, r: 190 }, moon: { x: 850, y: 640, r: 52 } },
        scale: { earth: { x: 930, y: 1790, r: 25 }, moon: { x: 930, y: 284, r: 6.8 } },
        step: { x: 0, y: -50 },
        copy: 24,
        origin: "86% 55%",
      }
    : {
        head: { left: 110, top: 104, size: 104 },
        figure: { left: 104, top: 300, size: 200, unit: 84 },
        label: { left: 110, top: 536 },
        drawn: { left: 110, top: 868 },
        usual: { earth: { x: 640, y: 650, r: 170 }, moon: { x: 1180, y: 650, r: 46 } },
        scale: { earth: { x: 150, y: 720, r: 27 }, moon: { x: 1777, y: 720, r: 7.4 } },
        step: { x: 54, y: 0 },
        copy: 26,
        origin: "50% 66%",
      }
  const accent = (text: string) => <span style={{ color: c.accent }}>{text}</span>
  const heads: { from: number; to: number; lines: React.ReactNode[] }[] = [
    { from: 0.3, to: 3.0, lines: tall ? ["How far is", <>the {accent("Moon")}?</>] : [<>How far is the {accent("Moon")}?</>] },
    { from: on(3.33), to: swap, lines: tall ? ["Now,", "to scale."] : ["Now, to scale."] },
    { from: swap + 0.2, to: leave + 0.1, lines: tall ? [<>About {accent("thirty")}</>, <>{accent("Earths")} wide.</>] : [<>About {accent("thirty Earths")} wide.</>] },
  ]

  /* the two bodies on their way from the usual drawing to true scale */
  const pull = tween(t, [pullAt, pullAt + 1.0], [0, 1], "inOut")
  const at = (a: number, b: number) => a + (b - a) * pull
  const body = (which: "earth" | "moon", grown: number) => ({ x: at(L.usual[which].x, L.scale[which].x), y: at(L.usual[which].y, L.scale[which].y), r: at(L.usual[which].r, L.scale[which].r) * grown })
  const earth = body("earth", appear(t, 0.1, 0.7))
  const moon = body("moon", appear(t, on(0.83), 0.6))
  const detail = 1 - tween(pull, [0, 0.7], [0, 1], "linear")
  const moonColour = mix(c.bg, c.text, 0.42)

  /* the line that measures the gap, drawn from the Earth, and the Earths stamped along it */
  const line = Math.min(tween(t, [pullAt + 1.0, pullAt + 2.2], [0, 1], "inOut"), tween(t, [leave + 0.15, leave + 0.5], [1, 0], "in"))
  const a = L.scale.earth
  const b = L.scale.moon
  const span: React.CSSProperties = tall
    ? { left: a.x - 1, top: b.y + b.r + 10, width: 2, height: a.y - a.r - 10 - (b.y + b.r + 10), transform: `scaleY(${line})`, transformOrigin: "50% 100%" }
    : { left: a.x + a.r + 10, top: a.y - 1, width: b.x - b.r - 10 - (a.x + a.r + 10), height: 2, transform: `scaleX(${line})`, transformOrigin: "0 50%" }
  const shown = Array.from({ length: 29 }, (_, n) => Math.min(settle(t, stamp + n * 0.06, 30), tween(t, [leave + (28 - n) * 0.008, leave + (28 - n) * 0.008 + 0.2], [1, 0], "in")))
  const count = 1 + shown.filter((_, n) => t >= stamp + n * 0.06).length

  const figure: React.CSSProperties = { position: "absolute", left: L.figure.left, top: L.figure.top, fontFamily: look.numeral, fontSize: L.figure.size, fontWeight: look.weight, letterSpacing: "-0.04em", lineHeight: 1, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", color: c.text }

  return (
    <>
      {heads.map((head, h) =>
        head.lines.map((text, n) => (
          <div key={`${h}-${n}`} style={{ position: "absolute", left: L.head.left, top: L.head.top + n * L.head.size * 1.12, fontFamily: look.display, fontSize: L.head.size, fontWeight: look.weight, letterSpacing: look.tracking, lineHeight: 1.1, whiteSpace: "nowrap", color: c.text }}>
            <Rise p={between(t, head.from + n * 0.12, head.to)}>{text}</Rise>
          </div>
        )),
      )}

      <div style={figure}>
        <Rise p={between(t, pullAt + 1.0, swap)}>
          {countTo(384400, tween(t, [pullAt + 1.05, pullAt + 2.3], [0, 1], "out"))}
          <span style={{ fontSize: L.figure.unit, letterSpacing: "-0.02em", marginLeft: 22, color: c.muted }}>km</span>
        </Rise>
      </div>
      <div style={{ position: "absolute", ...L.label, ...blurIn(between(t, pullAt + 1.5, swap, 0.4), 6) }}>
        <Label c={c} size={24}>Average distance, Earth to Moon</Label>
      </div>
      <div style={{ ...figure, color: c.accent }}>
        <Rise p={between(t, swap + 0.3, leave + 0.1)}>{count}</Rise>
      </div>
      <div style={{ position: "absolute", ...L.label, ...blurIn(between(t, swap + 0.6, leave, 0.4), 6) }}>
        <Label c={c} size={24}>Earths, side by side</Label>
      </div>

      <div style={{ position: "absolute", ...L.drawn, ...blurIn(between(t, on(1.67), 2.95, 0.4), 6) }}>
        <Label c={c} size={24}>As it is usually drawn</Label>
      </div>

      <Camera t={t} seconds={seconds} W={W} H={H} from={swap} to={leave} amount={0.035} origin={L.origin}>
        <div style={{ position: "absolute", background: c.muted, ...span }} />
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <defs>
            <clipPath id="moon-disc">
              <circle r={100} />
            </clipPath>
          </defs>

          {shown.map((p, n) =>
            p > 0.001 ? <circle key={n} cx={a.x + L.step.x * (n + 1)} cy={a.y + L.step.y * (n + 1)} r={L.copy * p} fill={mix(c.bg, c.accent, 0.2)} stroke={c.accent} strokeWidth={2} /> : null,
          )}

          <g transform={`translate(${earth.x.toFixed(2)} ${earth.y.toFixed(2)}) scale(${(earth.r / 100).toFixed(4)})`}>
            <circle r={100} fill={c.accent} />
            <g clipPath="url(#moon-disc)" opacity={detail}>
              <circle r={100} fill={mix(c.accent, c.text, 0.5)} />
              <circle cx={-24} cy={-16} r={100} fill={c.accent} />
              {[-52, 0, 52].map((cy) => (
                <ellipse key={cy} cx={0} cy={cy} rx={Math.sqrt(10000 - cy * cy)} ry={cy === 0 ? 26 : 19} fill="none" stroke={mix(c.accent, c.bg, 0.55)} strokeWidth={2.2} />
              ))}
              <ellipse cx={0} cy={0} rx={38} ry={100} fill="none" stroke={mix(c.accent, c.bg, 0.55)} strokeWidth={2.2} />
            </g>
          </g>

          <g transform={`translate(${moon.x.toFixed(2)} ${moon.y.toFixed(2)}) scale(${(moon.r / 100).toFixed(4)})`}>
            <circle r={100} fill={moonColour} />
            <g clipPath="url(#moon-disc)" opacity={detail}>
              <circle r={100} fill={mix(c.bg, c.text, 0.62)} />
              <circle cx={-24} cy={-16} r={100} fill={moonColour} />
              <circle cx={-34} cy={-26} r={20} fill={mix(c.bg, c.text, 0.52)} />
              <circle cx={18} cy={30} r={27} fill={mix(c.bg, c.text, 0.52)} />
              <circle cx={30} cy={-48} r={11} fill={mix(c.bg, c.text, 0.52)} />
            </g>
          </g>
        </svg>
      </Camera>
    </>
  )
}
