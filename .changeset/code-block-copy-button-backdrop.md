---
"@ngrok/mantle": patch
---

`CodeBlock.CopyButton` now sits on a backdrop in the code block's background color, so code that scrolls under the button no longer shows on both sides of it. The code fades out over 40px to the left of the button and is hidden from just before the button to the right edge. The backdrop does not mask the scroll container, so code that streams in costs no more to restyle or paint.
