---
"@ngrok/mantle": patch
---

Render the plain parts of overlays and menus as server code. In a React Server Components app, these parts now render on the server and send no client JavaScript. The API and the rendered DOM do not change.

- `AlertDialog` and `Drawer`: `Header`, `Body`, and `Footer`.
- `DropdownMenu`: `Group`, `Label`, `Separator`, and `Shortcut`.
- `Select.Separator`, `Combobox.Separator`, `MultiSelect.Separator`, `MultiSelect.Empty`, and `MultiSelect.GroupDescription`.
- `Command.Shortcut`, `SplitButton.MenuItem`, `Popover.Arrow`, and `HoverCard.Arrow`.
