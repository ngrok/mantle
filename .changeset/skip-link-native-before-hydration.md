---
"@ngrok/mantle": patch
---

`SkipToMainLink` now handles the click only once React hydrates the page. Before hydration, or on a page where React never starts, the browser follows the link itself: it focuses the target and adds one history entry. After hydration the link works as before, with no new history entry. A link with an `onClick` prop keeps the old behavior from the first render. A server-first framework that starts React only for a page with an event handler, such as ebi, can now skip that start on a page that renders the link.
