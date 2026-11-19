/* Records the "Watch it" demo for a section's mini guide.

   node guides/record.mjs --guide make --video <project folder name> --url http://127.0.0.1:8767 --pw <folder with playwright-core>

   Run it from ui/, against a studio with tester sharing off (see CLAUDE.md, "Mini guides").
   It only looks: it opens each page named in src/guides/<guide>.json, points at one thing,
   and takes a picture. Nothing is clicked or saved.

   For every shot it draws two frames, the whole page and a closer view of the thing pointed
   at, each with the step's own sentence as a caption, then joins them with soft fades.

   Writes  public/assets/guides/<guide>.mp4   the demo (no sound)
           public/assets/guides/<guide>.jpg   its first picture
           src/guides/<guide>.video.json      its length and when each step starts
   Then run `npm run build`. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const ui = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const guide = JSON.parse(readFileSync(path.join(ui, 'src', 'guides', arg('guide') + '.json'), 'utf8'));
const base = arg('url', 'http://127.0.0.1:8765'), video = arg('video', '');
const { chromium } = createRequire(pathToFileURL(path.join(path.resolve(arg('pw', '.')), 'noop.js')).href)('playwright-core');

const VIEW = { width: 1100, height: 620 };      // the studio's window while it is pictured
const OUT = { width: 1280, height: 720 };       // the demo's size
const WIDE = 1.7, CLOSE = 2.9, CARD = 2.6, FADE = 0.4;   // seconds

const work = mkdtempSync(path.join(os.tmpdir(), 'guide-'));
const outDir = path.join(ui, 'public', 'assets', 'guides');
mkdirSync(outDir, { recursive: true });
/* Fonts go in as data: a page made with setContent cannot load files. */
const font = (file) => 'data:font/woff2;base64,' + readFileSync(path.join(ui, 'src', 'fonts', file)).toString('base64');

let browser;
for (const channel of ['chrome', 'msedge']) { try { browser = await chromium.launch({ channel }); break; } catch {} }
const app = await browser.newPage({ viewport: VIEW, deviceScaleFactor: 2, colorScheme: 'light' });
const stage = await browser.newPage({ viewport: OUT, deviceScaleFactor: 1 });

function find(page, focus) {
  if (focus.css) return page.locator(focus.css).first();
  if (focus.button) {   // by what it says or what it is called, so icon-only buttons are found too
    const main = page.locator('main');
    return main.getByRole('button', { name: focus.button }).or(main.getByRole('link', { name: focus.button })).first();
  }
  return page.locator('main').getByText(focus.text, { exact: false }).first();
}

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const css = `
  @font-face{font-family:Switzer;src:url(${font('switzer-400.woff2')});font-weight:400}
  @font-face{font-family:Switzer;src:url(${font('switzer-500.woff2')});font-weight:500}
  @font-face{font-family:Switzer;src:url(${font('switzer-600.woff2')});font-weight:600}
  @font-face{font-family:Fragment Mono;src:url(${font('fragment-mono-latin.woff2')});font-weight:400}
  *{box-sizing:border-box;margin:0} body{width:${OUT.width}px;height:${OUT.height}px;overflow:hidden;background:#fbfaf9;font-family:Switzer,sans-serif;color:#211f1c}
  .shot{position:absolute;left:0;top:0;width:${OUT.width}px;height:${OUT.height}px;transform-origin:0 0}
  .shot img{width:100%;height:100%;display:block}
  .ring{position:absolute;border:4px solid #ef852f;border-radius:14px;box-shadow:0 0 0 6px rgba(239,133,47,.25),0 0 0 9999px rgba(23,25,29,.28)}
  .bar{position:absolute;left:0;right:0;bottom:0;padding:70px 44px 30px;background:linear-gradient(transparent,rgba(23,25,29,.92) 55%);color:#f5f3ef;display:flex;align-items:flex-end;gap:20px}
  .n{flex:none;display:grid;place-items:center;width:54px;height:54px;border-radius:50%;background:#ef852f;color:#1f1305;font:600 26px Switzer}
  .t b{display:block;font:500 30px/1.15 Switzer;letter-spacing:-.02em} .t span{display:block;margin-top:6px;font-size:23px;line-height:1.3;color:#e2ded6;max-width:1010px}
  .card{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:22px;text-align:center;padding:0 120px;
        background:radial-gradient(50% 60% at 62% 0%,rgba(205,185,255,.55),transparent 70%),radial-gradient(40% 50% at 92% 8%,rgba(255,196,220,.45),transparent 70%),#fbfaf9}
  .card small{font:400 17px 'Fragment Mono';letter-spacing:.12em;text-transform:uppercase;color:#6a3fa0}
  .card h1{font:500 76px/1.03 Switzer;letter-spacing:-.04em} .card p{font-size:30px;line-height:1.35;color:#5a5650;max-width:820px}
  .mark{width:64px;height:64px;border-radius:18px;background:#ef852f;display:grid;place-items:center}
  .mark i{border-left:22px solid #1f1305;border-top:14px solid transparent;border-bottom:14px solid transparent;margin-left:6px}`;

