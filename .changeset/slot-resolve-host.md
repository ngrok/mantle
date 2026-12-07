---
"@ngrok/mantle": patch
---

Fix `asChild` parts when a server component sends the child as a lazy node, in a one-item array, or in a keyed fragment:

- `Button`, `IconButton`, `Anchor`, `Badge`, `PaginationRange`, `StatusStrip.Root`, `Field.Control`, and `MultiSelect.Item` no longer throw during SSR, and they merge onto the child.
- A disabled `IconButton` now makes the child inert. Before, it set `tabIndex` and the click blocker on a wrapper, so the child stayed focusable and its capture handlers ran.
- `FocusShortcut.Hint` sets its `hidden`, `aria-hidden`, and `translate` values on the child again.
- A removable `Chip` keeps its icon, label, and remove button under another `asChild` part, such as `Sidebar.ItemButton`. A streamed custom `icon` also shows.
- A `Tabs.Trigger` or `Sidebar.ItemButton` with an `icon` keeps `role="tab"` and its content on a nested `asChild` child, such as a `Button`.
- A disabled `Tabs.Trigger` with `asChild` keeps its accessible name.
- `Select.Value` shows the item's text, not the item's host. Before, an `asChild` item host such as a `<button>` rendered inside the trigger button and broke hydration.
- The child keeps its own `key` inside a keyed fragment, so a new key remounts it.
- A child that changes from a plain element to a streamed one no longer remounts, so its state, such as a typed draft, stays.
