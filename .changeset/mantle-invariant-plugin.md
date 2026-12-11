---
"@ngrok/mantle-vite-plugins": patch
---

Add `mantleInvariantPlugin`. It drops the messages of your own `tiny-invariant` calls from a Vite production build. Add `mantleInvariantPlugin()` to the `plugins` of your Vite config and keep each call as `invariant(ok, message)`. Development, including development SSR, still throws the full message. mantle's own messages need no plugin: its build already drops them.
