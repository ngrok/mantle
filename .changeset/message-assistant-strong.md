---
"@ngrok/mantle": patch
---

An assistant's `Message.Content` now uses `text-strong`, the same color as the person's message, so the answer no longer reads as secondary to the question. Muted parts inside the answer, such as `Work` and `Reasoning`, keep their muted color. `Message.Pending` drops its pulsing dot: its label shimmers instead, as `Work.Trigger` does, and stays still under reduced motion. See https://mantle.ngrok.com/components/ai/message.
