---
"@ngrok/mantle": patch
---

Make a streamed code block do less work for each update. When the lines before the last one stay the same, `useCodeBlockStream` now resolves only the lines after the first line whose tokens changed, not every line of the block. Any other edit resolves every line, as before. On a streamed 665-line block, this step took 26 ms in total, not 95 ms. The rendered lines and the server HTML do not change.
