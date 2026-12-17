/**
 * Re-exports for the Select component.
 *
 * @see https://mantle.ngrok.com/components/forms/select
 */

import * as SelectParts from "./select-parts.js";

/**
 * Displays a list of options for the user to pick from, triggered by a button.
 *
 * Use Select for a small, finite list of options (~2-15) where the user picks exactly one
 * and search/filtering is unnecessary. For larger lists or async/searchable data, use
 * Combobox. For picking multiple options, use MultiSelect.
 *
 * `Select.Content` renders at Tailwind `z-50`, Mantle's float tier. When
 * composed inside an open `Dialog`, `AlertDialog`, or `Sheet`, it portals into
 * that overlay's positioner and paints above the overlay that owns it. Outside
 * every overlay, it portals to `document.body`, below the overlay tier
 * (`z-60`). When sibling floats share a container, the most recently mounted
 * float paints on top.
 *
 * @useWhen Pick one value from a short, fixed list of options that needs no filter, such as a
 * region or an expiry duration.
 *
 * @siblings
 * - `Combobox`: the list is long or loads from a server, and the user types to filter it.
 * - `MultiSelect`: the user picks several values.
 * - `RadioGroup`: the options are few and must all show at once.
 * - `DropdownMenu`: the list runs actions and sets no value.
 *
 * @do Wrap `Select.Root` in `Field.Control` inside a `Field.Item`. The trigger gets the `id` and
 * the ARIA props, and the root gets the `name`.
 * @do Outside a `Field`, set `name` on `Select.Root`, so a form submits the value through a hidden
 * native select.
 * @do Pass `placeholder` to `Select.Value` for the text that shows while there is no value.
 * @dont Render `<option>` children, as in a native `<select>`, or pass an `options` array, as
 * Ant Design's `Select` teaches. `Select` is a button and a listbox, not a native `<select>`. Put
 * each option in a `Select.Item` with a `value`.
 * @dont Use `Select` when the user picks several values, as with MUI's `multiple` or Ant Design's
 * `mode="multiple"`, or types to filter, as with Ant Design's `showSearch`. Use `MultiSelect` or
 * `Combobox`.
 * @dont Pass `onChange`, as a native `<select>` and MUI's `Select` teach. It is a deprecated alias
 * that receives the value, not an event. Use `onValueChange`.
 * @dont Name the select with only `Select.Value placeholder`. A screen reader reads the chosen value,
 * not what it is for. Put `Select.Root` in `Field.Control` inside `Field.Item` with a `Field.Label`,
 * or set `aria-label` on `Select.Trigger`. Text inside the trigger is its value, not its name. The
 * `ngrok/mantle-require-control-label` rule reports a trigger with no name.
 *
 * @see https://mantle.ngrok.com/components/forms/select
 *
 * @example
 * Composition:
 * ```
 * Select.Root
 * ├── Select.Trigger
 * │   └── Select.Value
 * └── Select.Content
 *     ├── Select.Group
 *     │   ├── Select.Label
 *     │   └── Select.Item
 *     └── Select.Separator
 * ```
 *
 * @example
 * ```tsx
 * <Select.Root>
 *   <Select.Trigger>
 *     <Select.Value placeholder="Select a fruit" />
 *   </Select.Trigger>
 *   <Select.Content>
 *     <Select.Group>
 *       <Select.Label>Fruits</Select.Label>
 *       <Select.Item value="apple">Apple</Select.Item>
 *       <Select.Item value="banana">Banana</Select.Item>
 *       <Select.Item value="cherry">Cherry</Select.Item>
 *     </Select.Group>
 *     <Select.Separator />
 *     <Select.Group>
 *       <Select.Label>Veggies</Select.Label>
 *       <Select.Item value="carrot">Carrot</Select.Item>
 *       <Select.Item value="cucumber">Cucumber</Select.Item>
 *     </Select.Group>
 *   </Select.Content>
 * </Select.Root>
 * ```
 */
const Select = SelectParts;

export {
	//,
	Select,
};
