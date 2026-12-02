/**
 * The parts of the `OtpInput` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Root,
	OtpInputSlotImpl as Slot,
} from "./otp-input.js";
export {
	//,
	Group,
	Separator,
} from "./presentation.js";
