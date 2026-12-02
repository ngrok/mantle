---
"@ngrok/mantle": patch
---

`mantle.css`: a page spends less time on style recalculation. The view transition rules for `AppLayout`, the sidebar, and the theme switch now start with `:where(:root)`, so the browser tests them only on the root element, not on each element of the page. On a page with a 665-line code block, the style recalculations of a page load took about 20% less time in total in Chromium. Document view transitions and their specificity do not change. An element-scoped transition (`element.startViewTransition()`) does not get these styles.
