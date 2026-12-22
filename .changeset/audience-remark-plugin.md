---
"@ngrok/mantle-vite-plugins": patch
---

Add `mantleAudienceRemarkPlugin({ target })` for the mantle `Audience` component. With `target: "html"`, it unwraps `<Audience for="humans">` and deletes `<Audience for="agents">` before MDX compiles the page, so the page HTML and JavaScript hold no agent text and no wrapper. With `target: "markdown"`, it does the reverse for the markdown version of the page. A `for` value that is not the string literal `"humans"` or `"agents"` stops the build with the line number.

Import it from `@ngrok/mantle-vite-plugins`, or from the new `@ngrok/mantle-vite-plugins/audience` subpath in a server-side markdown renderer, which loads none of the build-time plugins.

Docs: https://mantle.ngrok.com/components/primitives/audience
