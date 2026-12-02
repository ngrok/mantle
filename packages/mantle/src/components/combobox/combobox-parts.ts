/**
 * The parts of the `Combobox` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Root,
	Content,
	ContentFooter,
	Group,
	GroupLabel,
	Input,
	Item,
	ItemValue,
} from "./combobox.js";
export {
	//,
	ComboboxSeparatorComponent as Separator,
} from "./presentation.js";
