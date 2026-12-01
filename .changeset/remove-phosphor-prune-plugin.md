---
"@ngrok/mantle-vite-plugins": minor
---

Remove `mantlePhosphorPrunePlugin`. Mantle's icons now come from `@ngrok/mantle-icons`, which ships each icon weight as its own module, so a bundle holds only the weights it renders with no plugin. Delete `mantlePhosphorPrunePlugin()` from your Vite config, and move your own icons with the [Mantle Icons Migration](https://mantle.ngrok.com/migrations/mantle-icons-migration) guide.
