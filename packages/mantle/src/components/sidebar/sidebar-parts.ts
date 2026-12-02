/**
 * The parts of the `Sidebar` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Root,
	Nav,
	Trigger,
	Group,
	GroupLabel,
	List,
	ItemButton,
	Disclosure,
	DisclosureTrigger,
	DisclosureList,
	SidebarTooltip as Tooltip,
} from "./sidebar.js";
export {
	//,
	Header,
	Body,
	Footer,
	Item,
	SearchTrigger,
	SwitcherTrigger,
	SidebarSeparator as Separator,
} from "./presentation.js";
