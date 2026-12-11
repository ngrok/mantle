---
"@ngrok/mantle": patch
---

`Reasoning.Trigger` and `ToolCall.Trigger` now use `text-sm`, the size of the answer around them. A step's label, such as "Thought for 4 seconds" or a tool's name and state, read too small beside the answer at `text-xs`. The icons and the caret stay centered on the first line. See https://mantle.ngrok.com/components/ai/reasoning and https://mantle.ngrok.com/components/ai/tool-call.
