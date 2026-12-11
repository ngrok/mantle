---
"@ngrok/mantle": patch
---

Cut style recalculation and layout work. Nothing changes in how a part looks or behaves.

- A theme swap marks the parts it pauses, not `<html>`, so it no longer restyles each element with a `data-slot` twice. On the Data Table docs page, the swap restyled about 2,100 elements twice, for 39 ms.
- A `Drawer` drag restyles only the backdrop on each frame, not the drawer content: 8.7 ms to 0.3 ms a frame for 600 rows.
- A `Chat` reader who scrolled up no longer forces a layout of the transcript on each streamed update.
- `DataTable` expand and collapse read each row before they start any slide, so a table lays out once, not once for each row. With 300 rows, a toggle went from about 355 ms to about 180 ms.
- `Dialog.Body` and `Sheet.Body` check whether they scroll once a frame, not on each change to their content.
- A modal popup whose owner changes while it stays open, such as a modal `DropdownMenu`, changes `inert` only on the elements whose state changes, and no longer reads layout between two page-wide writes.
- A float with an arrow reads the arrow's size before it places itself, and the first resize report after it opens no longer places it a second time.
- The `Chart` grid rule, the controls in a `RadioGroup` or `CheckboxGroup` item, and the `Panel` header band use selectors that Chromium can skip on most elements.
