---
"@ngrok/mantle": patch
---

`useCodeBlockStream` and `Markdown`: the highlight worker now sends each finished line of a streamed code block as HTML, not as an object for each token. On a 665-line streamed fence, the page keeps about 0.6 MB less JavaScript heap. The output does not change.
