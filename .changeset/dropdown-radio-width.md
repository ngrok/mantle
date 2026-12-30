---
"@ngrok/mantle": patch
---

`DropdownMenu.RadioItem`: each row now reserves the space of the check, as `DropdownMenu.CheckboxItem` does, so a new value does not change the width of the menu. In the docs example, the menu was 193 px wide with "Dark mode" checked and 205 px with "System preference" checked; it is now 205 px for each value.
