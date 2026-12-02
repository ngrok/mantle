"use client";

import type { ComponentProps, ReactNode } from "react";
import { useEffect, useRef } from "react";
import { useIsomorphicLayoutEffect } from "../../hooks/use-isomorphic-layout-effect.js";
import type { WithAsChild } from "../../types/as-child.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

/**
 * Scrolls a trail to its end, where the current page is, when that end has moved
 * since the last pin. A moved end is the only thing that takes the scroll
 * position away from the reader: their own scroll survives every other commit,
 * resize, and re-measure.
 *
 * @param element - The trail's scroll container.
 * @param previousEnd - The end offset this last pinned at, or `undefined` before
 *   the first pin.
 * @returns The end offset it pinned at, or `previousEnd` when it left the trail
 *   alone.
 *
 * @example
 * pinnedEnd.current = pinTrailToEnd(list, pinnedEnd.current);
 */
function pinTrailToEnd(element: Element, previousEnd: number | undefined) {
	// The end is an offset, not a width, so a row that narrows around unchanged
	// crumbs moves it just as a swapped trail does.
	const end = element.scrollWidth - element.clientWidth;
	// The end sits where it did, so whatever the reader scrolled to still shows
	// them what they scrolled it to show.
	if (end === previousEnd) {
		return previousEnd;
	}

	// A crumb under focus outranks the current page: scrolling now would carry the
	// focus ring out of view, and the reader has no gesture that brings it back.
	if (element.contains(document.activeElement)) {
		return previousEnd;
	}

	element.scrollLeft = end;

	return end;
}

/**
 * The ordered list of crumbs. Renders an `<ol>` (an **ordered** list), because
 * the order of the items is the hierarchy, from the root to the current page.
 * Lays the crumbs out in one row of muted, small text.
 *
 * A trail wider than its container scrolls sideways instead of wrapping to a
 * second row, which a one-row app header has no space for. Its edges carry the
 * same `scroll-fade-x` mask as `Tabs.List`: an edge with crumbs beyond it fades
 * out, and an edge with nothing beyond it stays flush.
 *
 * The trail keeps its end in view, because the end is the current page. It
 * scrolls itself there whenever that end moves: on mount, when a navigation
 * swaps the crumbs, and when the row around it resizes. The rest of the time,
 * it leaves the reader's own scroll position alone, including while a crumb
 * holds focus. Tabbing to a crumb the trail has scrolled past is the browser's own
 * job, and `scroll-padding` the width of the fade zone is what lands that crumb
 * clear of the fade rather than under it.
 *
 * To wrap instead, pass `className="flex-wrap overflow-x-visible"`. The mask
 * needs a scrollport to animate against, so without one it renders fully
 * opaque and the row wraps as it did before.
 *
 * @see https://mantle.ngrok.com/components/navigation/breadcrumb#breadcrumblist
 *
 * @example
 * ```tsx
 * <Breadcrumb.Root>
 * 	<Breadcrumb.List>
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Link href="/">Home</Breadcrumb.Link>
 * 		</Breadcrumb.Item>
 * 		<Breadcrumb.Separator />
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Link href="/endpoints">Endpoints</Breadcrumb.Link>
 * 		</Breadcrumb.Item>
 * 		<Breadcrumb.Separator />
 * 		<Breadcrumb.Item>
 * 			<Breadcrumb.Page>ep_2h8…</Breadcrumb.Page>
 * 		</Breadcrumb.Item>
 * 	</Breadcrumb.List>
 * </Breadcrumb.Root>
 * ```
 */
const List = ({
	asChild,
	children,
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: ComponentProps<"ol"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "ol";
	const scrollRef = useRef<HTMLOListElement>(null);
	const composedRef = useComposedRefs(scrollRef, ref);
	// The end offset the trail last pinned at, which is what tells a commit that
	// swapped the crumbs apart from one that changed nothing about them.
	const pinnedEnd = useRef<number | undefined>(undefined);

	// A navigation swaps the crumbs without touching the row's own size, so only a
	// fresh measurement after the commit can see the end move.
	useIsomorphicLayoutEffect(() => {
		const element = scrollRef.current;
		if (element != null) {
			pinnedEnd.current = pinTrailToEnd(element, pinnedEnd.current);
		}
	});

	useEffect(() => {
		const element = scrollRef.current;
		if (element == null) {
			return;
		}

		// Why an observer: a window drag, a sidebar collapse, or a zoom change moves
		// the end with no render to hang a measurement off, and a narrower row moves
		// the end further away. That leaves the current page off to the right, out
		// of view, until something else re-renders.
		const observer = new ResizeObserver(() => {
			pinnedEnd.current = pinTrailToEnd(element, pinnedEnd.current);
		});
		observer.observe(element);

		return () => {
			observer.disconnect();
		};
	}, []);

	return (
		<Comp
			ref={composedRef}
			data-slot={joinDataSlot(dataSlot, "breadcrumb-list")}
			className={cx(
				"text-muted flex items-center gap-1.5 text-sm",
				// The trail scrolls rather than wraps, masked at both edges like
				// Tabs.List. min-w-0 is what lets the row shrink (and so scroll)
				// when the list is itself a flex item.
				"scroll-fade-x min-w-0 overflow-x-auto overscroll-x-none",
				// overflow-x-auto promotes overflow-y to auto, and the mask paints
				// nothing outside the border box, so a focused crumb's ring needs room
				// reserved inside the scrollport; the negative margin gives that room
				// back to the surrounding layout. Same trade as CodeBlock.TabList.
				"-m-1 p-1",
				// The mask fades 40px at each edge, and the browser scrolls a crumb it
				// tabs to only as far as the scroll padding asks for. 40px matches the
				// two, so a focused crumb lands clear of the fade instead of under it.
				"scroll-px-10",
				className,
			)}
			{...props}
		>
			{children}
		</Comp>
	);
};

/**
 * The props for `Breadcrumb.Separator`. When `asChild` is set, `children` is
 * required: the child element is what gets rendered, so an `asChild` separator
 * without children would clone the default caret icon into the list, which is
 * invalid `<ol>` content. The union makes that misuse a compile error.
 */
type BreadcrumbSeparatorProps = Omit<ComponentProps<"li">, "children"> &
	(
		| {
				asChild: true;
				children: ReactNode;
		  }
		| {
				asChild?: false | undefined;
				children?: ReactNode;
		  }
	);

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

export {
	//,
	List,
};

export type {
	//,
	BreadcrumbSeparatorProps,
	BreadcrumbSkeletonProps,
};
