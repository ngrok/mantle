---
"@ngrok/mantle-vite-plugins": patch
---

`mantleSourcesPlugin` now narrows the CSS in an RSC app built with `@vitejs/plugin-rsc`. A server layout imports the CSS there, so the `rsc` environment transforms it, and the plugin changed nothing: the build warned `no CSS module that Vite processes holds the @import` and shipped the full `source-all.css` scan. The plugin now rewrites that CSS with the mantle files of the server components and of the client components they render. The client bundle check compares the client bundle with every CSS of the build, so a component that only the browser entry imports fails the build and names its file. Outside an RSC build, the server CSS stays as before.
