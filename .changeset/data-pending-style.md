---
"@ngrok/mantle": patch
---

`mantle.css` now styles `[data-pending]` on a control, the attribute that a framework sets on a tapped control until React runs, such as ebi when it starts React on the first input. After 100 ms, the control looks pressed (`scale: 0.97`, `opacity: 0.8`) with a progress cursor, also while React blocks the main thread. With reduced motion, it fades and does not scale. A disabled control and an element that is not a control, such as a form, do not change. To turn the style off, add `data-pending:animate-none`. A control with its own animation utility keeps that animation and shows no pending style. Mantle never sets the attribute itself.
