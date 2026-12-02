/**
 * The parts of the `Attachment` namespace. `index.ts` imports them as one
 * module namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Preview,
	Name,
	Remove,
} from "./attachment.js";
export {
	//,
	List,
	Root,
	Size,
} from "./presentation.js";
