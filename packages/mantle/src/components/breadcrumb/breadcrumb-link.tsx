"use client";

// Why a client module with no hooks: with `asChild`, `Slot` composes the router link's props,
// such as a `className` function that reads `isActive`. A server part would wrap that client
// function in a new one, which Flight cannot send to the router link.

import type { ComponentProps } from "react";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

/**
 * A link to an ancestor page in the hierarchy. Renders an `<a>` by default.
 * The component is router-agnostic: use `asChild` to compose the styling
 * onto your app router's link (e.g. react-router's `<Link>`) so client-side
 * navigation kicks in.
 *
 * @see https://mantle.ngrok.com/components/navigation/breadcrumb
 *
 * @example
 * ```tsx
 * <Breadcrumb.Item>
 * 	<Breadcrumb.Link asChild>
 * 		<Link to={href("/endpoints")}>Endpoints</Link>
 * 	</Breadcrumb.Link>
 * </Breadcrumb.Item>
 * ```
 */
const Link = ({
	asChild,
	children,
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: ComponentProps<"a"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "a";

	return (
		<Comp
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "breadcrumb-link")}
			className={cx("hover:text-strong transition-colors", className)}
			{...props}
		>
			{children}
		</Comp>
	);
};

export {
	//,
	Link,
};
