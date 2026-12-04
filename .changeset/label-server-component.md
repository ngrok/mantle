---
"@ngrok/mantle": patch
---

Fix `Label` in a React Server Component. The server can render `Label` with no `onMouseDown` or with a handler from a `"use client"` module. A small client leaf owns the double-click guard. Adding or removing a handler keeps the wrapped control mounted, so it retains focus and its value.
