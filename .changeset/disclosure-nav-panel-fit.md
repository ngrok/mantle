---
"@ngrok/mantle": patch
---

`DisclosureNav.Content` now moves an open panel back into the window when it would run past an edge, as `Popover` does. The panel keeps 8px from the edge, and a panel wider than the window keeps its start edge inside, the right edge in a right-to-left page. It moves again when the window resizes or the open panel changes its width, such as when its content or its padding changes. The fit also holds under a scaled ancestor. Before, a wide panel aligned to its item ran off the screen near the `lg` breakpoint, and an app had to make the item `static` to keep it on the screen.
