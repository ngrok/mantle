/**
 * The parts of the `HeadlessCalendar` namespace. `index.ts` imports them as one
 * module namespace, so a bundler keeps only the parts a consumer reads.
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
} from "./headless-calendar.js";
