/**
 * The parts of the `Sandbar` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Root,
	Message,
	SaveButton,
} from "./sandbar.js";
export {
	//,
	Actions,
	DiscardButton,
} from "./presentation.js";
