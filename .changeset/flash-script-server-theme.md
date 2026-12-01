---
"@ngrok/mantle": patch
---

`PreventWrongThemeFlashScript` keeps the theme the server rendered where the environment blocks cookies, such as a sandboxed iframe. Before, it fell back to `system` there, so a page that passed `ssrCookie` painted the OS theme until `ThemeProvider` restored the stored theme.