let count = 0;
async function draw(body) {
  const file = path.join(work, `f${String(++count).padStart(3, '0')}.png`);
  await stage.setContent(`<style>${css}</style>${body}`);
  await stage.evaluate(() => document.fonts.ready);
  await stage.waitForTimeout(120);
  await stage.screenshot({ path: file });
  return file;
}
const card = (small, title, text) => draw(`<div class="card"><div class="mark"><i></i></div><small>${esc(small)}</small><h1>${esc(title)}</h1><p>${esc(text)}</p></div>`);

/* A frame: the page picture scaled by z around the thing pointed at, the ring on it, the caption below. */
function frame(src, box, z, number, title, text) {
  const k = OUT.width / VIEW.width;                       // page px → demo px
  const b = { x: box.x * k, y: box.y * k, w: box.width * k, h: box.height * k };
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const tx = Math.min(0, Math.max(OUT.width - OUT.width * z, OUT.width / 2 - cx * z));
  /* Keep the thing pointed at clear of the caption: something at the very foot of a page is
     lifted above it, which shows a little plain ground under the page. */
  const ty = Math.min(0, Math.max(OUT.height - OUT.height * z - 170, (OUT.height - 150) / 2 - cy * z));
  const pad = 8;
  return draw(`<div class="shot" style="transform:translate(${tx}px,${ty}px) scale(${z})"><img src="${src}">
      <div class="ring" style="left:${b.x - pad}px;top:${b.y - pad}px;width:${b.w + 2 * pad}px;height:${b.h + 2 * pad}px;border-width:${4 / z}px;border-radius:${14 / z}px"></div></div>
    <div class="bar"><div class="n">${number}</div><div class="t"><b>${esc(title)}</b><span>${esc(text)}</span></div></div>`);
}

const clips = [];   // { file, seconds }
const starts = [];
let length = 0;     // running length of the demo, fades taken off
const add = (file, seconds) => { clips.push({ file, seconds }); length += seconds - (clips.length > 1 ? FADE : 0); };

/* The voice-over: a voice reads each step's title and sentence (or its `say`, when the written
   words would be read oddly). A part of the demo is held longer when its words need the time.
   Every line goes through the studio's own voice providers and cache (pipeline/guide_voice.py),
   so a paid voice is costed and a line is never paid for twice.
     --voice-provider kokoro|sarvam|none   (kokoro, the free built-in voice, by default; none = silent)
     --voice-model, --voice <speaker>      e.g. --voice-provider sarvam --voice-model bulbul:v4-flash --voice simran_en_narration
     --limit-inr <rupees>                  the most this whole demo may spend on its voice (default 5) */
const voiceProvider = arg('voice-provider', 'kokoro');
const voiceModel = arg('voice-model', voiceProvider === 'kokoro' ? 'kokoro-v1' : '');
const voiceName = arg('voice', voiceProvider === 'kokoro' ? 'af_heart' : '');
const limitInr = parseFloat(arg('limit-inr', '5'));
const studioPython = path.join(ui, '..', '.venv', 'Scripts', 'python.exe');
const spoken = [];   // { file, at } in demo seconds
let spentInr = 0;
function say(text) {
  if (voiceProvider === 'none') return null;
  const file = path.join(work, `v${spoken.length + 1}-${Math.random().toString(36).slice(2, 7)}.wav`);
  const done = spawnSync(studioPython, ['-m', 'pipeline.guide_voice', '--provider', voiceProvider, '--model', voiceModel, '--speaker', voiceName,
    '--language', 'en-IN', '--limit-inr', String(Math.max(0, limitInr - spentInr)), '--out', file], { input: text, encoding: 'utf8', cwd: path.join(ui, '..') });
  if (done.status !== 0) throw new Error('the voice could not say a line: ' + ((done.stderr || '') + (done.stdout || '')).trim().slice(-400));
  const told = JSON.parse(done.stdout.trim().split(/\r?\n/).pop());
  spentInr += told.inr;
  return { file, seconds: told.seconds };
}
/* Speak `line` over the part of the demo that began at `from`, holding its last picture if the words run longer. */
function narrate(line, from) {
  if (!line) return;
  const begin = from + (from ? FADE : 0) + 0.25;
  spoken.push({ file: line.file, at: begin });
  const short = begin + line.seconds + 0.4 - (length - FADE);   // done before the fade into the next part
  if (short > 0) { clips[clips.length - 1].seconds += short; length += short; }
}

