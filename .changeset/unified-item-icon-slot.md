---
"@ngrok/mantle": patch
---

Give every item part the same `icon` slot. `MultiSelect.Item` now takes `icon`, as `Select.Item`, `Combobox.Item`, `Command.Item`, `DropdownMenu.Item`, `Tabs.Trigger`, and the `Sidebar` rows do. To move a child icon to the prop, run the `item-icon-prop` codemod: https://mantle.ngrok.com/migrations/item-icon-prop-migration

In each of these parts, the icon now sits in a box one line tall at the top of the row (`data-slot="<part>-icon item-icon"`). It centers on the first line of a label that wraps, so a two-line item needs no `items-start` or margin on the icon. A one-line row looks the same as before.

`icon` takes one svg or one image-like element, such as an `Avatar`. An icon taller than the line grows the box. A `Tabs.Trigger` with an `icon` and no children centers the icon, so give it an `aria-label`.

As on `Button`, a row with an icon has 0.125rem less start padding, so the glyph lines up with the text of a row with no icon. A pill `Tabs.Trigger` with an icon and a label does the same. The `Sidebar` rows keep their padding, so the collapsed rail does not move.

`Select` and `MultiSelect` typeahead skip the text in an item's `icon`, such as an `Avatar`'s initials. The `item-icon-prop` codemod leaves an icon with a `size`, `width`, or `height` in place, because the part's `size-5` would replace it.
