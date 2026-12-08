/**
 * Re-exports for the FocusShortcut component.
 *
 * @see https://mantle.ngrok.com/components/forms/focus-shortcut
 */

import * as FocusShortcutParts from "./focus-shortcut-parts.js";

/**
 * Makes the slash key (`/`) move focus into one field from anywhere on the
 * page, and shows a `/` hint where the design places it. It wraps any
 * focusable field: `Input`, `InputCapture`, `TextArea`, `Combobox.Input`, or
 * `Query.Input`. The key still types a slash in any text control.
 *
 * Give the shortcut to the one primary filter on a page. When
 * two fields have it, `/` goes to the field that mounted first and can take focus.
 *
 * @useWhen Let the slash key (`/`) focus the primary filter or text box on a page, and show a `/`
 * hint beside it.
 *
 * @siblings
 * - `Kbd`: show a key in copy or a tooltip, with no shortcut behind it.
 * - `Command`: a `⌘K` palette that runs an action or navigates.
 *
 * @do Inside `FocusShortcut.Root`, wrap the one element that takes focus in `FocusShortcut.Field`,
 * such as the `InputCapture` in an `Input`. Put `FocusShortcut.Hint` where the design shows the key.
 * @do Inside a `Field.Item`, put `FocusShortcut.Root` outside `Field.Control` and
 * `FocusShortcut.Field` inside it, around the field.
 * @do To let a user turn the shortcut off, render the field without `FocusShortcut.Root`,
 * `FocusShortcut.Field`, and `FocusShortcut.Hint`. The parts throw outside the root.
 * @dont Focus the field from your own `keydown` listener on `document`, or from a hotkey hook such
 * as `useHotkeys("/")`. `FocusShortcut.Field` leaves the slash to other text fields, skips a field
 * that is disabled or behind a modal, and sets `aria-keyshortcuts`.
 * @dont Show the hint with a static `Kbd`. `FocusShortcut.Hint` shows only while the field is
 * empty, enabled, and not focused, on a device that can hover.
 * @dont Give the shortcut to more than one field on a page. Use `Command` for a `⌘K` palette.
 *
 * @see https://mantle.ngrok.com/components/forms/focus-shortcut
 *
 * @example
 * Composition:
 * ```
 * FocusShortcut.Root
 * ├── FocusShortcut.Field
 * └── FocusShortcut.Hint
 * ```
 *
 * @example
 * ```tsx
 * <FocusShortcut.Root>
 *   <Input>
 *     <MagnifyingGlassIcon />
 *     <FocusShortcut.Field>
 *       <InputCapture aria-label="Filter endpoints" placeholder="Filter endpoints" />
 *     </FocusShortcut.Field>
 *     <FocusShortcut.Hint />
 *   </Input>
 * </FocusShortcut.Root>
 * ```
 */
const FocusShortcut = FocusShortcutParts;

export {
	//,
	FocusShortcut,
};
export type {
	//,
	FocusShortcutRootProps,
	FocusShortcutFieldProps,
	FocusShortcutHintProps,
} from "./focus-shortcut.js";
