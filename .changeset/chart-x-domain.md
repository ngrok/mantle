---
"@ngrok/mantle": patch
---

`LineChart.XAxis` and `AreaChart.XAxis` take `domain` to fix either end of a linear or time x axis, as `YAxis` does: a number, a `Date` on a time scale, or `"auto"`. Marks past a fixed end clip at the plot edge. Hover and the arrow keys stop at the rows inside the domain. The data table ignores the domain and holds the same rows as before. A new domain glides, and it jumps under `prefers-reduced-motion`.

`LineChart.ReferenceLine` and `AreaChart.ReferenceLine` take `x` instead of `y` for a dashed vertical marker, such as zero on a distribution or a deploy on a time axis.

```tsx
<LineChart.XAxis domain={[-0.1, 0.1]} />
<LineChart.ReferenceLine x={0} />
```
