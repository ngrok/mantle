---
"@ngrok/mantle": patch
---

Make a streamed code block use less memory. In `useCodeBlockStream` blocks, a finished highlighted line now renders as one escaped HTML string, not one React element for each token. The line that still streams keeps one element for each token, so React patches only the tokens that change. A finished line keeps its elements while a selection touches it. A line with an inline style, a font style, NUL, or CR keeps its elements too. Each token keeps its `<span>` and class, and the HTML from `renderToString` does not change. `escapeHtml` returns the same text in less time, as one flat string, and keeps less memory for a long token.
