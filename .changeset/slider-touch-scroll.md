---
"@ngrok/mantle": patch
---

`Slider`: a swipe across the slider now scrolls the page, as on a native range input. A horizontal slider lets a vertical swipe pan the page, and a vertical slider lets a horizontal one. A touch press on the track moves the value on a tap or on a move along the slider, not when the browser takes the touch for a scroll, and a scroll keeps the value. Pinch zoom works on the slider too.

A swipe across the slider changes no value and moves no focus, and a canceled drag puts each value back as it was. In a `Drawer`, a drag on a vertical slider no longer closes the drawer: the drawer leaves a vertical drag to each element whose `touch-action` has no vertical pan.
