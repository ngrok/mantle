---
"@ngrok/mantle": patch
---

`cx` merges the `contain-*`, `transform-box`, `translate-3d`, and `truncate` utilities as `tailwind-merge` 3.7.3 does. A later `contain-none` removes an earlier `contain-inline-size`, a later `transform-view` removes an earlier `transform-fill`, a later `translate-x-*` or `translate-y-*` removes an earlier `translate-none`, and `truncate` removes an earlier `overflow-*`, `whitespace-*`, or `text-ellipsis`.
