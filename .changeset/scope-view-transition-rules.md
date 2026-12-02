---
"@ngrok/mantle": patch
---

`mantle.css`: a page recalculates its styles faster. The view transition rules for `AppLayout` and the sidebar now start with `:where(:root)`, so the browser tests them only on the root element, not on each element of the page. On a page with a 665-line code block, a style recalculation in Chromium took about 20% less time. The transitions and their specificity do not change.
