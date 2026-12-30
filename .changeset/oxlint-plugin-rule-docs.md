---
"@ngrok/oxlint-plugin": patch
---

End each rule's message with a link to the rule's section on the new [Lint Rules](https://mantle.ngrok.com/lint-rules) page, such as `Docs: https://mantle.ngrok.com/lint-rules#mantle-prefer-control`. Each rule also sets `meta.docs.url` to the same link. The rule names do not change, so your `.oxlintrc.json` needs no edit.

The mantle MCP `check` tool now reports the `mantle-*` rules under the same IDs, so a lint report and a `check` finding for the same code name the same rule.
