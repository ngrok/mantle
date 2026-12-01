---
"@ngrok/mantle": patch
---

Time the root crossfade of the `AppLayout` side panel home morph to the moving card: 200ms on ease-out-strong. Before, the card moved in 200ms but the page behind it kept the browser's 250ms crossfade, so apps added their own `::view-transition-old(root)` and `::view-transition-new(root)` rule. Delete that rule when it only matched the morph's clock. The app's other view transitions keep their own root crossfade, and reduced motion still cuts the morph.
