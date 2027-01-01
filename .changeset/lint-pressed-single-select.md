---
"@ngrok/oxlint-plugin": patch
---

Add `mantle-no-pressed-single-select`. It reports buttons that a `.map()` renders with `aria-pressed` set to a test of the picked item, such as `aria-pressed={option === view}`, and points to `SegmentedControl`, `RadioGroup`, or `aria-current`. The MCP `check` tool reports it too.
