---
"@ngrok/mantle": patch
---

Make a code block in a streaming `Markdown` answer restyle less. The `ExpanderButton` collapse rule in `mantle.css` no longer applies while `Markdown` streams. With the rule, Chromium tested its `:has()` again for each line that the stream inserted, and restyled each element of the block with a `data-slot`. On a streamed 665-line block, style recalc went from 1,446 ms to 414 ms in Chromium. `Markdown` renders no `ExpanderButton`. An `ExpanderButton` that `CodeBlock.Root` finds in its children still collapses the code at once. In a streaming answer, an `ExpanderButton` that `Root` cannot find, such as one that a consumer component renders, now collapses the code when the stream ends. As before, the `mantle.css` rule finds such a button only in up to two wrapper elements. Outside a streaming answer, nothing changes.
