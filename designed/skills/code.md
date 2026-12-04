---
name: Code on screen
when: the scene is for developers or is about a few lines of code, a command or a setting - typed on screen line by line, with the line that matters marked
kinds: explainer
words: code, developer, developers, api, sdk, command, terminal, script, function, integrate, integration, install, webhook, a few lines, configure
example: code.tsx
---
# Code on screen

Use it when the code is the proof: "three lines to connect", one command to install, a setting changed. Never
as decoration behind a headline, and never more than eight lines: nobody reads more in a scene.

Tools
- `<Code c lines p size? mark? marked?>` types the lines in order as `p` runs; comments are quiet, text in quotes
  takes the accent. `mark` names the lines that matter and `marked` (0 to 1) brings their bar in and quietens the rest.
- `typed(text, p)` for a single command or a search typed elsewhere.
- A `Panel`, or a plain surface in `c.card`, to stand the code on. No window buttons, no fake editor chrome.

Rules
- Only code from BRIEF.md. If the brief has none, write the shortest honest sketch and label it "sample".
- Type at reading speed: about 25 characters a second, with the result shown the moment the last line lands.
- One thing happens because of the code (a tick, a figure, a message arriving): show it, large, beside or below.
- Read `code.tsx` in this folder in full before writing.
