---
"@ngrok/mantle": patch
---

Color the first screen of a long code block sooner in `Markdown` and `useCodeBlockStream`. When a block of more than 128 lines first reaches the highlight worker, the worker sends the first 64 lines before the rest. The first pass of a grammar is slow, so those lines no longer wait for the whole block. For a static 665-line TypeScript fence, the first screen shows color in about half the time in Chromium and Firefox, and in about 25% less time in WebKit. The main thread does no new highlighting work: a long block renders once more, when its first screen arrives. The final output does not change.
