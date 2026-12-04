/**
 * The parts of the `PromptInput` namespace. `index.ts` imports them as one
 * module namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Root,
	PromptInputTextArea as TextArea,
	AttachButton,
	Dictate,
	Submit,
} from "./prompt-input.js";
export {
	//,
	Footer,
} from "./presentation.js";
