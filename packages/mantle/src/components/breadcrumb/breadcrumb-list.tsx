"use client";

import type { ComponentProps } from "react";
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
 * @returns The end offset the trail counts as pinned from now on, or
 *   `previousEnd` when a focused crumb held the pin back.
 *
 * @example
 * pinnedEnds.set(list, pinTrailToEnd(list, pinnedEnds.get(list)));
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

	// Why: a caller that restores the reader's offset before the first pin, such as
	// on a history return, keeps that offset.
	if (previousEnd === undefined && element.scrollLeft !== 0) {
		return end;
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
 * The end offset each trail last pinned at. Why a map on the node: a consumer
 * that passes a new callback ref on each render attaches this ref again, and the
 * reader's own scroll must survive that.
 */
const pinnedEnds = new WeakMap<Element, number | undefined>();

/**
 * A ref callback that keeps a trail's end in view. It pins the trail after the
 * browser lays out the row and before paint, when one of these changes:
 *
 * - the size of the row or of a crumb
 * - the crumbs, their text, or a `class` or `style` in the trail
 * - focus, when it leaves the trail
 *
 * A commit that changes none of them reads no layout. The cleanup stops the
 * observers, so a list node that React replaces gets its own.
 *
 * @example
 * ```tsx
 * const composedRef = useComposedRefs(ref, followTrailEnd);
 * return <ol ref={composedRef}>{children}</ol>;
 * ```
 */
const followTrailEnd = (element: HTMLElement | null): (() => void) | undefined => {
	// Why the check: jsdom has no ResizeObserver, and a throw here would break the
	// whole header in a consumer's test. The trail then stays at its start.
	if (element == null || typeof ResizeObserver === "undefined") {
		return undefined;
	}
	const resizes = new ResizeObserver(() => {
		pinnedEnds.set(element, pinTrailToEnd(element, pinnedEnds.get(element)));
	});
	// Why observe again from scratch: each new observation reports once, after
	// layout. A new crumb has no observation yet, and a removed one must not stay
	// observed, which would keep its node alive.
	const observeTrail = () => {
		resizes.disconnect();
		resizes.observe(element);
		// Why the border box: a crumb's padding moves the end, and the content box
		// does not report it.
		for (const crumb of element.children) {
			resizes.observe(crumb, { box: "border-box" });
		}
	};
	// Why the subtree, text, `class`, and `style`: a wider gap, or a label in an
	// item with no box of its own, moves the end with no box that resizes.
	const mutations = new MutationObserver(observeTrail);
	mutations.observe(element, {
		childList: true,
		subtree: true,
		characterData: true,
		attributeFilter: ["class", "style"],
	});
	// Why: a focused crumb holds back a pin, and the trail owes that pin once
	// focus leaves.
	const onFocusOut = (event: FocusEvent) => {
		if (!(event.relatedTarget instanceof Node && element.contains(event.relatedTarget))) {
			observeTrail();
		}
	};
	element.addEventListener("focusout", onFocusOut);
	observeTrail();

	return () => {
		element.removeEventListener("focusout", onFocusOut);
		mutations.disconnect();
		resizes.disconnect();
	};
};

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
	const composedRef = useComposedRefs(ref, followTrailEnd);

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

export {
	//,
	List,
};
