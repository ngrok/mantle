"use client";

import { CaretDownBoldIcon } from "@ngrok/mantle-icons/CaretDownBold";
import { type ComponentProps, createContext, useCallback, useContext, useId, useRef } from "react";
import invariant from "tiny-invariant";
import {
	connectDisclosureNav,
	fitDisclosureNavPanel,
	observeDisclosureNavPanel,
} from "../../behaviors/disclosure-nav.js";
import { useIsomorphicLayoutEffect } from "../../hooks/use-isomorphic-layout-effect.js";
import type { WithAsChild } from "../../types/as-child.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { hiddenUntilFoundProps } from "../../utils/reveal-on-find.js";
import { Slot } from "../slot/index.js";

/** The id of the item's panel, which joins its trigger to it. */
const ItemContext = createContext<string | null>(null);

/** The panels that mounted once, so a ref that attaches again skips the first-mount check. */
const mountedPanels = new WeakSet<HTMLElement>();

function useContentId(part: string): string {
	const contentId = useContext(ItemContext);
	invariant(
		contentId != null,
		`DisclosureNav.${part} must be rendered inside a DisclosureNav.Item.`,
	);
	return contentId;
}

/**
 * Connects the behavior on mount and disconnects it on unmount. A module
 * function, so React attaches it once for each mount of the nav.
 */
const connect = (nav: HTMLElement | null) => (nav == null ? undefined : connectDisclosureNav(nav));

/** The name of the landmark: a label, or the id of an element that labels it. */
type LandmarkName =
	| {
			/** The name of the landmark, such as `"Main"`. A page with two `<nav>` landmarks tells them apart by name. */
			"aria-label": string;
			"aria-labelledby"?: never;
	  }
	| {
			"aria-label"?: never;
			/** The id of the element that names the landmark. */
			"aria-labelledby": string;
	  };

type RootProps = Omit<ComponentProps<"nav">, "aria-label" | "aria-labelledby"> &
	LandmarkName &
	WithAsChild &
	WithDataSlot;

/**
 * The navigation landmark. Renders a `<nav>` that owns the open panel: only
 * one panel is open at a time, and the open state lives on the DOM, so a
 * panel opens with no React render. Name it with `aria-label` or
 * `aria-labelledby`.
 *
 * | Data Attribute  | Value                         | Description                                                                         |
 * | --------------- | ----------------------------- | ----------------------------------------------------------------------------------- |
 * | `data-slot`     | `"disclosure-nav"`            | Always present.                                                                     |
 * | `data-open`     | present while a panel is open | Presence-only. Style with `group-data-open/disclosure-nav:`.                        |
 * | `data-closing`  | present during the exit fade  | Presence-only. The last panel fades out for 150ms after it closes.                  |
 * | `data-viewport` | present with a viewport       | Presence-only. Set after hydration and on each open when a `DisclosureNav.Viewport` is in the nav.  |
 *
 * @see https://mantle.ngrok.com/components/navigation/disclosure-nav#disclosurenavroot
 *
 * @example
 * ```tsx
 * <DisclosureNav.Root aria-label="Main">
 * 	<DisclosureNav.List>
 * 		<DisclosureNav.Item>
 * 			<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
 * 			<DisclosureNav.Content>
 * 				<DisclosureNav.List>
 * 					<DisclosureNav.Item>
 * 						<DisclosureNav.Link href="/gateway">API Gateway</DisclosureNav.Link>
 * 					</DisclosureNav.Item>
 * 				</DisclosureNav.List>
 * 			</DisclosureNav.Content>
 * 		</DisclosureNav.Item>
 * 		<DisclosureNav.Item>
 * 			<DisclosureNav.Link href="/pricing" current>
 * 				Pricing
 * 			</DisclosureNav.Link>
 * 		</DisclosureNav.Item>
 * 	</DisclosureNav.List>
 * 	<DisclosureNav.Viewport />
 * </DisclosureNav.Root>
 * ```
 */
