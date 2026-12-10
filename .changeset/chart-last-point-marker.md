---
"@ngrok/mantle": patch
---

Add `markers="last"` to `LineChart.Line` and `AreaChart.Area`. It draws one dot with a surface ring on the last point that has a value, at any density, so a sparkline can show where its line ends. `markers` (`true`) on `LineChart.Line` still marks every point and hides the markers when points are denser than about 12px apart. See [Sparklines](https://mantle.ngrok.com/components/charts/line-chart#sparklines).
