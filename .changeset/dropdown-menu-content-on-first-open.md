---
"@ngrok/mantle": patch
---

Make a closed `DropdownMenu.Content` or `DropdownMenu.SubContent` skip its float setup until it opens the first time. `SplitButton` and `ThemeSwitcher` get the same change. In a benchmark of 200 closed menus (production React, happy-dom, median of 40 renders), the mount took about 7–9 ms, down from about 11–13 ms. Server output, the open and close behavior, and the exit transition do not change.
