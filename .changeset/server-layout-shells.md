---
"@ngrok/mantle": patch
---

Render more layout and table parts as server code. In a React Server Components app, a server component that uses these parts renders them on the server and sends no client reference for them. Only the interactive leaves inside them, such as the scroll container in `Table.Root`, still send JavaScript. The API and the rendered DOM do not change.

- `Table`: `Root`, `Head`, `Body`, `Foot`, `Row`, `Header`, `Cell`, and `Caption`. The scroll container inside `Table.Root` keeps its overflow observer, and it still stamps `data-x-overflow`, `data-x-scroll-end`, and `data-sticky-active` on the root before the first paint.
- `AppLayout`: `Root`, `Notice`, `Workspace`, `Content`, `Header`, `HeaderStart`, `HeaderContent`, `HeaderActions`, `Body`, `SidePanelBody`, and `SidePanelFooter`.
- `Sidebar`: `Header`, `Body`, `Footer`, `Item`, `SearchTrigger`, `SwitcherTrigger`, and `Separator`.
- `Field`: `Set`, `Legend`, `Group`, `LabelText`, `LabelRow`, `Optional`, `HelpTrigger`, and `HelpContent`.
- `Accordion.Body`, `Tabs.Badge`, `List.ItemTitle`, `List.ItemDescription`, `SelectableList.ItemTitle`, `SelectableList.ItemDescription`, `Sandbar.Actions`, and `Sandbar.DiscardButton`.
