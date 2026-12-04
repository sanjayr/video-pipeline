---
name: Conversation
when: the scene is an exchange - a customer asks and gets an answer, a message or notification arrives, two people or a person and an assistant talk - shown as messages arriving one by one
kinds: explainer
words: message, messages, chat, whatsapp, reply, replies, asks, answer, answers, notification, notified, email, sms, conversation, support, enquiry, assistant
example: chat.tsx
---
# Conversation

Use it when the story is a question and its answer. Two to four messages, set large, each arriving from its own
side; the one that carries the point is ours, in the accent. Not for adverts, and never a whole phone screen of
small text: the messages are the picture, not a mock app.

Tools
- `<Bubble c p side size?>` one message arriving: "left" is the other person, "right" is ours.
- `<Writing c t>` three breathing dots inside a `Bubble` for the second before a reply.
- `when(voice, "word", fallback)` so each message lands as it is spoken.

Rules
- The words in the messages come from BRIEF.md, shortened to a line or two each. No invented names, no avatars,
  no drawn people, no clock, battery or app chrome.
- At most four messages on screen; an older one leaves upward when a fifth is needed.
- The reply follows the question by at least 0.8 seconds, with `Writing` between.
- Read `chat.tsx` in this folder in full before writing.
