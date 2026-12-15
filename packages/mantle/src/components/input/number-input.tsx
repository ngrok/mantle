"use client";

import type { ComponentProps } from "react";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import type { WithValidation } from "../field/validation.js";
import { InputCapture, InputControl } from "./input.js";
import type { WithAutoComplete } from "./types.js";

/**
 * The props for the `NumberInput` component.
 */
type NumberInputProps = Omit<
	ComponentProps<"input">,
	"autoComplete" | "children" | "defaultValue" | "type" | "value"
> &
	WithAutoComplete &
	WithValidation &
	WithDataSlot & {
		/**
		 * Called with the new value on each change the browser reports: a number, or `null`
		 * when the field becomes empty or holds text that is not a number yet, such as `1e`.
		 * Text typed into an empty field that is not a number yet, such as `-`, changes no
		 * value, so it reports nothing.
		 */
		onValueChange?: (value: number | null) => void;
	} & (
		| {
				/**
				 * The controlled value. `null` shows an empty field. When omitted, the field is
				 * uncontrolled.
				 */
				value?: number | null;
				defaultValue?: never;
		  }
		| {
				value?: undefined;
				/**
				 * The value the field starts with when it is uncontrolled.
				 */
				defaultValue?: number | null;
		  }
	);

/**
 * A field for a number. Renders a native `<input type="number">`, so the
 * browser owns the stepper buttons, Arrow Up and Arrow Down, the numeric
 * keyboard on a touch device, and the `min`, `max`, and `step` validation.
 *
 * The value is a `number`, or `null` for an empty field, not the string a
 * native input reports. `onValueChange` gets the parsed value. The native
 * `onChange` still fires with the event.
 *
 * | Data Attribute | Value | Description |
 * | --- | --- | --- |
 * | `data-slot` | `"number-input input"` | The chrome around the input, joined ahead of `Input`'s own slot. |
 * | `data-slot` | `"input-capture"` | The `<input>` element. |
 * | `data-disabled` | present when disabled | On the chrome. Style with `data-disabled:`. |
 * | `data-validation` | `"error"` \| `"success"` \| `"warning"` | On the chrome and the `<input>`. Omitted when unset. |
 *
 * @useWhen Accept a number that the user types or steps, such as a count, a port, or a limit.
 *
 * @siblings
 * - `Input`: the value is text made of digits, such as a phone number, a postal code, or an ID.
 * - `Slider`: the user picks a value in a range by dragging.
 * - `OtpInput`: the value is a one-time passcode.
 *
 * @do Import `NumberInput` from `@ngrok/mantle/input`.
 * @do Read the value with `onValueChange`, which gets a `number`, or `null` for an empty field.
 * Keep `null` in your state, so an empty field does not turn into `0`.
 * @do Set `min`, `max`, and `step`. The steppers, the arrow keys, and the native validation follow them.
 * @dont Parse `event.target.value` with `Number.parseInt` or `Number`, as a native
 * `<input type="number">` teaches. An empty field parses to `NaN` or `0`. Use `onValueChange`.
 * @dont Use `NumberInput` for digits that are not a quantity, such as a phone number, a postal
 * code, or a card number. Use `Input` with `inputMode="numeric"`: a stepper or a lost leading
 * zero is wrong there.
 *
 * @see https://mantle.ngrok.com/components/forms/number-input
 *
 * @example
 * ```tsx
 * import { NumberInput } from "@ngrok/mantle/input";
 *
 * <NumberInput
 *   aria-label="Replicas"
 *   min={1}
 *   max={10}
 *   value={replicas}
 *   onValueChange={setReplicas}
 * />
 * ```
 */
// Why no asChild: the part owns a native `<input type="number">`, which `valueAsNumber` reads,
// and `Input`'s chrome, as `Input` does.
const NumberInput = ({
	"data-slot": dataSlot,
	defaultValue,
	onChange,
	onValueChange,
	style,
	value,
	...props
}: NumberInputProps) => (
	<InputControl
		data-slot={joinDataSlot(dataSlot, "number-input")}
		defaultValue={defaultValue ?? undefined}
		// Why pass `onChange` through without `onValueChange`: a wrapper would hide React's
		// warning for a controlled field with no handler.
		onChange={
			onValueChange == null
				? onChange
				: (event) => {
						onChange?.(event);
						if (event.defaultPrevented) {
							return;
						}
						onValueChange(parseNumberValue(event.currentTarget.valueAsNumber));
					}
		}
		// Why `?? ""`: `null` must keep the field controlled and empty. Only an omitted `value`
		// leaves it uncontrolled.
		value={value === undefined ? undefined : (value ?? "")}
		style={style}
		{...props}
		// Why after the spread: an object wider than the props type can still carry `type`.
		type="number"
	>
		{/* Why `style` here too: a self-closing `Input` styled both the chrome and the
		    `<input>`, so a migrated `textAlign` keeps working. */}
		<InputCapture style={style} />
	</InputControl>
);

/**
 * The value of a number field: `null` when the browser reports `NaN`, which it
 * does for an empty field and for text that is not a number yet.
 *
 * @example
 * parseNumberValue(Number.NaN); // => null
 * parseNumberValue(4); // => 4
 */
function parseNumberValue(valueAsNumber: number): number | null {
	return Number.isNaN(valueAsNumber) ? null : valueAsNumber;
}

export { NumberInput };
export type { NumberInputProps };
