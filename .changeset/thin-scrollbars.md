---
"@ngrok/mantle": patch
---

Make the `scrollbar` utility thin in Chrome and Firefox. These browsers ignore the 8px `::-webkit-scrollbar` width when `scrollbar-color` is set, so with classic scrollbars they drew 15px ones. The utility now also sets `scrollbar-width: thin`. A part with a stable gutter, such as `Sidebar.Body`, gives that width back to its content. In the expanded sidebar, a row is now 182px wide in Chrome on Windows or Linux, not 177px, so a short name with a badge no longer truncates.
