---
"@ngrok/mantle": patch
---

A theme change in one tab now always reaches the other open tabs. Before, a tab read the theme from the cookie when another tab broadcast a change, and Firefox and WebKit can deliver the broadcast before the tab sees the new cookie. That tab then kept the old theme. `ThemeProvider` and the inline flash script now apply the theme that the broadcast or the `localStorage` ping carries, and read the cookie only when the message has no known theme.
