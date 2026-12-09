---
"@ngrok/mantle": patch
---

Fix a stale scroll edge on `Table.Root` in Safari. When rows or columns changed while the table was scrolled to its right edge, the right-edge fade and the sticky-column shadow could stay wrong until the next scroll. The table now updates them in the next frame.
