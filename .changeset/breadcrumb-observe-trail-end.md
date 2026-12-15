---
"@ngrok/mantle": patch
---

`Breadcrumb.List` no longer forces a layout on each re-render. Before, it read the trail's scroll width after every commit, so each re-render of a header with a breadcrumb laid out the whole page in the middle of the commit. Now observers pin the trail to its end, after the browser's own layout and before paint. In a test with a 1,000-row table under the header, 50 commits in one task took 734 ms before and 153 ms after in Chromium.

The trail still starts at its end, keeps the reader's own scroll, and re-pins when a navigation changes the crumbs or the row resizes. It now also re-pins when a crumb's label or the list's `class` or `style` changes with no re-render of its own, when focus leaves a trail that changed while a crumb had focus, and when an `asChild` list gets a new element. An offset that a caller restores through `ref` before the first paint now wins over the first pin. See https://mantle.ngrok.com/components/navigation/breadcrumb.
