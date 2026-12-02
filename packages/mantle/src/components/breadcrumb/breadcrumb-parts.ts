/**
 * The parts of the `Breadcrumb` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	List,
} from "./breadcrumb.js";
export {
	//,
	Root,
	Item,
	Link,
	Label,
	Page,
	Separator,
	BreadcrumbSkeleton as Skeleton,
} from "./presentation.js";
