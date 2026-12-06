---
name: Words lit as they are spoken
when: the narration is the picture - the words of the line appear on screen and light up one by one in step with the voice, so the viewer reads along with the narrator
kinds: explainer, advert
words: read along, word by word, subtitles, captions, karaoke, highlight, the words light up, spoken word
example: captions.tsx
---
# Words lit as they are spoken

Use it when a line of narration matters enough to be read as well as heard: a key sentence, a promise, a definition.
Every word of the line is on screen from the start in a quiet tone; the word being spoken takes the full colour and
the accent, and pops once into place. The video's own burned captions (`caption_style`) are a separate feature and
set the captions for the whole film; this technique is one line set large, as part of a scene.

Tools (all from `../../src/kit`)
- `spoken(voice)` is not exported: copy it into the scene. It matches the line's words, in order,
  against the recording (`voice`, each word with its start `s`), so the lighting follows the narrator exactly.
  A word the recording does not hold falls back to an even pace, so the scene still draws without a voice.
- `appear(t, start, length)` is the pop of the active word; `alpha(colour, 0.28)` is the quiet tone of words not yet
  spoken; `tween(t, [a, b], [0, 1], "in")` makes the line leave.

Rules
- Only the active word moves. Never animate every word at once; the eye needs one place to go.
- The line is the scene's own words, which should match the narration word for word. If they differ, the lighting
  finds nothing and falls back to the even pace.
- Two lines at most, set in the display face at the type sizes of the stage, the active word in the accent.
- The line leaves together in its last 0.8 seconds, as every scene does. Between its last word and that leaving the
  line holds still, so it sits inside a slow `Camera` push (the check flags a held stretch otherwise).
- Read `captions.tsx` in this folder in full before writing.
