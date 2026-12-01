---
"@ngrok/mantle": patch
---

Add `placement` to the `Legend` of each chart family, and `lineStyle` to `LineChart.Line`.

- `placement="top"` puts the legend in flow above the plot, also when the chart has an axis title. `placement="inset"` lays it over the plot's top-end corner as one column on the card surface, and the plot keeps its full height. The default, `"bottom"`, does not change. The legend carries `data-placement`.
- `lineStyle="dashed"` or `lineStyle="dotted"` draws the line with dashes or round dots. The legend key draws the same stroke and carries `data-line-style`, so lines stay apart without color. The default, `"solid"`, does not change.
