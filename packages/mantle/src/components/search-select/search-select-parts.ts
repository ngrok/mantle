/**
 * The parts of the `SearchSelect` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Root,
	Trigger,
	Input,
	Clear,
	Content,
	Item,
	Group,
	GroupLabel,
	SearchSelectSeparatorComponent as Separator,
	Empty,
} from "./search-select.js";
