---
"@ngrok/mantle": patch
---

Make a streamed code block do less work for each update. `useCodeBlockStream` now resolves only the lines after the first line whose text or tokens changed, not every line of the block. On a streamed 665-line block, this step took 18–25 ms in total, not 53–68 ms. The rendered lines and the server HTML do not change.
