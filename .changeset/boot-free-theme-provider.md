---
"@ngrok/mantle": patch
---

`ThemeProvider` now registers no effect. A server-first framework that starts React only for a page with an effect or an event handler, such as ebi, can now skip that start on a page that renders it.

`PreventWrongThemeFlashScript` and `preventWrongThemeFlashScriptContent` now keep the `<html>` theme class in sync after load: on an OS color-scheme change, a return to the tab, a back/forward cache restore, and a theme change in another tab. A page shows the right theme before React starts, or with no React at all. A page that renders `ThemeProvider` behaves as before.
