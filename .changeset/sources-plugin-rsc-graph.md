---
"@ngrok/mantle-vite-plugins": patch
---

`mantleSourcesPlugin` now keeps the classes of mantle components that only server components render. When a server environment builds before the client, as in an RSC build with `@vitejs/plugin-rsc`, the client CSS also lists the mantle files that server bundle holds. Before, the plugin only warned about those files, and their classes were missing from the client CSS.
