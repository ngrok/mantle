/**
 * The parts of the `Table` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Body,
	Caption,
	Cell,
	Element,
	Foot,
	Head,
	Header,
	Row,
} from "./table.js";

export {
	//,
	Root,
} from "./table-root.js";
