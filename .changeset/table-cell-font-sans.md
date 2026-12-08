---
"@ngrok/mantle": patch
---

`Table.Cell` and `DataTable.Cell` now render text in the sans font at `text-sm`, the same font as `Table.Header`. Before, they rendered in the mono font at `text-mono`.

To keep a column in the mono font, such as a column of IDs or code, add `font-mono text-mono` to its cells:

```tsx
<Table.Cell className="font-mono text-mono">{token.id}</Table.Cell>
```
