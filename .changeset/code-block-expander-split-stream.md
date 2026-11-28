---
"@ngrok/mantle": patch
---

Fix the layout shift of a `CodeBlock` with an `ExpanderButton` when a streamed response flushes the code before the button. The code painted at full height until the button arrived. Now `CodeBlock.Root` finds the button in its children on the server, so the code paints collapsed in the first chunk.
