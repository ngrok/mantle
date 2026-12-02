---
"@ngrok/mantle": patch
---

`useCodeBlockStream` and `Markdown`: the highlight worker now sends each finished line of a streamed code block as HTML, not as an object for each token. On a 665-line streamed fence, the page keeps about 0.2 MB (3%) less JavaScript heap after garbage collection. The output does not change.
