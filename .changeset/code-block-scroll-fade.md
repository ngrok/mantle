---
"@ngrok/mantle": patch
---

`CodeBlock.Code`: code that scrolls sideways now fades at each edge that has more code beyond it, as `Table` and `Tabs` do. The fade uses the shared `scroll-fade-x` utility, so it shows only while the code can scroll. With a `CodeBlock.CopyButton`, the right fade starts to the left of the button and is fully clear before it, so a line that runs past the button no longer shows text on both sides of it. In left-to-right code with line numbers, the left edge does not fade, because the pinned gutter already covers the code that scrolls under it. Code that fits its block looks the same as before.
