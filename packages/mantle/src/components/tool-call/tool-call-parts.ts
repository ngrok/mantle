/**
 * The parts of the `ToolCall` namespace. `index.ts` imports them as one
 * module namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Root,
	Trigger,
	Content,
} from "./tool-call.js";
export {
	//,
	Name,
} from "./presentation.js";
