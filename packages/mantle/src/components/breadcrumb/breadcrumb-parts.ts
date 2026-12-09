/**
 * The parts of the `Breadcrumb` namespace. `index.ts` imports them as one module
 * namespace, so a bundler keeps only the parts a consumer reads.
 */

export {
	//,
	Root,
	Item,
	Link,
	Label,
	Page,
	Separator,
} from "./breadcrumb.js";

export {
	//,
	BreadcrumbSkeleton as Skeleton,
} from "./breadcrumb-skeleton.js";

export {
	//,
	List,
} from "./breadcrumb-list.js";
