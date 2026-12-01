---
"@ngrok/mantle": patch
---

Make a streamed code block use less memory and render faster. `useCodeBlockStream` lines now render each token with no component of its own, and each line with no wrapper `Fragment`, so a 665-line block holds about 29,000 fewer React fibers. On that block, the main-thread JS heap after a stream fell from 13.5 MB to 9.7 MB in Chromium. The rendered HTML, on the server and in the browser, does not change.
