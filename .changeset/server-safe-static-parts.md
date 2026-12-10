---
"@ngrok/mantle": minor
---

`Separator`, `HorizontalSeparatorGroup`, and most parts of `Table`, `Alert`, and `Breadcrumb` now render as server code. In a React Server Components app, a page that renders them sends no JavaScript for them. Only `Table.Root`, `Alert.DismissIconButton`, `Breadcrumb.List`, and `Breadcrumb.Link` stay client components. Public names and props do not change. See the [Server-Safe Static Parts Migration](https://mantle.ngrok.com/migrations/server-safe-static-parts-migration) guide.

- In a React Server Components app, a Server Component can no longer pass a moved part, such as `Table.Cell`, to a Client Component as a prop: React cannot send a server function to the client. Import the part in the Client Component instead. A client parent that changes a server-rendered part's props with `Slot` or `cloneElement` changes only the rendered element.
- In a React Server Components app, two server parts with the same root tag, such as `Breadcrumb.Skeleton` and `Breadcrumb.Item`, reuse one DOM node when one replaces the other. Key a slot whose part changes, so a translated page does not throw.
- `HorizontalSeparatorGroup` no longer forces a `Separator` with `orientation="vertical"` to be horizontal. A horizontal separator still fills the row.
- The default `Alert.Icon` is one `<svg>` that holds the icon of each intent, and `Alert.Root` shows the right one with classes, not with React context. A selector such as `[data-slot~="alert-icon"] > path` no longer reaches the glyph, and a default icon rendered outside its `Alert.Root` element, such as through a portal, shows no glyph. `svg` still replaces the icon, and a `fill` prop or class now colors the default icon too.
- `Breadcrumb.Page` and `Breadcrumb.Separator` with `asChild` set their ARIA on the element under a nested `Slot`, so the child's own `aria-current`, `role`, or `aria-hidden` no longer wins.
- `Alert.DismissIconButton` inside an `AlertCenter.Item` leaves focus to the bar, also during hydration, and one in an alert nested in an item moves focus as a standalone alert does.
- `Table.Root` finds its tables itself, so `Table.Element` no longer registers through context.
