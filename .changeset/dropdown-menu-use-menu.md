---
"@ngrok/mantle": patch
---

Move the `DropdownMenu` behavior into one internal menu hook, and share one typeahead between `DropdownMenu` and `Select`.

- A new `onOpenChange` function on `DropdownMenu.Root` no longer re-renders its `Trigger` and `Content` when the parent passes the same child elements. In a benchmark of 200 closed menus (production React, happy-dom), that parent re-render went from 601 to 201 fiber renders.
- In a `Select`, a repeated letter typed with and without Shift, such as `a` then `A`, now steps through the options that start with it, as it does in a `DropdownMenu`.
- In a `DropdownMenu`, typeahead now matches a Greek word that ends in a final sigma, as `Select` does.
