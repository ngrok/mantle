---
"@ngrok/mantle": patch
---

Drop invariant messages from production builds. mantle's build puts each message behind a `process.env.NODE_ENV` check, so a Vite production build removes the strings with no plugin. A chart page loads up to 835 B gzip less, about 1.8%. Development and SSR still throw the full message. A production build throws `Invariant failed`, as before.
