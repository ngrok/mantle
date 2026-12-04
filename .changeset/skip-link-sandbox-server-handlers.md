---
"@ngrok/mantle": patch
---

`SkipToMainLink` is now server code, so it adds no client JavaScript for the link itself. Its click handler moves to a small client module, and the link passes it by reference. `sandboxedOnClickProps()` with no `onClick` also returns a handler from a client module, so a server component can spread its result. The API, the DOM, and the click behavior do not change.
