---
"@ngrok/mantle": minor
---

Add `icon` to `SegmentedControl.Item`. The item sizes the icon (`size-4` at `xs` and `sm`, `size-5` from `md` up) and takes 2px off its start padding when a label follows, as a `Button` does. An item with an `icon` and no children is square, like an `IconButton`: name it with `aria-label`.

Breaking: the item no longer reads its children with CSS to decide that it is icon-only. An item whose children are an svg and `sr-only` text now keeps its text padding and is not square. Move the icon to `icon` and the text to `aria-label`. A codemod does the common shape. See https://mantle.ngrok.com/migrations/segmented-control-icon-prop-migration.
