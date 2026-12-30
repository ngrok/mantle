---
"@ngrok/mantle": patch
---

The hooks and behaviors no longer import component modules: the focus and tabbable helpers, the popup owner helpers, and `canUseDOM` moved to shared utilities. `@ngrok/mantle/browser-only` still exports `canUseDOM`. Bundle sizes are the same to within 20 bytes for each entry.
