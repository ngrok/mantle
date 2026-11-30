---
"@ngrok/mantle": patch
---

Cut about 0.26 KB gzip from each bar, line, area, and scatter chart that does not set a `YAxis` `scale`: the engine code of a log axis now ships with `logScale`. A chart that uses `logScale` loads about 0.35 KB more. The charts look and behave the same.
