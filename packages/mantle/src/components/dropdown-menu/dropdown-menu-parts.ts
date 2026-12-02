/**
 * The parts of the `DropdownMenu` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Root,
	CheckboxItem,
	Content,
	Item,
	RadioGroup,
	RadioItem,
	Sub,
	SubContent,
	SubTrigger,
	Trigger,
} from "./dropdown-menu.js";
export {
	//,
	Group,
	Label,
	DropdownSeparator as Separator,
	Shortcut,
} from "./presentation.js";
