---
"@ngrok/mantle": patch
---

Render the plain parts of overlays and menus as server code. In a React Server Components app, a server component that uses these parts renders them on the server and sends no client reference for them. A part that renders a client component, such as `Drawer.Body` (its scroll body), a separator, or `SplitButton.MenuItem` (a `DropdownMenu.Item`), still sends that component's JavaScript. The API and the rendered DOM do not change.

- `AlertDialog` and `Drawer`: `Header`, `Body`, and `Footer`.
- `DropdownMenu`: `Group`, `Label`, `Separator`, and `Shortcut`.
- `Select.Separator`, `Combobox.Separator`, `MultiSelect.Separator`, `MultiSelect.Empty`, and `MultiSelect.GroupDescription`.
- `Command.Shortcut`, `SplitButton.MenuItem`, `Popover.Arrow`, and `HoverCard.Arrow`.
