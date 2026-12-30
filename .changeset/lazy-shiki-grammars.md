---
"@ngrok/mantle-server-syntax-highlighter": patch
---

`highlightWithMantleShiki` and `createMantleServerSyntaxHighlighter` now load a Shiki grammar the first time a language is highlighted, not all 19 at start. In Node 26, the first highlight of a `tsx` block went from about 320 ms to 235 ms, and the heap it keeps from 17.7 MB to 7.4 MB. `getMantleShikiHighlighter()` still returns the shared highlighter with every grammar loaded.
