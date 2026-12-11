---
"@ngrok/mantle": patch
---

Fix a `YAxis` `domain` with one `"auto"` end when all the data sits past the fixed end, such as `domain={["auto", 100]}` over values above 100. The two ends met, so the chart drew every value in the middle of the plot and put the last dot there. Now the free end moves past the fixed end by half the fixed end's size, or by one at zero, so a value past the fixed end draws at that edge or past it, never mid-plot. A domain with both ends fixed stays as you set it.
