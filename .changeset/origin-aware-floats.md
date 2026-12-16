---
"@ngrok/mantle": patch
---

Floating surfaces now grow out of their trigger:

- `Combobox.Content` and `MultiSelect.Content` fade and scale in from their input, as `Select.Content`, `Popover.Content`, and `DropdownMenu.Content` do. Before, they appeared with no motion. Reduced motion keeps the fade and drops the scale.
- Each float (`Tooltip`, `Popover`, `HoverCard`, `DropdownMenu` and its submenus, `Select`, `Combobox`, `MultiSelect`) scales from a point on the edge that faces its trigger. When the float flips to the other side, the point moves with it. When the float is shifted inside the window, or is narrower than its trigger, the point stays on the float's own edge, so the scale no longer reads as a slide.
- The `Slider` value label scales from its thumb, also when it stops at an end of the track.
