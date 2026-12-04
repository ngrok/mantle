---
"@ngrok/mantle": patch
---

`mantle.css` now styles `[data-pending]`, the attribute that a framework sets on a tapped control until React runs, such as ebi when it starts React on the first input. After 100 ms, the control looks pressed (`scale: 0.97`, `opacity: 0.8`) with a progress cursor. With reduced motion, it fades and does not scale. The rule has zero specificity, so a part's own style or a `data-pending:` class wins. Mantle never sets the attribute itself.
