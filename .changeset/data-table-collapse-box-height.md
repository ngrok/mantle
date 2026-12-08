---
"@ngrok/mantle": patch
---

Fix the empty space that showed in a `DataTable` while a row collapsed. The rows below slid up over the closing sub-rows or detail panel, but the table kept its full height until the collapse ended, and then the content after the table jumped up. The table now resizes with its rows when a row expands or collapses, so the content after it moves with them. A user who prefers reduced motion still sees the end state at once.

A wider sub-row no longer moves the columns when its parent expands. The columns keep the widths of the top-level rows, and the sub-row's text wraps in them. This applies to a table with a `DataTable.Head`.
