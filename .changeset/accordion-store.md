---
"@ngrok/mantle": patch
---

Make a toggle in an uncontrolled `Accordion` re-render only the sections that open or close. An uncontrolled `Accordion.Root` now keeps its open sections in a store, and each `Accordion.Item` reads only whether it is open, so a click no longer re-renders every item. In a benchmark of 200 uncontrolled items (production React, Chromium at 4× CPU throttling, median of 7 runs), a toggle took about 1.5 ms, down from about 3.5–4.5 ms. In a `type="multiple"` accordion of 50 items, a toggle re-renders 1 `Accordion.Item`, down from 50. A controlled `Accordion.Root` re-renders each item when `value` changes, as before. `Accordion.Content` now listens for `beforematch` from a ref callback, not from an effect. The props, parts, data attributes, server HTML, and find-in-page behavior do not change.
