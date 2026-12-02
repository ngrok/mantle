---
"@ngrok/mantle": patch
---

Render more primitive and form parts as server code. In a React Server Components app, a server component that uses these parts renders them on the server and sends no client reference for them. The API and the rendered DOM do not change.

- `Avatar`: `Root` and `Fallback`.
- `Alert`: `Content`, `Title`, `Description`, and `ExpandButton`.
- `Breadcrumb`: `Root`, `Item`, `Link`, `Label`, `Page`, `Separator`, and `Skeleton`.
- `Choice.Content`, `CheckboxGroup.ItemContent`, `RadioGroup.ItemContent`, `OtpInput.Group`, `OtpInput.Separator`, and `TimeZoneScript`.
