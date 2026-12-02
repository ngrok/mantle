/**
 * The parts of the `Field` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Item,
	Control,
	FieldLabel as Label,
	Help,
	Description,
	FieldErrors as Errors,
	FieldErrorList as ErrorList,
	FieldErrorItem as ErrorItem,
} from "./field.js";
export {
	//,
	Group,
	FieldSet as Set,
	Legend,
	LabelText,
	LabelRow,
	HelpTrigger,
	HelpContent,
	Optional,
} from "./presentation.js";
