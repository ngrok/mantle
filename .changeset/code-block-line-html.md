---
"@ngrok/mantle": patch
---

Make a streamed code block use less memory. In `useCodeBlockStream` blocks, a finished highlighted line now renders as one escaped HTML string, not one React element for each token. The line that still streams keeps one element for each token, so a selection in it survives each update. A line with an inline style, a font style, NUL, or CR keeps its elements too. Each token keeps its `<span>` and class, and the server HTML does not change. `escapeHtml` now builds its result from slices: it returns the same text in less time and keeps less memory for a long token.
