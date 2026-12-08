---
"@ngrok/mantle": patch
---

`cx` merges the named `contain-*` utilities, `transform-fill` and the other `transform-box` utilities, `translate-3d`, and `truncate` as `tailwind-merge` 3.7.3 does. A later `contain-none` removes an earlier `contain-inline-size`, a later `transform-view` removes an earlier `transform-fill`, a later `translate-x-*` or `translate-y-*` removes an earlier `translate-none`, and `truncate` removes an earlier `overflow-*`, `whitespace-*`, or `text-ellipsis`. An arbitrary `contain-[size]` or `contain-(--x)` replaces an earlier `contain-*` class.
