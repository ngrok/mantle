/**
 * The parts of the `Alert` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Root,
	Content,
	ExpandButton,
	Description,
	Icon,
	Title,
} from "./alert.js";

export {
	//,
	DismissIconButton,
} from "./alert-dismiss-icon-button.js";
