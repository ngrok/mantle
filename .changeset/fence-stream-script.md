---
"@ngrok/mantle": patch
---

Make a long code fence cheaper to stream in `Markdown` and `useCodeBlockStream`. While a fence is open, the parser now adds each new line to the fence's token, and no longer lexes the whole fence again for each update. `useCodeBlockStream` sends only the new text to its worker. Rendered output does not change.
