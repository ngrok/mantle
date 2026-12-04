---
"@ngrok/mantle": patch
---

A server component can now spread `sandboxedOnClickProps()` when it passes no `onClick`. The stop handler comes from a client module and passes by reference. The API, the DOM, and the click behavior do not change.
