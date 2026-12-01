---
"@ngrok/mantle": minor
---

Theme setup now works on the server. `getInitialHtmlThemeProps` replaces the `useInitialHtmlThemeProps` hook, which is gone. It takes the same options (`className`, `forceTheme`, `ssrCookie`) and returns the same `<html>` props, as a plain function. A React Router `Layout`, a client component, and a server layout such as a React Router RSC `ServerLayout` can all call it.

`PreventWrongThemeFlashScript` moves out of the `"use client"` theme module. In a React Server Components app, it renders on the server and adds no client JavaScript. Its props do not change.

To migrate, rename `useInitialHtmlThemeProps` to `getInitialHtmlThemeProps` in the import and at each call. A codemod does it: see the [Initial HTML Theme Props Migration](https://mantle.ngrok.com/migrations/initial-html-theme-props-migration).
