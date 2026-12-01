---
"@ngrok/mantle": patch
---

Fit chart axes closer to the data. A right `YAxis` now steps by any one-digit value (1, 2, 3, 4, 5, 6, or 8 times a power of ten), not only 1, 2, or 5, so it leaves less empty space above the data. For example, a right axis whose data reaches 2.2 billion now ends at 2.4B, not 3B. Its ticks still land on the left axis's grid lines. An x-axis label at the plot's left or right end now moves inward to stay inside the chart, so a last label such as `1,000` no longer clips. `BarChart.YAxis` `domain` now takes a negative minimum, such as `[-8_000, "auto"]`, so bars below zero fill the plot. The domain must still include `0`.
