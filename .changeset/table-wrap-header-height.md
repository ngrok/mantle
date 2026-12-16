---
"@ngrok/mantle": patch
---

A `Table.Header` with `width="wrap"` now grows to show each line of its text. Before, in a table with 2 to 24 columns, the header kept a fixed 44px height, so a third line was cut off under the next row. Column headers and row headers (`scope="row"`) both grow. A header with one or two lines keeps its 44px height, and a table with one column or more than 24 columns is unchanged. Remove a `h-auto` class that you added to show the lines. A `width="wrap"` header now stays at least 44px tall in that layout, even with `h-auto`; add `min-h-0` to make it shorter. See https://mantle.ngrok.com/components/data-display/table#sizing-a-column.
