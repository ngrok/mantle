---
"@ngrok/mantle": patch
---

Make a modal `Dialog`, `AlertDialog`, `Sheet`, a mobile `Sidebar.Nav`, and the `DisclosureNav` mobile menu open faster when the page has no scrollbar, such as on a phone. The page scroll lock now writes `--mantle-scrollbar-width` only when the width changes, because each write restyles the whole page. On a phone page with about 2,000 elements, the `DisclosureNav` menu tap went from about 116 ms to 34 ms at 4× CPU slowdown. `--mantle-scrollbar-width` now reads `0px` before the first write.
