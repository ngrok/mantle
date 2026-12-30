---
"@ngrok/mantle": patch
---

Add the missing `@default` tags and prop descriptions to the JSDoc of component props, such as `@default false` on `asChild` and the defaults of the chart `Root`, axis, legend, and tooltip props. Your editor now shows them on hover. The docs site writes its props tables from these types, so the tables and the `.d.ts` files show the same descriptions and defaults. Types and runtime behavior do not change.
