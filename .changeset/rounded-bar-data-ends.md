---
"@ngrok/mantle": patch
---

Round only the data end of `BarChart` bars. A bar, or the outermost segment of a stack, rounds the end away from zero at 2px, and the end on the baseline stays square, so a column sits flat on the zero line. A negative bar rounds its bottom, and a horizontal bar rounds the end away from the axis. Bars thinner than 4px stay square. The outline of a `BarChart.EmptySlot` follows the same rule. Bar placement, sizes, gaps, and colors do not change.
