---
"@ngrok/mantle": patch
---

`Separator`, `HorizontalSeparatorGroup`, and every part of `Table`, `Alert`, and `Breadcrumb` except one now render as server code. In a React Server Components app, a page that renders them sends no JavaScript for them. Only `Table.Root`, `Alert.DismissIconButton`, and `Breadcrumb.List` stay client components. Public names, props, and rendered markup do not change.

- `HorizontalSeparatorGroup` no longer forces a `Separator` with `orientation="vertical"` to be horizontal. A horizontal separator still fills the row.
- `Alert.Icon` picks its default icon with CSS that `Alert.Root` sets, not with React context. The icon still renders from `@ngrok/mantle-icons`, and `svg` still replaces it.
- `Table.Root` finds its tables itself, so `Table.Element` no longer registers through context.
- In a browser that supports `scroll-initial-target`, a long `Breadcrumb.List` shows the current page before React runs.
