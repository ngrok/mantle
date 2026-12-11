---
"@ngrok/mantle": patch
---

Cut style recalculation and layout work. Nothing changes in how a part looks or behaves.

- A theme swap reads its mark on the parts it pauses, not on `<html>`, so it no longer restyles each element with a `data-slot` twice. On the Data Table docs page, the swap restyled about 2,100 elements twice, for 39 ms.
- `DataTable` expand and collapse read each row before they start any slide, so a table lays out once, not once for each row. With 300 rows, a toggle went from about 355 ms to about 180 ms.
- A modal popup whose owner changes while it stays open, such as a modal `DropdownMenu`, changes `inert` only on the elements whose state changes, and no longer reads layout between two page-wide writes.
- The `Chart` grid rule, the controls in a `RadioGroup` or `CheckboxGroup` item, and the `Panel` header band use selectors that Chromium can skip on most elements.
