---
"@ngrok/mantle": patch
---

`CodeBlock.Code`: code that scrolls sideways now fades at each edge that has more code beyond it, as `Table` and `Tabs` do. The fade uses the shared `scroll-fade-x` utility, so it shows only while the code can scroll. At the right edge, the fade sits behind `CodeBlock.CopyButton`, so a line that runs past the button no longer shows text on both sides of it. When line numbers show, the left edge does not fade, because the pinned gutter already covers the code that scrolls under it. Code that fits its block looks the same as before.
