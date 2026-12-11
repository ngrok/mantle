---
"@ngrok/mantle": patch
---

An assistant's `Message.Content` now uses `text-strong`, the same color as the person's message, so the answer no longer reads as secondary to the question. Muted parts inside the answer, such as `Work` and `Reasoning`, keep their muted color. `Message.Pending` drops its pulsing dot: its label pulses instead, as `Work.Trigger` does, and stays still under reduced motion. With no children, or children that render nothing, it reads "Thinking…", so it never renders empty. `mantle.css` adds an `animate-pending` utility for a label that waits on a stream: an opacity pulse that paints no frame. See https://mantle.ngrok.com/components/ai/message.
