---
"@ngrok/mantle": patch
---

`Toaster` and `TooltipProvider` now register no effect. A server-first framework that starts React only for a page with an effect or an event handler, such as ebi, can now skip that start on a page that renders them. The toast stack chunk still loads when the browser is idle after hydration.
