---
"@ngrok/mantle-vite-plugins": patch
---

Add `mantleInvariantPlugin`. It removes the messages of your own `tiny-invariant` calls from a Vite production client build. Add `mantleInvariantPlugin()` to the `plugins` of your Vite config and keep each call as `invariant(ok, message)`. Development, including development SSR, still throws the full message. mantle's own messages need no plugin: its dist already wraps them in the same `process.env.NODE_ENV` check, except seven that convert a value with `String()`.
