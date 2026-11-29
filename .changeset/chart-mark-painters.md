---
"@ngrok/mantle": patch
---

Cut the JavaScript of each chart. A bar chart ships no line or area paint code, and a line or area chart ships no bar paint code: each series part now brings the paint code of its own mark. A bar chart loads about 1.9 KB gzip less, a line or area chart about 1.3 KB less, and a scatter plot about 3.6 KB less. A bar chart that also draws a `LineChart.Line` loads about 0.6 KB more. The charts look and behave the same.
