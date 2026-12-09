---
"@ngrok/mantle": patch
---

`Separator`, `HorizontalSeparatorGroup`, and most parts of `Table`, `Alert`, and `Breadcrumb` now render as server code. In a React Server Components app, a page that renders them sends no JavaScript for them. Only `Table.Root`, `Alert.DismissIconButton`, `Breadcrumb.List`, and `Breadcrumb.Skeleton` stay client components. `Breadcrumb.Skeleton` stays client so that it and `Breadcrumb.Item`, which both render an `<li>`, remain different components: React replaces the element when a loaded crumb takes the skeleton's place, also on a translated page. Public names, props, and rendered markup do not change. Apps without React Server Components see the two changes in behavior below for `HorizontalSeparatorGroup` and `Alert.Icon`, and no other.

- In a React Server Components app, a Server Component can no longer pass a moved part, such as `Table.Cell`, to a Client Component as a prop: React cannot send a server function to the client. Import the part in the Client Component instead. A client parent that changes a server-rendered part's props with `Slot` or `cloneElement` changes only the rendered element.
- `HorizontalSeparatorGroup` no longer forces a `Separator` with `orientation="vertical"` to be horizontal. A horizontal separator still fills the row.
- `Alert.Icon` picks its default icon with classes that `Alert.Root` sets, not with React context, so a default icon rendered outside its `Alert.Root` element, such as through a portal, shows no glyph. The icon still renders from `@ngrok/mantle-icons`, `svg` still replaces it, and a `fill` prop or class now colors the default icon too.
- `Alert.DismissIconButton` inside an `AlertCenter.Item` leaves focus to the bar, and one in an alert nested in an item moves focus as a standalone alert does.
- `Table.Root` finds its tables itself, so `Table.Element` no longer registers through context.
