---
"@ngrok/mantle": patch
---

Fix `asChild` parts when a server component sends the child as a lazy node, in a one-item array, or in a keyed fragment:

- `Button`, `IconButton`, `Anchor`, `Badge`, `PaginationRange`, `StatusStrip.Root`, `Field.Control`, and `MultiSelect.Item` no longer throw during SSR, and they merge onto the child.
- A disabled `Button` or `IconButton` with `asChild` now sets `aria-disabled="true"` on the child, also over the child's own `aria-disabled="false"`, and no longer runs its own `onClickCapture`.
- A disabled `IconButton` now makes the child inert. Before, it set `tabIndex` and the click blocker on a wrapper, so the child stayed focusable and its capture handlers ran.
- `FocusShortcut.Hint` sets its `hidden`, `aria-hidden`, and `translate` values on the child again.
- A removable `Chip` keeps its icon, label, and remove button under another `asChild` part, such as `Sidebar.ItemButton`. A streamed custom `icon` also shows.
- `Tabs.Trigger` with `asChild` puts `role="tab"` and its content on the element that renders, such as the link in `Button asChild`, also without an `icon`. Before, an iconless tab set the tab props on a wrapper span, and the link stayed a second Tab stop. `Sidebar.ItemButton` with an `icon` does the same.
- A disabled `Tabs.Trigger` or `HeadlessTabs.Trigger` with `asChild` takes its label and its `aria-label` from the element that renders. Around another `asChild` part, such as `Button asChild` on a `<button>`, it no longer nests a button in its own button.
- `Select.Value` shows the item's text, not the item's host. Before, an `asChild` item host such as a `<button>` rendered inside the trigger button and broke hydration. A `Select.Item` around `Button asChild` makes the inner element the option.
- The child keeps its own `key` inside a keyed fragment, so a new key remounts it.
- A child that changes from a plain element to a streamed one no longer remounts, so its state, such as a typed draft, stays.
- A label that a server component streams in, as text, a number, a bigint, a one-item array, or a fragment, no longer crashes or empties an `asChild` part on a refresh after a browser translation. This covers `Select.Trigger`, `Select.Item`, `Tabs.Trigger`, `Combobox.Item`, `Command.Item`, the `DropdownMenu` items and `SubTrigger`, `Button`, `Anchor`, `Badge`, `Chip`, and `MultiSelect.Item`. A fragment with a `ref` keeps its ref.
