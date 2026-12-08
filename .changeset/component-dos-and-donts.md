---
"@ngrok/mantle": patch
---

Add "Do and don't" rules to `Button`, `IconButton`, and `SplitButton`, and ship them to agents. Each rule is a `@do` or `@dont` JSDoc tag on the component, so it shows on hover in your editor and in the type declarations. Each `@dont` names a habit from another UI library and says what mantle wants instead. For example, mantle has no `primary` intent: the primary action is `appearance="filled" intent="neutral"`, and `intent="accent"` is for deliberate brand emphasis only.

`dist/agent.json` gains a `dos` and a `donts` list on each component record that has the tags, and a top-level `donts` list of the rules that hold for every component. `dist/llms.txt` lists those house rules under "Where mantle differs from other UI libraries". No component API changes.
