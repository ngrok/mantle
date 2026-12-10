---
"@ngrok/mantle": patch
---

Drop invariant messages from production builds. Each message now sits behind a `process.env.NODE_ENV` check, so a Vite production build removes the strings and saves up to 835 B gzip on a page (a chart page saves about 1.8%). Development and SSR still throw the full message. A production build throws `Invariant failed`, as before.
