---
"@ngrok/mantle": patch
---

`Select`, `Combobox`, `MultiSelect`, and `SearchSelect`: a pick now re-renders only the items whose selection changes, not each item of the list. An open or a close of a `Select` re-renders no item for its selection; only the item that takes the highlight renders. In a list of 500 items, measured as calls to each item's function child under happy-dom: a pick went from 500 item renders to 1 or 2, a `MultiSelect` toggle from 502 to 3, and a `Select` open from 501 to 1.

A pick that a controlled root rejects now keeps the selected item's label in `Select.Value`. A named `Select` reports its change to a form after the options show the new value.
