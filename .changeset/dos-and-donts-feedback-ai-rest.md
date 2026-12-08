---
"@ngrok/mantle": patch
---

Add "Do and don't" rules to the feedback, AI, chart, primitive, and layout components. Each rule is a `@do` or `@dont` JSDoc tag on the component, so it shows on hover in your editor and in the type declarations, and `dist/agent.json` and the docs page carry the same rules. No component API changes.
