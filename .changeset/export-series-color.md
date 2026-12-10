---
"@ngrok/mantle": patch
---

Export `SeriesColor`, the type of each chart `color` prop, from `@ngrok/mantle/bar-chart`, `@ngrok/mantle/line-chart`, `@ngrok/mantle/area-chart`, `@ngrok/mantle/scatter-plot`, and `@ngrok/mantle/world-map`. It is the `Color` from `@ngrok/mantle/color` or any CSS color string, so a component that passes a color through to a chart can type its prop without `NonNullable<BarChartBarProps["color"]>`. Each entry point exports the same type.
