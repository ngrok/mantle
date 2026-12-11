---
"@ngrok/mantle": patch
---

Add `hidden` to the `YAxis` of `LineChart`, `AreaChart`, `BarChart`, and `ScatterPlot`. A hidden axis keeps its `domain` and `scale` but draws no tick labels and no gutter, so a sparkline can fix its range with no room for labels: `<LineChart.YAxis domain={[0, 200]} hidden />` runs the range from zero to a limit. A hidden axis ignores `tickFormat`, `tickCount`, and an `AxisTitle`, so a grid or another axis does not read them. A hidden `YAxis` that overrides an earlier `YAxis` with an `AxisTitle` on the same side throws, because the server would render that title: set `hidden` on the titled axis. It counts as no axis for the plot padding.
