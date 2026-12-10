---
"@ngrok/mantle": patch
---

The [Mantle Icons Migration](https://mantle.ngrok.com/migrations/mantle-icons-migration) guide now lists the cases the codemod leaves: an icon in a local variable or an object field, a component of your own with a `weight` prop, a binding that shadows an imported icon, `.js`, `.jsx`, and `.mdx` files, and JSDoc examples. It also says how to find and remove only the icon imports the codemod leaves unused, with `tsc --noEmit --noUnusedLocals`. The guide ships in `dist/agent.json`.
