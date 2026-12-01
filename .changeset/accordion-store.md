---
"@ngrok/mantle": patch
---

Make an `Accordion` toggle re-render only the sections that open or close. Each `Accordion.Item` now reads its open state from a store, so a click no longer re-renders every item. In a benchmark of 200 items (production React, Chromium at 4× CPU throttling, median of 7 runs), a toggle took about 1.5 ms, down from about 3.5–4.5 ms. With 50 items, a toggle re-renders 1 `Accordion.Item`, down from 50. `Accordion.Content` now listens for `beforematch` from a ref callback, not from an effect. The props, parts, data attributes, server HTML, and find-in-page behavior do not change.