const Root = ({ asChild, className, "data-slot": dataSlot, ref, ...props }: RootProps) => {
	const Comp = asChild ? Slot : "nav";
	const composedRef = useComposedRefs<HTMLElement>(connect, ref);

	return (
		<Comp
			ref={composedRef}
			data-slot={joinDataSlot(dataSlot, "disclosure-nav")}
			className={cx(
				"group/disclosure-nav relative [anchor-scope:--disclosure-nav-content]",
				className,
			)}
			{...props}
		/>
	);
};

/**
 * One entry of a `DisclosureNav.List`. Renders an `<li>`. An item holds a
 * `DisclosureNav.Link`, a `DisclosureNav.Trigger` and its `DisclosureNav.Content`,
 * or a link, then a trigger, then its content. Its panel opens under it.
 *
 * @see https://mantle.ngrok.com/components/navigation/disclosure-nav#disclosurenavitem
 *
 * @example
 * ```tsx
 * <DisclosureNav.Root aria-label="Main">
 * 	<DisclosureNav.List>
 * 		<DisclosureNav.Item>
 * 			<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
 * 			<DisclosureNav.Content>
 * 				<DisclosureNav.List>
 * 					<DisclosureNav.Item>
 * 						<DisclosureNav.Link href="/gateway">API Gateway</DisclosureNav.Link>
 * 					</DisclosureNav.Item>
 * 				</DisclosureNav.List>
 * 			</DisclosureNav.Content>
 * 		</DisclosureNav.Item>
 * 		<DisclosureNav.Item>
 * 			<DisclosureNav.Link href="/pricing" current>
 * 				Pricing
 * 			</DisclosureNav.Link>
 * 		</DisclosureNav.Item>
 * 	</DisclosureNav.List>
 * 	<DisclosureNav.Viewport />
 * </DisclosureNav.Root>
 * ```
 */
const Item = ({
	asChild,
	className,
	"data-slot": dataSlot,
	...props
}: ComponentProps<"li"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "li";
	const contentId = useId();

	return (
		<ItemContext value={contentId}>
			<Comp
				data-slot={joinDataSlot(dataSlot, "disclosure-nav-item")}
				className={cx("relative flex flex-wrap items-center", className)}
				{...props}
			/>
		</ItemContext>
	);
};

/** A trigger with a visible label, or one that shows only its caret and needs `aria-label`. */
type TriggerLabel =
	| {
			/** The visible label, such as `"Products"`. */
			children: ComponentProps<"button">["children"];
	  }
	| {
			children?: never;
			/** The name of a trigger that shows only its caret, such as `"More endpoint pages"`. */
			"aria-label": string;
	  };

type TriggerProps = Omit<ComponentProps<"button">, "children" | "aria-label"> &
	TriggerLabel &
	WithAsChild &
	WithDataSlot;

/**
 * The disclosure button of an item. Renders a `<button>` with
 * `aria-expanded` and `aria-controls`, and a caret that turns over while its
 * panel is open. A press, `Enter`, or `Space` toggles the panel, and a mouse
 * that rests on it opens the panel. Without `children`, it shows only the
 * caret beside a `DisclosureNav.Link`, and `aria-label` names it.
 *
 * | Data Attribute  | Value                              | Description                                                                 |
 * | --------------- | ---------------------------------- | --------------------------------------------------------------------------- |
 * | `data-slot`     | `"disclosure-nav-trigger"`         | On the button.                                                              |
 * | `data-slot`     | `"disclosure-nav-trigger-label"`   | On the `display: contents` `<span>` that wraps `children`. Absent without `children` and under `asChild`. |
 * | `data-slot`     | `"disclosure-nav-trigger-caret"`   | On the caret icon. Absent under `asChild`.                                  |
 * | `aria-expanded` | `"true"` \| `"false"`              | Whether its panel shows. Style with `aria-expanded:`.                       |
 *
 * @see https://mantle.ngrok.com/components/navigation/disclosure-nav#disclosurenavtrigger
 *
 * @example
 * ```tsx
 * <DisclosureNav.Root aria-label="Main">
 * 	<DisclosureNav.List>
 * 		<DisclosureNav.Item>
 * 			<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
 * 			<DisclosureNav.Content>
 * 				<DisclosureNav.List>
 * 					<DisclosureNav.Item>
 * 						<DisclosureNav.Link href="/gateway">API Gateway</DisclosureNav.Link>
 * 					</DisclosureNav.Item>
 * 				</DisclosureNav.List>
 * 			</DisclosureNav.Content>
 * 		</DisclosureNav.Item>
 * 		<DisclosureNav.Item>
 * 			<DisclosureNav.Link href="/pricing" current>
 * 				Pricing
 * 			</DisclosureNav.Link>
 * 		</DisclosureNav.Item>
 * 	</DisclosureNav.List>
 * 	<DisclosureNav.Viewport />
 * </DisclosureNav.Root>
 * ```
 */
