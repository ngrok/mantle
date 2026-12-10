---
"@ngrok/mantle": patch
---

Export `SeriesColor` from `@ngrok/mantle/bar-chart`, `@ngrok/mantle/line-chart`, `@ngrok/mantle/area-chart`, `@ngrok/mantle/scatter-plot`, and `@ngrok/mantle/world-map`. It is the type of the `color` on a chart series, bar level, reference line, map point, and map connector: the `Color` from `@ngrok/mantle/color` or any CSS color string. A component that passes a color through to a chart can now type its prop without `NonNullable<BarChartBarProps["color"]>`. Each entry point exports the same type. See the [chart color tokens](https://mantle.ngrok.com/components/charts/bar-chart#chart-color-tokens).
