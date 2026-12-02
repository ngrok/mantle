---
"@ngrok/mantle": patch
---

`useCodeBlockStream` and `Markdown`: a long highlighted code block gets its first colors and its fold toggles sooner. The build now translates each grammar's patterns to JavaScript regexes ahead of time, so the highlight worker skips most of that work. Each grammar's table loads as its own chunk, only when a block uses that language, and no grammar waits for its table. On a 665-line TypeScript fence, the first colors show about 12% sooner in Chromium, 7% sooner in Firefox, and 16% sooner in WebKit. The colors do not change.