const Trigger = ({
	asChild,
	children,
	className,
	"data-slot": dataSlot,
	...props
}: TriggerProps) => {
	const contentId = useContentId("Trigger");
	// Why `??` and not a `type` before the spread: a `type: undefined` in `props`
	// would drop the default, and a typeless button in a form submits it.
	const type = props.type ?? "button";
	const triggerProps = {
		"aria-expanded": false,
		"aria-controls": contentId,
		"data-slot": joinDataSlot(dataSlot, "disclosure-nav-trigger"),
		className: cx(
			"text-body hover:text-strong aria-expanded:text-strong focus-visible:focus-ring inline-flex cursor-pointer items-center gap-1 rounded-md px-3 py-2 text-sm font-medium outline-none",
			children == null ? "px-1.5" : "grow justify-between",
			className,
		),
		...props,
		type,
	};

	if (asChild) {
		// Why `type` also under `asChild`: a slotted `<button>` in a form would submit it.
		return <Slot {...triggerProps}>{children}</Slot>;
	}

	return (
		// oxlint-disable-next-line react/button-has-type -- `type` falls back to "button".
		<button {...triggerProps} type={type}>
			{children != null && (
				<span data-slot="disclosure-nav-trigger-label" className="contents">
					{children}
				</span>
			)}
			{/* Why a <span> turns and not the <svg>: Chromium runs a transform transition on an <svg> on the main thread, with a layout each frame. */}
			<span
				aria-hidden
				data-slot="disclosure-nav-trigger-caret"
				className="ease-out-strong inline-flex size-3 shrink-0 motion-safe:transition-transform motion-safe:duration-200 [[aria-expanded=true]>&]:rotate-180"
			>
				<CaretDownBoldIcon className="size-full" />
			</span>
		</button>
	);
};

/**
 * The panel of an item: the links its trigger shows and hides. Renders a
 * `<div>` right after its `DisclosureNav.Trigger`, so the links follow the
 * trigger in the Tab order and in the server HTML. Lay out a mega menu inside
 * it with your own columns, headings, and `DisclosureNav.List`s.
 *
 * | Data Attribute   | Value                            | Description                                                                          |
 * | ---------------- | -------------------------------- | ------------------------------------------------------------------------------------ |
 * | `data-slot`      | `"disclosure-nav-content"`       | Always present.                                                                      |
 * | `hidden`         | `"until-found"`                  | Present while closed, also in the server HTML, so a find in the page opens the panel that holds the match. |
 * | `data-open`      | present while open               | Presence-only. Style with `data-open:`.                                              |
 * | `data-closing`   | present during the exit fade     | Presence-only. The panel fades out for 150ms and is `inert`.                         |
 * | `data-direction` | `"forward"` \| `"backward"`      | Set on each closed panel while another panel is open: the side it slides in from if it opens next. |
 *
 * @see https://mantle.ngrok.com/components/navigation/disclosure-nav#disclosurenavcontent
 *
 * @example
 * ```tsx
 * <DisclosureNav.Root aria-label="Main">
 * 	<DisclosureNav.List>
 * 		<DisclosureNav.Item>
 * 			<DisclosureNav.Trigger>Products</DisclosureNav.Trigger>
 * 			<DisclosureNav.Content>
 * 				<DisclosureNav.List>
 * 					<DisclosureNav.Item>
 * 						<DisclosureNav.Link href="/gateway">API Gateway</DisclosureNav.Link>
 * 					</DisclosureNav.Item>
 * 				</DisclosureNav.List>
 * 			</DisclosureNav.Content>
 * 		</DisclosureNav.Item>
 * 		<DisclosureNav.Item>
 * 			<DisclosureNav.Link href="/pricing" current>
 * 				Pricing
 * 			</DisclosureNav.Link>
 * 		</DisclosureNav.Item>
 * 	</DisclosureNav.List>
 * 	<DisclosureNav.Viewport />
 * </DisclosureNav.Root>
 * ```
 */
