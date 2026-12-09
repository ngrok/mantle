---
"@ngrok/mantle": patch
---

Fix a stale scroll edge on `Table.Root`. When a table scrolled to its right edge gained a column, showed a hidden cell, or grew wider than a fixed layout, the right-edge fade and the sticky-column shadow could stay wrong until the next scroll, most often in Safari. The table now updates them in the next frame.
