---
"@ngrok/mantle": patch
---

Move the `DropdownMenu` behavior into one internal menu hook, and share one typeahead between `DropdownMenu`, `Select`, `Combobox`, and `MultiSelect`.

- When a parent re-renders a `DropdownMenu.Root` with a new `onOpenChange` function, its `Trigger` and `Content` no longer re-render. In a benchmark of 200 closed menus (production React, happy-dom), the parent re-render went from 601 to 201 fiber renders.
- In a `Select`, `Combobox`, or `MultiSelect`, a repeated letter typed with and without Shift, such as `a` then `A`, now steps through the options that start with it, as it does in a `DropdownMenu`.
