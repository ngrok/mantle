---
"@ngrok/mantle": minor
---

Add `OverlayLink` (`@ngrok/mantle/overlay-link`), which makes a whole card or row open one real link and keeps the controls inside it working. Add `DataTable.RowAnchor` and `DataTable.RowButton`: pass one as the child of `DataTable.Row`, and it covers the row, so the row opens from the keyboard, shows its URL, and opens a new tab on a middle-click. A click on the padding of `DataTable.ActionCell` now clicks its one enabled control.

**Breaking:** `DataTable.Row` no longer takes `onClick`, and no longer sets `data-clickable` or `cursor-pointer`. Run the codemod and follow the migration guide: https://mantle.ngrok.com/migrations/data-table-row-anchor-migration
