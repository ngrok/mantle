---
"@ngrok/mantle": patch
---

Chart axis and value labels now sit on the same baseline in the SVG backend as in the canvas backend, in each engine. Before, the SVG backend turned a canvas `textBaseline` such as `top` into an SVG `dominant-baseline` keyword, and the keywords do not name the same lines: SVG `text-before-edge` is the font's ascent, and canvas `top` is the em box. Firefox 162 draws an x-axis label 2px lower in SVG than on canvas. Now the SVG backend reads the offset from the canvas and draws each label on its alphabetic baseline. This applies to `LineChart`, `AreaChart`, and `BarChart`.
