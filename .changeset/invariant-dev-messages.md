---
"@ngrok/mantle": patch
---

Drop invariant messages from production builds. mantle's build puts each message behind a `process.env.NODE_ENV` check, so a Vite production client build removes the strings with no plugin. A chart page loads up to 835 B gzip less, about 1.8%. Development, including development SSR, still throws the full message. With `NODE_ENV=production`, the client and the server throw `Invariant failed`, as before.
