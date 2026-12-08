/**
 * Re-exports for the List component: a scrollable, optionally-virtualized
 * list of clickable items (account switchers, SSO provider pickers).
 *
 * The list primitive backing it (and `SelectableList`) lives in
 * `./primitive.js` / `./virtual.js` and is deliberately **not** exported. It
 * is internal shared implementation, mirroring how `dialog/primitive` backs
 * the dialog family.
 *
 * @see https://mantle.ngrok.com/components/data-display/list
 */

import * as ListParts from "./list-parts.js";

/**
 * A scrollable, optionally-virtualized list of clickable items: the action /
 * navigation counterpart to `SelectableList` (e.g. an account switcher or SSO
 * provider picker). Compose `List.Item` children directly inside a
 * `List.Root`; each item is a `<button>` (or your own element via
 * `asChild`, e.g. an `<a>`), with an optional `current` accent.
 *
 * It is a **non-selecting** semantic list (`role="list"` of `role="listitem"`),
 * not a selection widget; selection is `SelectableList`'s job. Non-virtualized
 * by default; swap `Root` → `VirtualRoot` (same children) for windowing.
 * Both public list components are built on the same internal list primitive
 * (`./primitive.js`, deliberately unexported, like `dialog/primitive`). Items
 * keep their native tab order, and `ArrowUp` / `ArrowDown` / `Home` / `End`
 * also move focus between them. The focused item tints like hover instead of
 * drawing a focus ring.
 *
 * @useWhen Show a scrollable list of items that each run an action or navigate, such as an account
 * switcher.
 *
 * @siblings
 * - `SelectableList`: the user selects rows with checkboxes.
 * - `DropdownMenu`: the actions open in a menu from a button.
 *
 * @do Name `List.Root` with `aria-label`, and bound its height with a class such as `max-h-80`, so
 * a long list scrolls.
 * @do Set `current` on the one active `List.Item`, such as the signed-in account. For a row that
 * navigates, pass `asChild` with an `<a>` or a router `Link`.
 * @do Map your data to `List.Item` children, with `List.ItemTitle` and `List.ItemDescription` for
 * the title and the sub-line.
 * @dont Use `List` for a bulleted list of text, as Chakra `List` or MUI `List` allow. `List` is a
 * list of buttons or links: write a plain `<ul>` for text.
 * @dont Pass `dataSource` and `renderItem`, as Ant Design `List` does. Render each `List.Item` as
 * a child.
 * @dont Put a `<button>` or an `<a>` inside `List.Item`. The item is already a `<button>`: pass
 * `asChild` to make your element the row.
 * @dont Select rows with `List`, as MUI `ListItemButton selected` does. `current` marks one active
 * row. Use `SelectableList` for a selection.
 * @dont Swap in `List.VirtualRoot` for a short list. It mounts only the visible rows, so
 * find-in-page and the server HTML miss the rest.
 *
 * @see https://mantle.ngrok.com/components/data-display/list
 *
 * @example
 * Composition:
 * ```
 * List.Root   (or .VirtualRoot)
 * └── List.Item
 *     ├── List.ItemTitle
 *     └── List.ItemDescription
 * ```
 *
 * @example
 * ```tsx
 * <List.Root aria-label="Your accounts" className="max-h-80">
 *   {accounts.map((account) => (
 *     <List.Item key={account.id} onClick={() => switchTo(account.id)}>
 *       <List.ItemTitle>{account.name}</List.ItemTitle>
 *       <List.ItemDescription>
 *         {account.plan} · {account.memberCount} members
 *       </List.ItemDescription>
 *     </List.Item>
 *   ))}
 * </List.Root>
 * ```
 */
const List = ListParts;

export {
	//,
	List,
};

export type {
	//,
	ListItemProps,
	ListRootProps,
	ListVirtualRootProps,
} from "./list.js";
