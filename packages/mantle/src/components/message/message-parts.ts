/**
 * The parts of the `Message` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Root,
	Content,
	Pending,
} from "./message.js";
export {
	//,
	Actions,
} from "./presentation.js";
