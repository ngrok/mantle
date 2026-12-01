---
"@ngrok/mantle": patch
---

Make a long code fence cheaper to stream in `Markdown` and `useCodeBlockStream`. While a fence is open, the parser now adds each new line to the fence's token, and no longer lexes the whole fence again for each update. `useCodeBlockStream` sends only the new text to its worker, and matches its highlighted lines to the code without a copy of each line. Rendered output does not change.
