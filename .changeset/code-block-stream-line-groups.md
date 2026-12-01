---
"@ngrok/mantle": patch
---

Make a long code block cheaper to stream. `useCodeBlockStream` lines now render in a `.mantle-code-group` element for each 64 lines, and `mantle.css` gives each group layout containment, so a new line lays out and paints only its own group, unless it widens the block. The line-number gutter of streamed lines also stops a CSS counter that it does not use. In Chromium at 4× CPU, a 665-line fence spent 27% less time in style recalculation and 36% less in layout while it streamed. Code blocks look and behave the same.
