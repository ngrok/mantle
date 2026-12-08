---
"@ngrok/mantle": patch
---

`Table.Cell` and `DataTable.Cell` now render text in the sans font at `text-sm`, the same font as `Table.Header`. Before, they rendered in the mono font at `text-mono`.

To keep a column in the mono font, such as a column of IDs or code, add `font-mono text-mono` to its cells. A cell that sets only `font-mono` now renders at the `text-sm` size, so add `text-mono` to keep the smaller mono size.

```tsx
<Table.Cell className="font-mono text-mono" translate="no">
	{token.id}
</Table.Cell>
```
