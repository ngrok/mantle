---
"@ngrok/mantle": patch
---

Add `BarChart.Level` to color each bar by its value, such as good, approaching a limit, and at the limit. Compose Levels inside a `BarChart.Bar` in place of its `color`: one base Level with no `from`, and one Level for each threshold above it. A value at or above a Level's `from` paints that Level's color, and negative values follow the same number line.

```tsx
<BarChart.Bar dataKey="count" label="Pool size">
	<BarChart.Level label="Good" color="success" />
	<BarChart.Level from={160} label="Approaching limit" color="warning" />
	<BarChart.Level from={200} label="At limit" color="danger" />
</BarChart.Bar>
```

The tooltip, the keyboard announcement, and the data table name each value's level, so color is not the only signal. The legend lists the levels in place of the series, with one key for each label and color. Tooltip `children` read the level from the new `level` field of each point.
