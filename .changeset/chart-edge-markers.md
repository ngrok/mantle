---
"@ngrok/mantle": patch
---

Fix the `markers` of `LineChart.Line` at the plot edge on a chart with an axis or a grid. The plot cut the last dot in half. Now each dot stays whole, and a dot for a value past a fixed `domain` end does not paint.