type ContentProps = Omit<ComponentProps<"div">, "id"> &
	WithAsChild &
	WithDataSlot & {
		/**
		 * Which edge of its item the panel lines up with: its left edge
		 * (`"start"`), its center (`"center"`), or its right edge (`"end"`). The
		 * same names as `Popover.Content`. A panel that would run past the window
		 * moves back inside it, 8px from the edge, as a `Popover` does. A panel in
		 * the mobile overlay ignores it.
		 * @default "start"
		 */
		align?: "start" | "center" | "end";
	};

const Content = ({
	align = "start",
	asChild,
	children,
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: ContentProps) => {
	const Comp = asChild ? Slot : "div";
	const contentId = useContentId("Content");
	// Why the id on the element too: under `asChild`, the child's own id wins, also through nested slots,
	// and the trigger's `aria-controls` names this one.
	// Why a callback: a new ref on each render runs the consumer's ref and the trigger lookup again.
	const own = useCallback(
		(panel: HTMLDivElement | null) => {
			if (panel == null) {
				return;
			}
			panel.id = contentId;
			// Why: a panel that remounts while its trigger is expanded shows, so the trigger names an open panel.
			const trigger = panel.ownerDocument.querySelector(`[aria-controls="${contentId}"]`);
			if (trigger?.getAttribute("aria-expanded") === "true") {
				panel.removeAttribute("hidden");
				panel.setAttribute("data-open", "");
				// Why: the new element has no shift, and the behavior fits a panel only when it opens.
				fitDisclosureNavPanel(panel);
			} else if (panel.getAttribute("hidden") === "") {
				// Why: the browser render writes a boolean `hidden`, which find in page skips.
				panel.setAttribute("hidden", "until-found");
			} else if (!mountedPanels.has(panel) && !panel.hasAttribute("hidden")) {
				// Why: find in page or a fragment link revealed the panel before
				// hydration. Why only at the first mount: a closing panel also has no
				// `hidden`, and a new composed ref attaches the panel again. Why a microtask: the nav's behavior connects after its
				// children's refs, and its capture listener opens the panel.
				queueMicrotask(() => panel.dispatchEvent(new Event("beforematch")));
			}
			mountedPanels.add(panel);
		},
		[contentId],
	);
	const panelRef = useRef<HTMLDivElement>(null);
	const composedRef = useComposedRefs<HTMLDivElement>(own, panelRef, ref);
	// Why: a new `align` moves an open panel, so its shift must be measured again.
	useIsomorphicLayoutEffect(() => {
		const panel = panelRef.current;
		if (panel?.hasAttribute("data-open") === true) {
			fitDisclosureNavPanel(panel);
		}
	}, [align]);
	useIsomorphicLayoutEffect(() => {
		const panel = panelRef.current;
		return panel == null ? undefined : observeDisclosureNavPanel(panel);
	}, []);

	return (
		<Comp
			// Why `hidden` and not CSS alone: a closed panel stays out of reach also with no stylesheet, and in jsdom.
			// Why `"until-found"` also in the server HTML: find in page reaches a closed panel before hydration.
			// A browser without it hides the panel as `hidden`.
			{...hiddenUntilFoundProps({ hidden: true })}
			data-slot={joinDataSlot(dataSlot, "disclosure-nav-content")}
			className={cx(
				// Why no anchor positioning: the item is the panel's containing block, and an anchor costs a layout pass.
				"absolute top-full z-20 mt-2",
				// Why the shift in `left` and `right`, not a translate: an anchored viewport reads the box without its transforms.
				// The behavior sets `--_disclosure-nav-content-shift` when the panel would run past the window.
				align === "start" && "left-(--_disclosure-nav-content-shift,0px)",
				// Why auto margins in a wide box: each supported browser centers this way.
				align === "center" &&
					"right-[calc(-100vw_-_var(--_disclosure-nav-content-shift,0px))] left-[calc(var(--_disclosure-nav-content-shift,0px)-100vw)] mx-auto w-max",
				align === "end" && "-right-(--_disclosure-nav-content-shift,0px)",
				// In the mobile overlay, the panel opens inline under its trigger.
				"basis-full max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:static max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:mx-0 max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:mt-0 max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:w-full max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:border-transparent max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:bg-transparent max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:shadow-none max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:[--_disclosure-nav-content-py:0px] max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:[--_disclosure-nav-content-ps:--spacing(3)] max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:[--_disclosure-nav-content-pe:0px]",
				// Only a viewport reads the open panel's box, through this anchor.
				"group-data-viewport/disclosure-nav:data-closing:[anchor-name:--disclosure-nav-content] group-data-viewport/disclosure-nav:data-open:[anchor-name:--disclosure-nav-content]",
				"border-popover bg-popover rounded-lg border shadow-md",
				// Why padding through variables: the overlay changes the defaults, and a padding class in `className` replaces them in both places.
				"ps-(--_disclosure-nav-content-ps,--spacing(2)) pe-(--_disclosure-nav-content-pe,--spacing(2)) py-(--_disclosure-nav-content-py,--spacing(2))",
				// Why the support check: without anchor positioning the viewport cannot take the panel's box, so the panel keeps its own surface.
				"supports-[anchor-name:--a]:group-data-viewport/disclosure-nav:border-transparent supports-[anchor-name:--a]:group-data-viewport/disclosure-nav:bg-transparent supports-[anchor-name:--a]:group-data-viewport/disclosure-nav:shadow-none",
				// A closed `hidden="until-found"` panel keeps its box, so the closed state draws nothing. Why no size: a closed box adds no scroll width to the page, also where a transform holds the nav.
				"not-data-open:not-data-closing:size-0! not-data-open:not-data-closing:min-h-0! not-data-open:not-data-closing:min-w-0! not-data-open:not-data-closing:overflow-clip not-data-open:not-data-closing:border-0! not-data-open:not-data-closing:p-0!",
				"ease-out-strong transition-[opacity,translate] duration-200 not-data-open:pointer-events-none not-data-open:opacity-0 data-closing:duration-150",
				// Why no transition on a closed panel: an open gives each closed panel its direction, and a slide to it would
				// restyle and lay out each hidden panel on each frame of the open.
				"not-data-open:not-data-closing:transition-none",
				"motion-safe:not-data-open:-translate-y-1 motion-safe:data-direction:not-data-open:translate-y-0 motion-safe:data-[direction=backward]:not-data-open:-translate-x-1 motion-safe:data-[direction=forward]:not-data-open:translate-x-1",
				// The same start state, for a browser that shows a closed panel as `display: none`.
				"starting:opacity-0 motion-safe:starting:-translate-y-1 motion-safe:data-direction:starting:translate-y-0 motion-safe:data-[direction=backward]:starting:-translate-x-1 motion-safe:data-[direction=forward]:starting:translate-x-1",
				// Why only a fade under a viewport: the viewport's morph shows the move. Chromium's anchor reads a translate and
				// Firefox's does not, so a settle or a slide would part the surface from the links in one of them.
				"supports-[anchor-name:--a]:group-data-viewport/disclosure-nav:translate-none! supports-[anchor-name:--a]:group-data-viewport/disclosure-nav:transition-opacity",
				"motion-reduce:transition-opacity",
				className,
			)}
			{...props}
			ref={composedRef}
			// Why after the props: the trigger's `aria-controls` names this id.
			id={contentId}
		>
			{children}
		</Comp>
	);
};

export {
	//,
	Root,
	Item,
	Trigger,
	Content,
};
