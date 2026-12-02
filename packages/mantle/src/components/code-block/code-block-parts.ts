/**
 * The parts of the `CodeBlock` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Root,
	Code,
	CopyButton,
	ExpanderButton,
	CodeBlockIconComponent as Icon,
	TabContent,
	TabList,
	TabTrigger,
} from "./code-block.js";
export {
	//,
	Body,
	Header,
	Title,
} from "./presentation.js";
