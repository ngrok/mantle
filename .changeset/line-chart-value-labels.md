---
"@ngrok/mantle": patch
---

Add `LineChart.ValueLabels`. It paints a formatted label above each point of one line. When the plot is too narrow for every label, the chart keeps the first label, every Nth label after it, and the last label, so no two labels overlap. When even the first and the last collide, the last label alone paints. A chart without the part loads no label code.
