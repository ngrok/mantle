---
"@ngrok/mantle": patch
---

Make the `scrollbar` utility thin in browsers that read `scrollbar-color`: Chrome, Firefox, and Safari 26.2 and later. Those browsers ignore the 8px `::-webkit-scrollbar` width, so with classic scrollbars they drew a full-width scrollbar. The utility now also sets `scrollbar-width: thin` there. A part with a stable gutter, such as `Sidebar.Body` or `AppLayout.Body`, gives the difference back to its content: 5px in Chrome on Linux. Overlay scrollbars reserve no gutter, so they do not change.
