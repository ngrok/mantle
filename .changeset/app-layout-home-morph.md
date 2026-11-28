---
"@ngrok/mantle": minor
---

`AppLayout` now runs the morph between a side panel and its home page. Pass `homeActive` to `AppLayout.SidePanelRoot`, `true` on the route where the panel's content is the page, such as an assistant's own route. While it is `true`, `AppLayout.SidePanel` renders nothing. A navigation that flips it, committed in a React transition as React Router does, morphs the page into the open panel or the panel into the page. The panel is an opaque layer with the floating panel's shadow that grows from or folds toward the end edge over a page that holds still, for 200ms on ease-out-strong. With the panel closed, the page fades. A navigation between two other pages, a streaming reply, and a first load run no morph, and reduced motion is a cut, including the browser's root crossfade. On a React without `<ViewTransition>`, the crossing swaps in one frame. The parts render no new elements, and apps copy no CSS.

Add `AppLayout.SharedPart` around a part both homes render, such as the title, a header action, or the composer, so it glides from its place in one home to its place in the other at its own size. The panel's close button slides out on its own.

`Sidebar.ItemButton` now closes the mobile sheet when a press on its link starts a navigation, so the sheet never covers a view transition. A press with a modifier key keeps the sheet open.
