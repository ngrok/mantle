---
"@ngrok/mantle": patch
---

A `Table.Header` with `width="wrap"` now grows to show each line of its text. Before, in a table with 2 to 24 columns, the header kept a fixed 44px height, so a third line was cut off under the next row. Column headers and row headers (`scope="row"`) both grow, and the other headers in the row stretch to the same height, so the labels and dividers line up. A header is still at least 44px tall, and a table with one column or more than 24 columns is unchanged.

Remove a `h-auto` class that you added to show the lines. A `h-*` class still sets the height of a header without `width="wrap"`. A `width="wrap"` header in a table with 2 to 24 columns stays at least 44px tall; add `min-h-0` to make it shorter. See https://mantle.ngrok.com/components/data-display/table#sizing-a-column.
