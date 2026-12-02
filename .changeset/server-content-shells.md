---
"@ngrok/mantle": patch
---

Render more content and AI parts as server code. In a React Server Components app, a server component that uses these parts renders them on the server and sends no client reference for them. The API and the rendered DOM do not change.

- `Attachment`: `List`, `Root`, and `Size`.
- `CodeBlock`: `Header`, `Title`, and `Body`.
- `Message.Actions`, `ToolCall.Name`, `PromptInput.Footer`, and `QrCode.Overlay`.
