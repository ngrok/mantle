---
"@ngrok/mantle": minor
---

`ToolCall.Trigger` no longer shows a state icon, so a column of calls lines up on the tool names and reads as a quiet list. A `done` call shows no word, and a `running` call's label shimmers in place of the pulsing wrench, which stays still under reduced motion. A `failed` call shows "Failed" in the danger color, and an `interrupted` or `requested` call shows its word in muted text. A screen reader still reads the state with the tool's name in every state. `ToolCall.Name` now renders as an inline `Code`, the chip that inline code in an answer uses, in `text-body` in place of `text-strong`. Its `data-slot` gains `code`, so it reads `tool-call-name code`. The `data-slot="tool-call-trigger-label"` wrapper is now a flex box, not `display: contents`, so it can carry the shimmer. See https://mantle.ngrok.com/components/ai/tool-call.
