---
"@ngrok/mantle": patch
---

`Breadcrumb.List` no longer forces a layout on each re-render. Before, it read the trail's scroll width after every commit, so each re-render of a header with a breadcrumb laid out the whole page in the middle of the commit. Now a `ResizeObserver` on the list and its crumbs pins the trail to its end, after the browser's own layout and before paint. The trail still starts at its end, keeps the reader's own scroll, and re-pins when a navigation changes the crumbs or the row resizes. In a test with a 1,000-row table under the header, 50 commits in one task took 687 ms before and 130 ms after in Chromium. See https://mantle.ngrok.com/components/navigation/breadcrumb.
