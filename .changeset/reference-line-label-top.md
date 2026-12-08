---
"@ngrok/mantle": patch
---

Keep the label of a horizontal `ReferenceLine` inside the chart when the line is at the top of the y axis, such as a limit that is also the axis maximum. The label now paints below the line there, where before it was cut off above it. A line lower in the plot keeps its label above it.
