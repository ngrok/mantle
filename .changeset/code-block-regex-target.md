---
"@ngrok/mantle": patch
---

`useCodeBlockStream` and `Markdown`: in Safari and other WebKit browsers, a highlighted code block in a language such as TypeScript gets its colors sooner. The highlighter now builds most of its regexes with the `u` flag, which WebKit compiles much faster than the `v` flag. On a 665-line TypeScript fence in WebKit, the first colors show about 1.1 s sooner. CSS, HTML, and YAML patterns that match differently with the `u` flag keep the `v` flag. The colors do not change in any browser.
