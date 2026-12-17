/**
 * Re-exports for the OtpInput component.
 *
 * @see https://mantle.ngrok.com/components/forms/otp-input
 */

import * as OtpInputParts from "./otp-input-parts.js";

export {
	//,
	REGEXP_ONLY_CHARS,
	REGEXP_ONLY_DIGITS,
	REGEXP_ONLY_DIGITS_AND_CHARS,
} from "./patterns.js";

/**
 * Compound component for capturing one-time passcodes (OTP). Combines a
 * single hidden input (handling paste, autofill, and IME) with a row of
 * styled character slots.
 *
 * @useWhen Enter a one-time passcode, such as a two-factor code, with one box for each character.
 *
 * @siblings
 * - `Input`: the value is free-form text.
 * - `PasswordInput`: the value is a password or another long-lived secret.
 *
 * @do Set `maxLength` on `OtpInput.Root`, from 1 to 8, and render one `OtpInput.Slot` for each
 * character, with `index` from `0` to `maxLength - 1`.
 * @dont Render more than one `OtpInput.Separator`, or add classes that size the slots. The slots
 * shrink to fit the width, and eight slots with one separator fit a card on a 320px screen.
 * @do Pass `pattern={REGEXP_ONLY_DIGITS}` for a numeric code. Without `pattern`, the input
 * takes any character, and `inputMode="numeric"` only picks the keyboard.
 * @do Read the code with `onChange`, which receives the string. `onComplete` runs only when the
 * value grows to `maxLength`, so a replaced digit in a full code fires `onChange` alone.
 * `OtpInput.Root` has no `onValueChange`.
 * @dont Render one `Input` for each character, as Chakra UI's `PinInput` does. `OtpInput.Root`
 * renders one native `<input>` that takes the paste, the SMS fill, and the password manager fill.
 * @dont Add the ignore attribute of a password manager, such as `data-1p-ignore`, to hide its
 * badge. It also stops the manager from filling the code. Keep the default
 * `pushPasswordManagerStrategy`, which moves the badge past the last slot when the gutter fits.
 * @dont Look for a `length` prop, as Ant Design's `Input.OTP` teaches. Set `maxLength`.
 *
 * @see https://mantle.ngrok.com/components/forms/otp-input
 *
 * @example
 * Composition:
 * ```
 * OtpInput.Root
 * ├── OtpInput.Group
 * │   └── OtpInput.Slot
 * ├── OtpInput.Separator
 * └── OtpInput.Group
 *     └── OtpInput.Slot
 * ```
 *
 * @example
 * ```tsx
 * <OtpInput.Root maxLength={6}>
 *   <OtpInput.Group>
 *     <OtpInput.Slot index={0} />
 *     <OtpInput.Slot index={1} />
 *     <OtpInput.Slot index={2} />
 *   </OtpInput.Group>
 *   <OtpInput.Separator />
 *   <OtpInput.Group>
 *     <OtpInput.Slot index={3} />
 *     <OtpInput.Slot index={4} />
 *     <OtpInput.Slot index={5} />
 *   </OtpInput.Group>
 * </OtpInput.Root>
 * ```
 */
const OtpInput = OtpInputParts;

export {
	//,
	OtpInput,
};
