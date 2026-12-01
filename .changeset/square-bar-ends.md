---
"@ngrok/mantle": patch
---

Draw `BarChart` bars with square ends. Before, each bar or stack rounded its data end and its baseline end at 2px, so a column did not sit flat on the zero line. Now every bar is a plain rectangle that starts on the baseline, and the outline of each `BarChart.EmptySlot` is square too. Bar placement, sizes, gaps, and colors do not change.
