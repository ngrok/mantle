---
"@ngrok/mantle": minor
---

`MarkdownExtensionToken` types an extension's own fields as `unknown`, not `any`. `type`, `raw`, and `tokens` keep their types. Code that reads another field, such as `token.count` in an `extension` component, narrows it first. A read of a built-in token's field from a `MarkdownToken`, such as `token.text` in `onBlockComplete`, checks the field too, because `token.type === "code"` does not rule out an extension token. A tokenizer that returns an `interface` returns a `type` built on `MarkdownExtensionToken` instead. Nothing changes at runtime. Migration guide: https://mantle.ngrok.com/migrations/markdown-extension-token-unknown-migration. See https://mantle.ngrok.com/components/data-display/markdown.
