/**
 * Re-exports for the Input component family.
 *
 * @see https://mantle.ngrok.com/components/forms/input
 * @see https://mantle.ngrok.com/components/forms/password-input
 * @see https://mantle.ngrok.com/components/forms/search-input
 * @see https://mantle.ngrok.com/components/forms/number-input
 */

export {
	//,
	Input,
	InputCapture,
} from "./input.js";
export { NumberInput } from "./number-input.js";
export { PasswordInput } from "./password-input.js";
export { SearchInput } from "./search-input.js";
export { isInput } from "./is-input.js";
export { passwordManagerIgnoreProps } from "./password-manager-ignore.js";

export type {
	//,
	InputProps,
	InputCaptureProps,
} from "./input.js";
export type {
	//,
	AutoComplete,
	InputType,
	Validation,
	WithAutoComplete,
	WithInputType,
	WithValidation,
} from "./types.js";
export type { NumberInputProps } from "./number-input.js";
export type { PasswordInputProps } from "./password-input.js";
export type { SearchInputProps } from "./search-input.js";
