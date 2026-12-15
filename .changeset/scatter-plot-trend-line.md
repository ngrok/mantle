---
"@ngrok/mantle": patch
---

Add `ScatterPlot.TrendLine` and a `size` prop on `ScatterPlot.Point`.

`ScatterPlot.TrendLine` draws the least-squares line through one series, so a reader sees the slope of the relationship and not only the cloud. Compose one for each series to fit, with the series' `dataKey`. `fit` takes `"linear"`, which is the default. The line is solid, 2px, and in the series' color. It runs from the series' lowest x to its highest x, and paints over every series. It fits the values as the plot places them, so on a `logScale` y axis it is an exponential fit. It is 2D only, and the legend, the tooltip, and the data table do not show it.

```tsx
<ScatterPlot.Root data={rows} xKey="tokens" aria-label="Time to first token by prompt length">
	<ScatterPlot.Point dataKey="uncached" label="Uncached" color="sky" size="sm" />
	<ScatterPlot.Point dataKey="cached" label="Cached" color="pink" shape="diamond" size="sm" />
	<ScatterPlot.TrendLine dataKey="uncached" fit="linear" />
	<ScatterPlot.TrendLine dataKey="cached" fit="linear" />
</ScatterPlot.Root>
```

`size="sm"` on `ScatterPlot.Point` draws 2px dots with no surface ring, so a dense cloud sits quieter under its trend line. The default `"md"` keeps the 4px dot with its ring. The hover dot and the 24px hit radius do not change.

A scatter plot that does not compose `ScatterPlot.TrendLine` ships none of its fit code.
