import type { ReactNode } from "react";
import { Children, Fragment, isValidElement } from "react";

/**
 * True when `children` holds something to render: not `null`, `undefined`, a
 * boolean, or text of only whitespace, which HTML collapses, in any array or
 * fragment. A component child counts, because only its render shows whether it
 * is empty.
 */
export function hasChildren(children: ReactNode): boolean {
	return Children.toArray(children).some((child) =>
		isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
			? hasChildren(child.props.children)
			: typeof child !== "string" || child.trim() !== "",
	);
}
