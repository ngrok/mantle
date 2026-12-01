---
"@ngrok/mantle": minor
---

Render each icon with `@ngrok/mantle-icons` and drop the `@phosphor-icons/react` peer dependency. A component that needed client code only for its icons is now server code: `Button`, `IconButton`, `SortIcon`, and the `Sheet` presentation parts render in a React Server Component with no client JavaScript. A server page that renders only a `Button` ships 0 B of mantle JavaScript, down from 5.5 KB gzip.

To move your own icons from `@phosphor-icons/react`, install `@ngrok/mantle-icons`, change each import to `@ngrok/mantle-icons/<Name>`, and change `<CheckIcon weight="bold" />` to `<CheckBoldIcon />` from `@ngrok/mantle-icons/CheckBold`. A codemod does most of it. See the [Mantle Icons Migration](https://mantle.ngrok.com/migrations/mantle-icons-migration) guide.
