/**
 * Re-exports for the Radio Group component.
 *
 * @see https://mantle.ngrok.com/components/forms/radio-group
 */

import * as RadioGroupParts from "./radio-group-parts.js";

/**
 * A group of radio items, shown as radios, a list, or cards. It manages the state of the
 * children radios.
 *
 * @useWhen Pick exactly one value from a few fixed options, with every option visible at once, such
 * as a single choice between selectable cards.
 *
 * @siblings
 * - `Select`: the set is long, or the form has little space.
 * - `Checkbox`: the user picks any number of options.
 * - `Choice`: each radio needs a title and a description beside it.
 * - `SegmentedControl`: a few short options switch a view or a mode in one row.
 *
 * @do Wrap `RadioGroup.Root` in a `Field.Set` with a `Field.Legend` that asks the question. The
 * legend names only the fieldset, so also name `RadioGroup.Root` with `aria-label` or
 * `aria-labelledby`. Set `name` on `RadioGroup.Root`: without it, a form submits nothing.
 * @do In a plain `RadioGroup.Item`, put a `RadioGroup.Indicator` and a `RadioGroup.ItemContent`.
 * A click on the item checks its native radio, but a click on a link or a button in it does not.
 * @do Compose `Choice` in a `RadioGroup.Item` when an option needs a title and a description, with
 * `Choice.Title` for the title.
 * @dont Name a radio group with a `Field.Label`, as for one control. A `<label>` names one
 * control, so name the group with `Field.Set` and `Field.Legend`. To connect `Field.Errors` to the
 * radios, wrap `RadioGroup.Root` in `Field.Control` in a `Field.Item`.
 * @dont Pass an `options` array or `optionType="button"`, as Ant Design's `Radio.Group` teaches.
 * Compose `RadioGroup.Item` parts, and use `SegmentedControl` for a row of button-like options.
 * @dont Pair each radio with a label through MUI's `FormControlLabel`. Put the text in
 * `RadioGroup.ItemContent`.
 *
 * @see https://mantle.ngrok.com/components/forms/radio-group#radiogrouproot
 *
 * @example
 * Composition:
 * ```
 * # Default radios
 * RadioGroup.Root
 * └── RadioGroup.Item
 *     ├── RadioGroup.Indicator
 *     └── RadioGroup.ItemContent
 *
 * # List layout with descriptions
 * RadioGroup.List
 * └── RadioGroup.ListItem
 *     ├── RadioGroup.Indicator
 *     └── RadioGroup.ItemContent
 *
 * # Card-style radios
 * RadioGroup.Root
 * └── RadioGroup.Card
 *     └── RadioGroup.Indicator
 *
 * # Rich option layout (Choice)
 * RadioGroup.Root
 * └── RadioGroup.Item
 *     └── Choice.Root
 *         ├── Choice.Indicator
 *         │   └── RadioGroup.Indicator
 *         └── Choice.Content
 *             ├── Choice.Title
 *             └── Choice.Description
 * ```
 *
 * @example
 * ```tsx
 * <RadioGroup.Root value={value} onValueChange={setValue}>
 *   <RadioGroup.Item value="option1">
 *     <RadioGroup.Indicator />
 *     <span>Option 1</span>
 *   </RadioGroup.Item>
 *   <RadioGroup.Item value="option2">
 *     <RadioGroup.Indicator />
 *     <span>Option 2</span>
 *   </RadioGroup.Item>
 * </RadioGroup.Root>
 * ```
 */
const RadioGroup = RadioGroupParts;

export {
	//,
	RadioGroup,
};
