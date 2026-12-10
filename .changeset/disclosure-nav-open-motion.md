---
"@ngrok/mantle": patch
---

`DisclosureNav` opens with less work and steadier motion:

- An open no longer starts a transition on each closed panel. Before, each closed panel slid to its new side for the 200ms of the open, and the browser restyled and laid out each one on each frame. On the ngrok.com header at 4× CPU slowdown, the style and layout of a desktop open went from 110ms to 99ms, and of a switch from 112ms to 77ms.
- Under a `DisclosureNav.Viewport`, a switch from one panel to the next no longer slides the next panel sideways. The viewport's morph shows the move. Before, the slide moved the shared surface sideways, and could push it past the window.
- The viewport no longer settles 4px of its own on the first open, so the open settles once, with the panel.
- The viewport follows each edge of the open panel, so a quick switch back and forth keeps it inside the window.
- An open panel that no longer needs its move back into the window, such as after its `align` changes, goes back to its place.
