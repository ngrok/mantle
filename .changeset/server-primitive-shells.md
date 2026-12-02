---
"@ngrok/mantle": patch
---

Render more primitive and form parts as server code. In a React Server Components app, a server component that uses these parts renders them on the server and sends no client reference for them. A part that renders a client component still sends that component's JavaScript: `Alert.Root` renders the client context provider for the alert's intent, and the `RadioGroup` parts render the client radio primitive. The API and the rendered DOM do not change.

- `Avatar`: `Root` and `Fallback`.
- `Alert`: `Root`, `Content`, `Title`, `Description`, and `ExpandButton`.
- `Breadcrumb`: `Root`, `Item`, `Link`, `Label`, `Page`, `Separator`, and `Skeleton`.
- `RadioGroup`: `Root`, `List`, `Item`, `ListItem`, `Card`, and `ItemContent`.
- `Choice.Content`, `CheckboxGroup.ItemContent`, `OtpInput.Group`, `OtpInput.Separator`, and `TimeZoneScript`.
