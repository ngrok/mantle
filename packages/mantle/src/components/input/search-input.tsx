"use client";

import { MagnifyingGlassIcon } from "@ngrok/mantle-icons/MagnifyingGlass";
import { XIcon } from "@ngrok/mantle-icons/X";
import { Children, useRef } from "react";
import type { ComponentProps, ReactNode } from "react";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { cx } from "../../utils/cx/cx.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import type { WithValidation } from "../field/validation.js";
import { Icon } from "../icon/icon.js";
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
 * A clear button shows at the end of the field while it has text, in each
 * browser. A click on it or Escape in the field clears the value, fires
 * `input`, so `onChange` reports `""`, and keeps focus in the field. The
 * button is out of the tab order, because Escape does the same job from the
 * keyboard. The part hides the browser's own clear button.
 *
 * Password managers skip the field, and the browser shows no list of earlier
 * entries (`autoComplete="off"`). Pass `autoComplete` to change that.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"search-input input"` | The chrome around the input, joined ahead of `Input`'s own slot. |
 * | `data-slot` | `"input-capture"` | The `<input>` element. |
 * | `data-slot` | `"search-input-clear"` | The clear button, after the `<input>`. Hidden while the field is empty, disabled, or read-only. |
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
 * button or Escape fires it too, with an empty value.
 * @do Wrap `SearchInput` in `FocusShortcut.Field` to let `/` focus it, and pass
 * `FocusShortcut.Hint` as a child.
 * @dont Build a search field from `Input` and a `MagnifyingGlassIcon` child, as MUI's
 * `InputAdornment` and Ant Design's `Input.Search` teach. `SearchInput` has the icon built in.
 * @dont Add your own clear button. `SearchInput` has one built in.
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
// Why "use client": the clear button and Escape need a handler. Why CSS shows and hides the button:
// state would render the part again on each keystroke of an uncontrolled field.
// Why no asChild: the part owns a native `<input type="search">`, its icon, and `Input`'s chrome,
// as `Input` does.
const SearchInput = ({
	autoComplete = "off",
	children,
	className,
	"data-slot": dataSlot,
	onKeyDown,
	// Why the empty default: `:placeholder-shown` matches only an input with a placeholder, and
	// the clear button hides on it.
	placeholder = "",
	ref,
	style,
	...props
}: SearchInputProps) => {
	const inputRef = useRef<HTMLInputElement>(null);
	const composedRef = useComposedRefs(ref, inputRef);

	return (
		<InputControl
			{...passwordManagerIgnoreProps}
			autoComplete={autoComplete}
			className={cx(
				"[&>[data-slot=search-input-actions]>*]:shrink-0",
				// Why: the hidden clear button still makes the input not the last child, so restore
				// the end padding of a field with nothing after it.
				"has-[>input:placeholder-shown+[data-slot=search-input-clear]:last-child]:pe-3",
				className,
			)}
			data-slot={joinDataSlot(dataSlot, "search-input")}
			placeholder={placeholder}
			ref={composedRef}
			style={style}
			{...props}
			onKeyDown={(event) => {
				onKeyDown?.(event);
				const input = event.currentTarget;
				if (event.key !== "Escape" || event.defaultPrevented || !isClearable(input)) {
					return;
				}
				// Why preventDefault: Chromium and Firefox clear on Escape too, and Safari does not.
				// One path clears in each browser and fires `input` once. Why also while composing:
				// Escape then cancels the composition, and Chromium would still clear the whole field.
				event.preventDefault();
				if (!event.nativeEvent.isComposing) {
					clearValue(input);
				}
			}}
			// Why after the spread: an object wider than the props type can still carry `type`.
			type="search"
		>
			<MagnifyingGlassIcon aria-hidden />
			{/* Why `style` here too: a self-closing `Input` styled both the chrome and the
			    `<input>`, so a migrated `textAlign` keeps working. */}
			<InputCapture
				// Why: the browser's own clear button would show beside this part's.
				className="peer [&::-webkit-search-cancel-button]:hidden"
				style={style}
			/>
			<button
				type="button"
				data-slot="search-input-clear"
				// Why out of the tab order: Escape clears from the keyboard, so a Tab stop adds a step
				// between the field and the next control.
				tabIndex={-1}
				aria-label="Clear"
				className="text-body hover:text-strong peer-placeholder-shown:hidden peer-read-only:hidden peer-disabled:hidden peer-aria-disabled:hidden cursor-pointer rounded-xs bg-inherit p-0"
				onClick={() => {
					const input = inputRef.current;
					if (input == null || !isClearable(input)) {
						return;
					}
					clearValue(input);
					// Why here and not only in the chrome: the chrome skips a click with no pointer,
					// such as from a screen reader, and the button hides once the field is empty.
					input.focus();
				}}
			>
				<Icon svg={<XIcon aria-hidden />} />
			</button>
			{/* Why the wrapper: the icon, the input, and the clear button are permanent siblings, so
			    a bare text child that a translation engine reparents would throw on the consumer's
			    next swap. Why only with rendered children: an empty `display: contents` wrapper,
			    also from a `false`, `""`, or empty list child, adds a node for nothing. */}
			{Children.toArray(children).some((child) => child !== "") && (
				<span data-slot="search-input-actions" className="contents">
					{children}
				</span>
			)}
		</InputControl>
	);
};

/**
 * Whether the field has text that the user may clear: the same states that hide the clear button.
 */
function isClearable(input: HTMLInputElement): boolean {
	return (
		input.value !== "" && !input.readOnly && !input.matches(':disabled, [aria-disabled="true"]')
	);
}

/**
 * Empties the field and fires `input`, so React calls `onChange` with `""` on a controlled or
 * an uncontrolled field.
 */
function clearValue(input: HTMLInputElement) {
	// Why the instance's setter first: it tells React's value tracker the current text. A form
	// reset restores the text without the tracker, which would still hold `""` from a past clear
	// and drop this one.
	const { value } = input;
	input.value = value;
	// Why the prototype's setter: it skips the tracker, so React reads the event as a change.
	Reflect.set(HTMLInputElement.prototype, "value", "", input);
	// Why composed: a native `input` event crosses a shadow root, so a listener outside one hears it.
	input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
}

export { SearchInput };
export type { SearchInputProps };
