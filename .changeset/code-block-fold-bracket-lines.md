---
"@ngrok/mantle": patch
---

`useCodeBlockStream` and `Markdown`: a code block in a bracket language, such as TypeScript, Go, or CSS, gets its fold toggles sooner after its code is complete. The fold pass now gets scopes only for the lines with a bracket. On a 665-line TypeScript fence, the toggles show about 185 ms sooner in Chromium, 215 ms in Firefox, and 240 ms in WebKit. The fold ranges do not change. HTML, XML, JSON, Python, and YAML fold as before.
