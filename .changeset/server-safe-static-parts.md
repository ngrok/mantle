---
"@ngrok/mantle": patch
---

`Separator`, `HorizontalSeparatorGroup`, and every part of `Table`, `Alert`, and `Breadcrumb` except one now render as server code. In a React Server Components app, a page that renders them sends no JavaScript for them. Only `Table.Root`, `Alert.DismissIconButton`, and `Breadcrumb.List` stay client components. Public names, props, and rendered markup do not change. Apps without React Server Components see no change in behavior.

- In a React Server Components app, a Server Component can no longer pass a moved part, such as `Table.Cell`, to a Client Component as a prop: React cannot send a server function to the client. Import the part in the Client Component instead. A client parent that changes a server-rendered part's props with `Slot` or `cloneElement` changes only the rendered element.
- `HorizontalSeparatorGroup` no longer forces a `Separator` with `orientation="vertical"` to be horizontal. A horizontal separator still fills the row.
- `Alert.Icon` picks its default icon with classes that `Alert.Root` sets, not with React context. The icon still renders from `@ngrok/mantle-icons`, `svg` still replaces it, and a `fill` prop or class now colors the default icon too.
- `Alert.DismissIconButton` inside an `AlertCenter.Item` leaves focus to the bar, and one in an alert nested in an item moves focus as a standalone alert does.
- `Table.Root` finds its tables itself, so `Table.Element` no longer registers through context.
