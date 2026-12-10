---
"@ngrok/mantle": patch
---

Fix an early "Answer ended." announcement in `Chat.Root`. When the last chunk of an answer arrived in a burst, `Markdown` and `Reasoning.Content` still revealed text for up to 3 s after `streaming` turned `false`, but the status region already announced the end. `Chat.Root` now announces "Answer ended." in the render that shows all of the text. Text paced with `useReveal` inside the chat counts too. An answer with no text, a `truncated` answer, reduced motion, and a hidden tab show all of the text at once, so their end announces at once. "Answer stopped." comes when `streaming` turns `false`, as before, so buffered reasoning text does not hold it, and it stays when `stopped` turns `false` before the next answer. A `stopped` that turns `true` after the end still announces "Answer stopped.". A new answer that starts while the last one still reveals announces "Answer ended. Answering…". `data-streaming` on `Chat.Root` still follows the `streaming` prop.

Turn `streaming` off on each `Markdown` and `Reasoning.Root` when the answer ends, as on `Chat.Root`. A `Markdown` that keeps `streaming` on keeps revealing, so the chat does not announce the end.

The Markdown docs page has a new [Testing](https://mantle.ngrok.com/components/data-display/markdown#testing) section: stub `(prefers-reduced-motion: no-preference)` to `false`, and a streamed answer shows its text at mount, at most one change per frame after that, and all of its text when `streaming` turns `false`.
