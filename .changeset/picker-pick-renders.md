---
"@ngrok/mantle": patch
---

`Select`, `Combobox`, `MultiSelect`, and `SearchSelect`: a pick now re-renders only the items whose selection changes, not each item of the list. An open or a close of a `Select` re-renders no item. With 500 items, a pick went from 500 item renders to 1 or 2, a `MultiSelect` toggle from 502 to 3, and a `Select` open from 501 to 1.
