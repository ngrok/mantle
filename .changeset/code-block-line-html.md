---
"@ngrok/mantle": patch
---

Make a streamed code block lighter to render. `useCodeBlockStream` lines now render their highlighted tokens as one escaped HTML string, not as one React element for each token. Each token keeps its `<span>`, class, and inline style, and the server HTML does not change.
