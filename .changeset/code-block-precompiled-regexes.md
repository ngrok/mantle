---
"@ngrok/mantle": patch
---

`useCodeBlockStream` and `Markdown`: a highlighted code block gets its first colors and its fold toggles sooner in each browser. The build now translates each grammar's patterns to JavaScript regexes ahead of time, so the highlight worker skips most of that work. Each grammar's table loads beside its grammar, as its own chunk, and only when a block uses that language. The colors do not change.
