---
"@ngrok/mantle": patch
---

Document where `LineChart.ValueLabels` puts each label. A label sits above its point, except at a dip: a point lower than the point the line joins it to on each side. The line climbs out of a dip on both sides and can cross a label above it, so a dip's label sits below its point. A dip too near the bottom of the plot for its label keeps the label above. The behavior does not change.
