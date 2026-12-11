---
"@ngrok/mantle": patch
---

A server component can import `Toaster`, `makeToast`, or `dismissToast` again in `vite dev` with `@vitejs/plugin-rsc`. The toast store called `createContext` when it loaded, and React's server build has no `createContext`, so the page failed with `TypeError: e is not a function`. The context now lives in the `"use client"` toast module. The build now fails when a server module imports a React value that React's server build does not export.
