---
"@ngrok/mantle": patch
---

`useCodeBlockStream` and `Markdown`: a code block gets its fold toggles sooner after its code is complete, because the fold pass now reads only the lines with a bracket. On a 665-line TypeScript fence, the toggles show about 185 ms sooner in Chromium, 215 ms in Firefox, and 240 ms in WebKit. The fold ranges do not change.
