/**
 * The parts of the `Alert` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	DismissIconButton,
	Icon,
} from "./alert.js";
export {
	//,
	Root,
	Content,
	Title,
	Description,
	ExpandButton,
} from "./presentation.js";
