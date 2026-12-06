---
name: A name on screen
when: the scene quotes or introduces a real person named in the brief - their words set large, with their name and role as a caption - or names a speaker over their photograph
kinds: advert, explainer
words: says, said, according to, quote, testimonial, review, in the words of, hosted by, speaker, founder, presented by, customer says, lower third, name tag, title caption
example: names.tsx
---
# A name on screen

Use it when someone real is quoted or introduced. The words are the hero, set very large; the person is their
name and role in a caption, or their photograph when BRIEF.md lists one. A person is never drawn.

Tools
- `<NameStrip c p name role left top size?>` the caption: a bar in the accent, the name rising, the role after it.
- `Letters` or `Words` for the quotation; `Backdrop` when there is a photograph, with the strip in its lower third.

Rules
- Only people, words and roles from BRIEF.md. No invented testimonial, ever; a made-up example is labelled "sample".
- The quotation is at most fourteen words on screen; the voice may say more.
- One opening quotation mark, large, in the accent; no closing mark, no speech bubble.
- The strip arrives after the last word of the quotation, never before.
- Read `names.tsx` in this folder in full before writing.

A lower third (a name and role with no quotation)
- The `NameStrip` is the lower third. Its bar, name and role arrive in turn, a few frames apart (the bar first),
  and it holds for three to five seconds, long enough to read twice. It leaves faster than it arrived.
- Name and role are two lines only, the name at least one and a half times the size of the role, the role in the
  accent. Left-anchored, inside the title-safe margin.
- On the tall stage the strip sits higher than its bottom fifth: the platform's own captions and buttons sit there.
- The same design serves every name in the brief: the name and role are the only things that change.
