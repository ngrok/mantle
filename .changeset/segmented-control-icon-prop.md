---
"@ngrok/mantle": minor
---

Add `icon` to `SegmentedControl.Item`. The item sizes the icon (`size-4` at `xs` and `sm`, `size-5` from `md` up) and takes 2px off its start padding when a label follows, as a `Button` does. An item with an `icon` and no children is square, like an `IconButton`, in a root with `w-fit`. Its type then requires `aria-label` or `aria-labelledby`, so the radio always has a name. `icon` takes one element, such as an svg. An item with an `icon` uses a 6px gap, as a `Button` does; other items keep 8px.

Breaking: the item no longer reads its children with CSS to decide that it is icon-only. An item whose children are an svg and `sr-only` text now keeps its text padding and is not square. Move the icon to `icon` and the text to `aria-label`. A codemod does the common shape. The item's props are now a union, so a wrapper type that applies `Omit` to them must apply it to each member. When the item renders without its label, the radio gets its name back, in `RadioGroup.Item` too. A `Choice.Title` in an item with an `icon` now names the radio alone. See https://mantle.ngrok.com/migrations/segmented-control-icon-prop-migration.
