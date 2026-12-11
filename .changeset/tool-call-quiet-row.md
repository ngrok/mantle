---
"@ngrok/mantle": minor
---

`ToolCall.Trigger` no longer shows a state icon, so a column of calls lines up on the tool names and reads as a quiet list. A `done` call shows no word, and a `running` call's label pulses in place of the wrench icon. Under reduced motion the label stays still, and a `running` call shows "Running" in muted text. A `failed` call shows "Failed" in the danger color, and an `interrupted` or `requested` call shows its word in muted text. A screen reader still reads the state with the tool's name in every state. `ToolCall.Name` now renders as an inline `Code` chip at the row's size, in `text-body` in place of `text-strong`. Its `data-slot` gains `code`, so it reads `tool-call-name code`. The `data-slot="tool-call-trigger-label"` wrapper is now a flex box, not `display: contents`, so it can carry the pulse. Migration guide: https://mantle.ngrok.com/migrations/work-and-tool-call-one-line-migration. See https://mantle.ngrok.com/components/ai/tool-call.
