import { MagnifyingGlassIcon } from "@ngrok/mantle-icons/MagnifyingGlass";
import type { ComponentProps, ReactNode } from "react";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import type { WithValidation } from "../field/validation.js";
import { InputCapture, InputControl } from "./input.js";
import { passwordManagerIgnoreProps } from "./password-manager-ignore.js";
import type { WithAutoComplete } from "./types.js";

/**
 * The props for the `SearchInput` component.
 */
type SearchInputProps = Omit<ComponentProps<"input">, "autoComplete" | "children" | "type"> &
	WithAutoComplete &
	WithValidation &
	WithDataSlot & {
		/**
		 * Content after the `<input>`, inside the chrome, such as a `FocusShortcut.Hint` or a
		 * button. Text goes in an element, not bare.
		 */
		children?: ReactNode;
	};

/**
 * A field for a search term. Renders a native `<input type="search">` with a
 * leading magnifying glass icon. Children render after the `<input>`.
 *
 * The browser owns the clear behavior. Chromium and Safari draw a clear
 * button, with a pointer cursor from `mantle.css`, and Escape clears the
 * value. Each clear fires `input`, so `onChange` reports the empty value.
 *
 * Password managers skip the field, and the browser shows no list of earlier
 * entries (`autoComplete="off"`). Pass `autoComplete` to change that.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"search-input input"` | The chrome around the input, joined ahead of `Input`'s own slot. |
 * | `data-slot` | `"input-capture"` | The `<input>` element. |
 * | `data-disabled` | present when disabled | On the chrome. Style with `data-disabled:`. |
 * | `data-validation` | `"error"` \| `"success"` \| `"warning"` | On the chrome and the `<input>`. Omitted when unset. |
 *
 * @useWhen Accept a search term that filters a list, a table, or a page of results.
 *
 * @siblings
 * - `Input`: the text is not a search term.
 * - `Query`: the search takes `key:value` qualifiers.
 * - `Combobox`: the user picks one value from the matches.
 * - `Command`: the search runs an action or navigates, from a ⌘K palette.
 *
 * @do Import `SearchInput` from `@ngrok/mantle/input`, and give it an accessible name with
 * `aria-label` or a `Field.Label`.
 * @do Read the text with the native `onChange` and `event.target.value`. A click on the clear
 * button and Escape fire it too, with an empty value.
 * @do Wrap `SearchInput` in `FocusShortcut.Field` to let `/` focus it, and pass
 * `FocusShortcut.Hint` as a child.
 * @dont Build a search field from `Input` and a `MagnifyingGlassIcon` child, as MUI's
 * `InputAdornment` and Ant Design's `Input.Search` teach. `SearchInput` has the icon built in.
 * @dont Add your own clear button beside the native one. The browser draws it, and Escape clears
 * the value too.
 * @dont Spread `passwordManagerIgnoreProps` on a `SearchInput`. It sets them already.
 *
 * @see https://mantle.ngrok.com/components/forms/search-input
 *
 * @example
 * ```tsx
 * import { SearchInput } from "@ngrok/mantle/input";
 *
 * <SearchInput
 *   aria-label="Search endpoints"
 *   placeholder="Search endpoints"
 *   value={query}
 *   onChange={(event) => setQuery(event.target.value)}
 * />
 * ```
 */
// Why no "use client": the part holds no state or handler, so a server page renders it with no
// JavaScript of its own.
const SearchInput = ({ children, "data-slot": dataSlot, ...props }: SearchInputProps) => (
	<InputControl
		{...passwordManagerIgnoreProps}
		autoComplete="off"
		data-slot={joinDataSlot(dataSlot, "search-input")}
		type="search"
		{...props}
	>
		<MagnifyingGlassIcon aria-hidden />
		<InputCapture />
		{children}
	</InputControl>
);

export { SearchInput };
export type { SearchInputProps };
