import { MagnifyingGlassIcon } from "@ngrok/mantle-icons/MagnifyingGlass";
import { Children } from "react";
import type { ComponentProps, ReactNode } from "react";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { cx } from "../../utils/cx/cx.js";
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
 * button, with a pointer cursor from `mantle.css`. Escape clears the value in
 * Chromium and Firefox, not in Safari. Each clear fires `input`, so
 * `onChange` reports the empty value.
 *
 * Password managers skip the field, and the browser shows no list of earlier
 * entries (`autoComplete="off"`). Pass `autoComplete` to change that.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"search-input input"` | The chrome around the input, joined ahead of `Input`'s own slot. |
 * | `data-slot` | `"input-capture"` | The `<input>` element. |
 * | `data-slot` | `"search-input-actions"` | On the `span` that wraps the children, after the `<input>`. It has `display: contents`, so each child lays out in the row. Omitted with no children. |
 * | `data-disabled` | present when disabled | On the chrome. Style with `data-disabled:`. |
 * | `data-validation` | `"error"` \| `"success"` \| `"warning"` | On the chrome and the `<input>`. Omitted when unset. |
 * | `data-1p-ignore` | `"true"` | On the `<input>`, from `passwordManagerIgnoreProps`. |
 * | `data-bwignore` | `"true"` | On the `<input>`, from `passwordManagerIgnoreProps`. |
 * | `data-lpignore` | `"true"` | On the `<input>`, from `passwordManagerIgnoreProps`. |
 * | `data-protonpass-ignore` | `"true"` | On the `<input>`, from `passwordManagerIgnoreProps`. |
 * | `data-form-type` | `"other"` | On the `<input>`, from `passwordManagerIgnoreProps`. |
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
 * button fires it too, with an empty value, and so does Escape where the browser clears on it.
 * @do Wrap `SearchInput` in `FocusShortcut.Field` to let `/` focus it, and pass
 * `FocusShortcut.Hint` as a child.
 * @dont Build a search field from `Input` and a `MagnifyingGlassIcon` child, as MUI's
 * `InputAdornment` and Ant Design's `Input.Search` teach. `SearchInput` has the icon built in.
 * @dont Add your own clear button beside the native one. The browser draws it.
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
// Why no asChild: the part owns a native `<input type="search">`, its icon, and `Input`'s chrome,
// as `Input` does.
const SearchInput = ({
	autoComplete = "off",
	children,
	className,
	"data-slot": dataSlot,
	style,
	...props
}: SearchInputProps) => (
	<InputControl
		{...passwordManagerIgnoreProps}
		autoComplete={autoComplete}
		className={cx("[&>[data-slot=search-input-actions]>*]:shrink-0", className)}
		data-slot={joinDataSlot(dataSlot, "search-input")}
		style={style}
		{...props}
		// Why after the spread: an object wider than the props type can still carry `type`.
		type="search"
	>
		<MagnifyingGlassIcon aria-hidden />
		{/* Why `style` here too: a self-closing `Input` styled both the chrome and the
		    `<input>`, so a migrated `textAlign` keeps working. */}
		<InputCapture style={style} />
		{/* Why the wrapper: the icon and the input are permanent siblings, so a bare text
		    child that a translation engine reparents would throw on the consumer's next swap.
		    Why only with rendered children: an empty wrapper, also from a `false`, `""`, or empty
		    list child, would stop the input being last and shift the end padding. */}
		{Children.toArray(children).some((child) => child !== "") && (
			<span data-slot="search-input-actions" className="contents">
				{children}
			</span>
		)}
	</InputControl>
);

export { SearchInput };
export type { SearchInputProps };
