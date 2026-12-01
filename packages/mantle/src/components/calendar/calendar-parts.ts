/**
 * The parts of the `Calendar` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Root,
	Header,
	Prev,
	Title,
	Next,
	Grid,
	Day,
} from "./calendar.js";
