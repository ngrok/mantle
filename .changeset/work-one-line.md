---
"@ngrok/mantle": minor
---

`Work` now folds the work of an answer under one line that the caller writes. Pass the step in progress to `Work.Trigger` as children while the answer streams, such as "Running list_endpoints…", and a summary once it ends, such as "Thought for 4 seconds, ran 1 tool". The line pulses while `Work.Root` has `streaming`, stays still under reduced motion, truncates to one line, and uses `text-sm`. A `Work.Trigger` with no children still reads "Show work" or "Hide work".

The work no longer opens while the answer streams. It starts closed, and only the reader opens it, so the answer's text is what the reader sees first. In browsers that support `hidden="until-found"`, find-in-page still reaches the steps while the work is closed, and a match opens it. `Work.Root` takes `open`, `defaultOpen`, and `onOpenChange`, as the other disclosures do. To show the steps from the start, pass `defaultOpen`; the reader can still close them. To also fold them when the answer ends, keep `open` in state, update it in `onOpenChange`, and set it to `false` when the answer ends. Leave all three unset to let the reader open it. Migration guide: https://mantle.ngrok.com/migrations/work-and-tool-call-one-line-migration. See https://mantle.ngrok.com/components/ai/work.
