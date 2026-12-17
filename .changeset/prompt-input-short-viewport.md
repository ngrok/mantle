---
"@ngrok/mantle": patch
---

`PromptInput.TextArea` now grows up to 12rem or 30% of the viewport height, the smaller one. Before, it grew to 12rem on any screen. On a short screen, such as a phone with its on-screen keyboard open under `interactive-widget=resizes-content`, a long draft pushed Send out of a short panel. The field now scrolls first, so Send stays in view.
