---
"@ngrok/mantle": patch
---

`useCodeBlockStream` and `Markdown`: in Safari and other WebKit browsers, a highlighted code block gets its colors sooner. The highlighter now builds its regexes with the `u` flag, which WebKit compiles much faster than the `v` flag. On a 665-line TypeScript fence in WebKit, the first colors show about 1.1 s sooner. The colors do not change in any browser.
