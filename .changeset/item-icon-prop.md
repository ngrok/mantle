---
"@ngrok/mantle": patch
---

Add an `icon` prop to the parts that show a leading icon beside their text: `Sidebar.ItemButton`, `Sidebar.DisclosureTrigger`, `DropdownMenu.Item`, `DropdownMenu.CheckboxItem`, `DropdownMenu.RadioItem`, `DropdownMenu.SubTrigger`, `Command.Item`, `Combobox.Item`, and `Tabs.Trigger`. It works as `icon` on `Button` and `Select.Item` does: pass the icon in `icon` and the text as children. The part sizes the icon, keeps it from shrinking, and puts it before the label, also under `asChild`. A size class on the icon element wins.

An icon passed as a child still works. To move call sites to the prop, run the codemod in the guide: https://mantle.ngrok.com/migrations/item-icon-prop-migration

A disabled `Tabs.Trigger` with `asChild` no longer gives a link's render-function children to its `<button>`, where React warned. Give a disabled link a static label.

DropdownMenu typeahead skips the text inside an item's icons, such as an svg `<title>`.

A `Combobox` pick and `DropdownMenu` typeahead skip the text inside an svg, such as an icon's `<title>`.
