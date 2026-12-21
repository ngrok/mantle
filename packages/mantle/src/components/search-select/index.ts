/**
 * Re-exports for the SearchSelect component.
 *
 * @see https://mantle.ngrok.com/components/forms/search-select
 */

import * as SearchSelectParts from "./search-select-parts.js";

/**
 * Picks one value from a long list that the user types to search. It looks and
 * behaves like a select: the typed text only filters, and it never becomes the
 * value. An item matches while each word of the text appears anywhere in its text.
 *
 * `SearchSelect.Content` is a `popover="manual"` element in the top layer, so it
 * paints above the page and every overlay. It renders in place, `hidden` while
 * the list is closed, so the server HTML holds each option.
 *
 * @useWhen Pick one value from a long list where a search helps, such as a vault, a project, or a
 * domain, and the user must not enter a value that is not in the list.
 *
 * @siblings
 * - `Select`: the list is short, and a search does not help.
 * - `Combobox`: the user can also enter text that is not in the list.
 * - `MultiSelect`: the user picks several values.
 *
 * @do Wrap `SearchSelect.Root` in `Field.Control` inside a `Field.Item`. The input gets the `id` and
 * the ARIA props, and the root gets the `name`.
 * @do Put `SearchSelect.Clear` in the trigger when the field can have no value.
 * @do Pass `keywords` to an item for text that matches but does not show, such as an ID.
 * @dont Filter the items yourself from the typed text, as a hand-built picker does. The built-in
 * filter hides them in the DOM. Pass `shouldFilter={false}` only for a server search.
 * @dont Use `Combobox` for a list-only pick. Its text is free text, and a blur keeps what the user typed.
 * @dont Name the field with only `placeholder`. Use `Field.Label` or `aria-label` on `SearchSelect.Input`.
 *
 * @see https://mantle.ngrok.com/components/forms/search-select
 *
 * @example
 * Composition:
 * ```
 * SearchSelect.Root
 * ├── SearchSelect.Trigger
 * │   ├── SearchSelect.Input
 * │   └── SearchSelect.Clear
 * └── SearchSelect.Content
 *     ├── SearchSelect.Group
 *     │   ├── SearchSelect.GroupLabel
 *     │   └── SearchSelect.Item
 *     ├── SearchSelect.Separator
 *     └── SearchSelect.Empty
 * ```
 *
 * @example
 * ```tsx
 * <SearchSelect.Root name="vault" onValueChange={setVault}>
 *   <SearchSelect.Trigger>
 *     <SearchSelect.Input aria-label="Vault" placeholder="Select a vault" />
 *     <SearchSelect.Clear />
 *   </SearchSelect.Trigger>
 *   <SearchSelect.Content>
 *     <SearchSelect.Group>
 *       <SearchSelect.GroupLabel>Production</SearchSelect.GroupLabel>
 *       <SearchSelect.Item value="v1">prod-deploy-keys</SearchSelect.Item>
 *       <SearchSelect.Item value="v2">prod-database</SearchSelect.Item>
 *     </SearchSelect.Group>
 *     <SearchSelect.Separator />
 *     <SearchSelect.Item value="v3">staging-deploy-keys</SearchSelect.Item>
 *     <SearchSelect.Empty>No vaults match</SearchSelect.Empty>
 *   </SearchSelect.Content>
 * </SearchSelect.Root>
 * ```
 */
const SearchSelect = SearchSelectParts;

export {
	//,
	SearchSelect,
};
