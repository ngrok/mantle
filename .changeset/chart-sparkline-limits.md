---
"@ngrok/mantle": patch
---

Fit chart sparklines to their limits:

- On a linear y axis, the automatic range now grows to include each horizontal `ReferenceLine`, in every chart family. Before, a limit above or below the data did not paint. A fixed `YAxis` `domain` end still wins. A chart whose reference line sits outside its data now shows a wider range.
- On a linear y axis with no rows yet, the range includes each horizontal `ReferenceLine`, so a limit shows while the chart waits for data.
- A `LineChart`, `AreaChart`, or `ScatterPlot` with no axis and no grid now drops its 8px plot padding, as a `BarChart` already did. It keeps only the space a mark needs to stay whole at the edge: half the line's stroke, the reach of a marker's or a point's glyph and its ring, or half the 12px hover dot on an interactive chart. A static 24px sparkline now draws its line across about 22px instead of 8px.
- On a stacked `AreaChart`, the hover dot of a band below zero now sits at the band's far end, the value the tooltip reads. Before, it sat at the end nearest zero.

The [Sparklines in a List](https://mantle.ngrok.com/recipes/sparklines-in-a-list#usage-against-a-limit) recipe has a new usage and limits example.
