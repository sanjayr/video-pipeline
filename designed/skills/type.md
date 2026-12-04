---
name: Type as the picture
when: the words are the scene - an advert's offer, a date, a price, a call to action, a bold claim, a quotation - set very large and animated letter by letter
kinds: advert, explainer
words: register, join, book, buy, free, offer, today, now, date, price, webinar, limited, call, sign up, quote, promise, announcing, introducing, launch
example: type.tsx
---
# Type as the picture

Use it when nothing should be drawn: the frame is two or three lines of very large type, each fitted to the full
measure, and the only other thing is a block of the accent colour. It is the default for an advert.

Tools
- `fitType(text, width, c.look.display, weight, most?)` the size at which a line exactly fills a width.
- `<Letters t at gap style>line</Letters>` a line arriving letter by letter through its baseline.
- `textWidth(text, face, size, weight)` to place something at the end of a word.
- The kit's `Rise`, `Words`, `Flood` and `morph` for the block.

Rules
- Three lines at most, each a few words. Fit each line separately, so short lines are enormous.
- One block of accent; the line on it takes the ground colour. No second colour, no outline type, no shadows.
- Lines arrive on the words of the narration (`when(voice, "phrase", fallback)`).
- On-screen words in an Indian script: skip `Letters` (it splits conjuncts) and use `Rise` for whole lines.
- Read `type.tsx` in this folder in full before writing.
