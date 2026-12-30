/**
 * Re-exports for the Combobox component.
 *
 * @see https://mantle.ngrok.com/components/forms/combobox
 */

import * as ComboboxParts from "./combobox-parts.js";

/**
 * Fill in a React input field with autocomplete & autosuggest functionalities.
 * Choose from a list of suggested values with full keyboard support.
 * It follows the WAI-ARIA Combobox Pattern and builds on mantle's own listbox behavior.
 *
 * Use Combobox for a list of options where the user types to filter: large static lists,
 * async/server-side data, or any single-select where search is helpful. For very small
 * finite lists with no filtering, prefer Select. For multi-selection, prefer MultiSelect.
 *
 * `Combobox.Content` renders in place at Tailwind `z-50`, Mantle's float tier.
 * It does not portal, so the dialog primitive's Escape guard can see it. Inside
 * an overlay it paints with the overlay's content. Outside one, an open overlay
 * (`z-60`) covers it.
 *
 * @useWhen Pick one value from a long list of options, with a text field that filters the options
 * as the user types.
 *
 * @siblings
 * - `Select`: the list is short and needs no filter.
 * - `MultiSelect`: the user picks several values, shown as tags.
 * - `Command`: the list runs actions or goes to pages, in a palette.
 * - `Query`: the field filters a list with free text and `key:value` qualifiers.
 *
 * @do Render every `Combobox.Item`, and let the built-in filter hide the ones that do not match
 * the typed text. Pass `shouldFilter={false}` when you render only the items that match, such as
 * the results of a server search. A pick sets the text to the picked item's label.
 * @do Wrap `Combobox.Input` in `Field.Control`, not `Combobox.Root`.
 * @do Set the `value` of each `Combobox.Item` to the ID that the form stores, and put the text the
 * user sees in its children. Set `name` on `Combobox.Root`: a form submits the picked `value`, not
 * the typed text.
 * @dont Use `Combobox` when the value must be one of the items. Use `SearchSelect`.
 * @dont Build a combobox from a `Popover` and a `Command`, as the shadcn/ui v3 combobox recipe does. Use
 * `Combobox`, and keep `Command` for a palette that runs actions.
 * @dont Set `multiple`, as MUI's `Autocomplete` teaches. Use `MultiSelect`.
 *
 * @see https://www.w3.org/WAI/ARIA/apg/patterns/combobox/
 *
 * @see https://mantle.ngrok.com/components/forms/combobox
 *
 * @example
 * Composition:
 * ```
 * Combobox.Root
 * ├── Combobox.Input
 * └── Combobox.Content
 *     ├── Combobox.Group
 *     │   ├── Combobox.GroupLabel
 *     │   └── Combobox.Item
 *     │       └── Combobox.ItemValue
 *     ├── Combobox.Separator
 *     └── Combobox.ContentFooter
 * ```
 *
 * @example
 * ```tsx
 * <Combobox.Root>
 *   <Combobox.Input />
 *   <Combobox.Content>
 *     <Combobox.Item value="Apple" />
 *     <Combobox.Item value="Banana" />
 *   </Combobox.Content>
 * </Combobox.Root>
 * ```
 */
const Combobox = ComboboxParts;

export {
	//,
	Combobox,
};
