---
"@ngrok/mantle": patch
---

Fit chart sparklines to their limits:

- On a linear y axis, the automatic range now grows to include each horizontal `ReferenceLine`, in every chart family. Before, a limit above or below the data did not paint. A fixed `YAxis` `domain` end still wins. A chart whose reference line sits outside its data now shows a wider range.
- A `LineChart`, `AreaChart`, or `ScatterPlot` with no axis and no grid now drops its 8px plot padding, as a `BarChart` already did. It keeps only the space a mark needs to stay whole at the edge: half the line's stroke, or a marker's or a point's radius and ring. A 24px sparkline now draws its line across about 22px instead of 8px.

The [Sparklines in a List](https://mantle.ngrok.com/recipes/sparklines-in-a-list#usage-against-a-limit) recipe has a new usage and limits example.
