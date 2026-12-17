---
"@ngrok/mantle": patch
---

The docs notes for `Input`, `TextArea`, `Select`, `Accordion`, `Separator`, and `Kbd` now say not to name a field with only a placeholder, not to build a show-and-hide toggle with `aria-expanded`, and not to render a raw `<hr>` or `<kbd>`. Each note names the `@ngrok/oxlint-plugin` rule that reports the mistake. `agent.json` and the mantle MCP `get` tool carry the notes.
