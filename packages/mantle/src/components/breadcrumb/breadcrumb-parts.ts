/**
 * The parts of the `Breadcrumb` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	List,
	Link,
	Label,
	Page,
} from "./breadcrumb.js";
export {
	//,
	Root,
	Item,
	Separator,
	BreadcrumbSkeleton as Skeleton,
} from "./presentation.js";
