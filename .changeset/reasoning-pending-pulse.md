---
"@ngrok/mantle": patch
---

While `Reasoning.Root` has `streaming`, only the "Thinking…" label pulses, with the `animate-pending` opacity pulse that `Work`, `ToolCall`, and `Message.Pending` use, in `text-strong`. Before, the whole trigger, the caret too, faded to half opacity, and the muted label lost its contrast. The label stays still under reduced motion. A `Reasoning.Trigger` whose children render nothing, such as `{a && "x"}` with `a` false, now reads "Reasoning". See https://mantle.ngrok.com/components/ai/reasoning.
