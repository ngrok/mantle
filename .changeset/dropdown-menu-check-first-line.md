---
"@ngrok/mantle": patch
---

Center the check of a `DropdownMenu.CheckboxItem` or `DropdownMenu.RadioItem` on the first line of its label, as the item's `icon` already is. Before, the check centered on the whole item, so it sat below the first line of a label with a description or a label that wraps. A one-line item does not change. See https://mantle.ngrok.com/components/overlays/dropdown-menu.
