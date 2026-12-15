---
"@ngrok/mantle": patch
---

An interactive chart now renders its screen-reader data table in server HTML, so search engines, answer engines, and screen readers read the series and values before the scripts load. Before, server HTML held the chart box and a point count alone: the series parts registered in layout effects, which a server never runs, and the table mounted only on focus. Now the series parts, `BarChart.Level`, and `BarChart.EmptySlot` also register during the server render, and the table renders from the first paint. At hydration, the client keeps the server table, then mounts its own from the same data in the reader's locale and time zone. This applies to `LineChart`, `AreaChart`, `BarChart`, `ScatterPlot`, and `WorldMap`.

A chart that mounts in the browser still mounts its table on focus. A chart inside a `List` keeps the focus gate on the server too, and static and decorative charts render no table, as before. See https://mantle.ngrok.com/components/charts/line-chart#accessibility.
