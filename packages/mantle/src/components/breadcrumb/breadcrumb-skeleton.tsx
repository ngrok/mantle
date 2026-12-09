"use client";

// Why a client module with no hooks: Flight sends a server part as the element it renders, so a
// server `Skeleton` and a server `Item` would both arrive as a bare `<li>`, and React would reuse
// one node when the crumb loads. On a translated page that update throws `NotFoundError`. As a
// client part, `Skeleton` keeps its own type, so React replaces the `<li>` (COMPONENT_SPEC.md §3.1).

import type { ComponentProps } from "react";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Skeleton } from "../skeleton/skeleton.js";

/**
 * The props for `Breadcrumb.Skeleton`. `children` is omitted on purpose: the
 * part owns its placeholder content.
 */
type BreadcrumbSkeletonProps = Omit<ComponentProps<"li">, "children"> & {
	/**
	 * The screen-reader status announcement while the crumb loads. Set it for
	 * localization.
	 *
	 * @default "Loading breadcrumbs…"
	 */
	label?: string;
};

/**
 * A placeholder crumb for a label that is still loading. Renders one `<li>`
 * as a crumb-sized pulsing bar carrying a screen-reader-only `role="status"`
 * announcement. The bar is `w-24` by default. Pass a `w-*` utility for your
 * best-guess width, so the row's shape holds when the real crumb replaces it.
 * One skeleton usually stands in for a whole pending segment; compose several
 * with `Breadcrumb.Separator` when the segment's shape matters.
 *
 * @see https://mantle.ngrok.com/components/navigation/breadcrumb#breadcrumbskeleton
 *
 * @example
 * ```tsx
 * <Breadcrumb.Root>
 * 	<Breadcrumb.List>
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Link href="/apps">Apps</Breadcrumb.Link>
 * 		</Breadcrumb.Item>
 * 		<Breadcrumb.Separator />
 * 		<Breadcrumb.Skeleton className="w-40" />
 * 	</Breadcrumb.List>
 * </Breadcrumb.Root>
 * ```
 */
// Why no asChild: the part's whole value is the placeholder bar it renders;
// a swapped element would discard the announcer wired inside it.
const BreadcrumbSkeleton = ({
	className,
	"data-slot": dataSlot,
	label = "Loading breadcrumbs…",
	ref,
	...props
}: BreadcrumbSkeletonProps & WithDataSlot) => (
	// Why aria-hidden={false}: `Skeleton` hides itself by default, and the
	// `role="status"` announcer lives inside this bar.
	<Skeleton asChild aria-hidden={false}>
		<li
			ref={ref}
			data-slot={joinDataSlot(dataSlot, "breadcrumb-skeleton")}
			className={cx("w-24 shrink-0", className)}
			{...props}
		>
			<span role="status" className="sr-only">
				{label}
			</span>
		</li>
	</Skeleton>
);

export {
	//,
	BreadcrumbSkeleton,
};
