---
"@ngrok/mantle": patch
---

Stop the chart axis title CSS from making Chromium restyle the whole page on each DOM change. The title's grid rules tested `:has()` on every element, so any page that shipped them, such as an app that imports `source-all.css`, restyled each element on each insert. A streamed Markdown answer spent 9.2 s of 11.2 s of main-thread time in style recalc, and now spends 0.4 s. The chart Root now turns into a grid when it holds an `AxisTitle`. Charts look and behave the same.
