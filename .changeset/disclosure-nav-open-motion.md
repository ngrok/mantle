---
"@ngrok/mantle": patch
---

`DisclosureNav` opens with less work and steadier motion:

- An open no longer starts a transition on each closed panel. Before, each closed panel slid to its new side for the 200ms of the open, and the browser restyled and laid out each one on each frame. On the ngrok.com header at 4× CPU slowdown, the style and layout of a desktop open went from 110ms to 99ms, and of a switch from 112ms to 77ms.
- Under a `DisclosureNav.Viewport`, a panel only fades in and out. In Chrome and Safari the viewport's morph shows the move, and in Firefox the viewport moves to the next panel at once, as before. Before, the panel's slide moved the shared surface sideways and could push it past the window, and in Firefox the surface and the links moved apart.
- The viewport no longer settles 4px of its own on the first open, and it starts at the panel's place inside the window. Before, a first open near the window's edge moved the surface in from past the edge.
- The viewport follows each edge of the open panel, so a quick switch back and forth keeps it inside the window.
- An open panel that no longer needs its move back into the window, such as after its `align` changes, goes back to its place.
