/**
 * The parts of the `Alert` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Root,
	DismissIconButton,
	Icon,
} from "./alert.js";
export {
	//,
	Content,
	Title,
	Description,
	ExpandButton,
} from "./presentation.js";
