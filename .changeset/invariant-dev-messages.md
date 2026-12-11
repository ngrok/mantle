---
"@ngrok/mantle": patch
---

Drop invariant messages from production builds. mantle's build puts its messages behind a `process.env.NODE_ENV` check, so a Vite production client build removes the strings with no plugin. Seven messages that convert a value with `String()` stay as written. A chart page's JavaScript, without React, loads up to 818 B gzip less, about 1.7%. Development, including development SSR, still throws the full message. With `NODE_ENV=production`, the client and the server throw `Invariant failed`, as before.