add(await card('Knobly Studio · how it works', guide.title, guide.intro), CARD);
narrate(say(`${guide.title}. ${guide.intro}`), 0);

for (const [i, step] of guide.steps.entries()) {
  const began = Math.max(0, length - FADE);
  starts.push(+began.toFixed(2));
  for (const shot of step.shots) {
    await app.goto(`${base}/#${shot.hash.replace('{video}', video)}`, { waitUntil: 'load' });
    await app.waitForTimeout(2200);
    const target = find(app, shot.focus);
    await target.waitFor({ state: 'visible', timeout: 15000 });
    await target.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest' }));
    await app.waitForTimeout(500);
    const box = await target.boundingBox();
    if (!box) throw new Error(`step ${i + 1}: nothing to point at for ${JSON.stringify(shot.focus)}`);
    const png = path.join(work, `p${count}.png`);
    await app.screenshot({ path: png });
    const data = 'data:image/png;base64,' + readFileSync(png).toString('base64');   // same reason as the fonts
    add(await frame(data, box, 1, i + 1, step.title, step.text), WIDE);
    add(await frame(data, box, shot.zoom || 1.6, i + 1, step.title, step.text), CLOSE);
  }
  narrate(say(step.say || `${step.title.replace(/\s*\(optional\)/i, ', if you like')}. ${step.text}`), began);
}
const ending = length - FADE;
add(await card('That is it', guide.end || 'Left to right.', guide.outro), CARD);
narrate(say(guide.outro), ending);
await browser.close();

/* Join the pictures with fades. */
const inputs = clips.flatMap((c) => ['-loop', '1', '-t', String(c.seconds), '-i', c.file]);
let chain = '', last = '[0:v]', at = 0;
clips.forEach((c, k) => {
  if (!k) { at = c.seconds; return; }
  const out = k === clips.length - 1 ? '[v]' : `[x${k}]`;
  chain += `${last}[${k}:v]xfade=transition=fade:duration=${FADE}:offset=${(at - FADE).toFixed(3)}${out};`;
  at += c.seconds - FADE; last = out;
});
/* Lay each spoken line at its moment, at one even loudness. */
let sound = [];
if (spoken.length) {
  spoken.forEach((s, k) => {
    inputs.push('-i', s.file);
    chain += `[${clips.length + k}:a]aresample=48000,adelay=${Math.round(s.at * 1000)}:all=1[a${k}];`;
  });
  chain += `${spoken.map((_, k) => `[a${k}]`).join('')}amix=inputs=${spoken.length}:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11,apad[a];`;
  sound = ['-map', '[a]', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000'];
}
const mp4 = path.join(outDir, guide.id + '.mp4');
const run = spawnSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', chain.slice(0, -1), '-map', '[v]', '-r', '30',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
  ...(sound.length ? sound : ['-an']), '-t', length.toFixed(2), mp4], { stdio: 'inherit' });
if (run.status !== 0) process.exit(1);
spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', clips[0].file, '-q:v', '3', path.join(outDir, guide.id + '.jpg')], { stdio: 'inherit' });

writeFileSync(path.join(ui, 'src', 'guides', guide.id + '.video.json'),
  JSON.stringify({ seconds: Math.round(length), voice: spoken.length > 0, starts }, null, 2) + '\n');
console.log(`${guide.id}.mp4: ${Math.round(length)} s, ${clips.length} pictures; steps start at ${starts.join(', ')}` + (spoken.length ? `; voice ${voiceProvider} ${voiceName}, INR ${spentInr.toFixed(2)} spent` : '; silent'));
