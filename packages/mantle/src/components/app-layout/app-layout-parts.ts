/**
 * The parts of the `AppLayout` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Root,
	Notice,
	Workspace,
	Header,
	HeaderStart,
	HeaderContent,
	HeaderActions,
	Body,
	SidePanelBody,
	SidePanelFooter,
} from "./presentation.js";
export {
	//,
	Content,
	SidePanelRoot,
	SidePanel,
	SidePanelTrigger,
	SidePanelHeader,
	SharedPart,
} from "./app-layout.js";
