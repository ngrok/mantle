"use client";

import { CaretDownBoldIcon } from "@ngrok/mantle-icons/CaretDownBold";
import { ListIcon } from "@ngrok/mantle-icons/List";
import { XIcon } from "@ngrok/mantle-icons/X";
import { type ComponentProps, createContext, useContext, useId } from "react";
import invariant from "tiny-invariant";
import { connectDisclosureNav } from "../../behaviors/disclosure-nav.js";
import type { SelfClosingWithAsChild, WithAsChild } from "../../types/as-child.js";
import { useComposedRefs } from "../../utils/compose-refs/use-composed-refs.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { supportsBeforeMatch } from "../../utils/supports-before-match.js";
import { Slot } from "../slot/index.js";

/** The id of the item's panel, which joins its trigger to it. */
const ItemContext = createContext<string | null>(null);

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

/**
 * Makes a closed panel `hidden="until-found"` when it mounts, where the
 * browser supports it, so a find in the page reaches it. Why at mount and not
 * when the nav connects: a panel that a route adds later is searchable too.
 * React renders `hidden` as a boolean, and does not write it again while the
 * prop stays the same.
 */
const upgradeHidden = (panel: HTMLElement) => {
	if (panel.hasAttribute("hidden") && supportsBeforeMatch()) {
		panel.setAttribute("hidden", "until-found");
	}
};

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
	};

	if (asChild) {
		// Why `type` also under `asChild`: a slotted `<button>` in a form would submit it.
		return (
			<Slot type="button" {...triggerProps}>
				{children}
			</Slot>
		);
	}

	return (
		<button type="button" {...triggerProps}>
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
 * | `hidden`         | `"until-found"` \| `""`          | Present while closed. `"until-found"` where the browser supports it, so a find in the page opens the panel that holds the match. |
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
		 * same names as `Popover.Content`. A panel in the mobile overlay ignores it.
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
	const own = (panel: HTMLDivElement | null) => {
		if (panel == null) {
			return;
		}
		panel.id = contentId;
		// Why: a panel that remounts while its trigger is expanded shows, so the trigger names an open panel.
		const trigger = panel.ownerDocument.querySelector(`[aria-controls="${contentId}"]`);
		if (trigger?.getAttribute("aria-expanded") === "true") {
			panel.removeAttribute("hidden");
			panel.setAttribute("data-open", "");
		} else {
			upgradeHidden(panel);
		}
	};
	const composedRef = useComposedRefs<HTMLDivElement>(own, ref);

	return (
		<Comp
			// Why `hidden` and not CSS alone: a closed panel stays out of reach also with no stylesheet, and in jsdom.
			hidden
			data-slot={joinDataSlot(dataSlot, "disclosure-nav-content")}
			className={cx(
				// Why no anchor positioning: the item is the panel's containing block, and an anchor costs a layout pass.
				"absolute top-full z-20 mt-2",
				align === "start" && "left-0",
				// Why auto margins in a wide box and not a translate: an anchored viewport reads the box without its transforms, and each supported browser centers this way.
				align === "center" && "inset-x-[-100vw] mx-auto w-max",
				align === "end" && "right-0",
				// In the mobile overlay, the panel opens inline under its trigger.
				"basis-full max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:static max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:mx-0 max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:mt-0 max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:w-full max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:border-transparent max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:bg-transparent max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:shadow-none max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:py-0 max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:ps-3 max-lg:in-[[data-slot~=disclosure-nav-list-trigger]~*]:pe-0",
				// Only a viewport reads the open panel's box, through this anchor.
				"group-data-viewport/disclosure-nav:data-closing:[anchor-name:--disclosure-nav-content] group-data-viewport/disclosure-nav:data-open:[anchor-name:--disclosure-nav-content]",
				"border-popover bg-popover rounded-lg border p-2 shadow-md",
				// Why the support check: without anchor positioning the viewport cannot take the panel's box, so the panel keeps its own surface.
				"supports-[anchor-name:--a]:group-data-viewport/disclosure-nav:border-transparent supports-[anchor-name:--a]:group-data-viewport/disclosure-nav:bg-transparent supports-[anchor-name:--a]:group-data-viewport/disclosure-nav:shadow-none",
				// A closed `hidden="until-found"` panel keeps its box, so the closed state draws nothing. Why no size: a closed box adds no scroll width to the page, also where a transform holds the nav.
				"not-data-open:not-data-closing:size-0! not-data-open:not-data-closing:overflow-clip not-data-open:not-data-closing:border-0! not-data-open:not-data-closing:p-0!",
				"ease-out-strong transition-[opacity,translate] duration-200 not-data-open:pointer-events-none not-data-open:opacity-0 data-closing:duration-150",
				"motion-safe:not-data-open:-translate-y-1 motion-safe:data-direction:not-data-open:translate-y-0 motion-safe:data-[direction=backward]:not-data-open:-translate-x-1 motion-safe:data-[direction=forward]:not-data-open:translate-x-1",
				// The same start state, for a browser that shows a closed panel as `display: none`.
				"starting:opacity-0 motion-safe:starting:-translate-y-1 motion-safe:data-direction:starting:translate-y-0 motion-safe:data-[direction=backward]:starting:-translate-x-1 motion-safe:data-[direction=forward]:starting:translate-x-1",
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

type ListTriggerProps = Omit<ComponentProps<"button">, "children" | "aria-label"> &
	SelfClosingWithAsChild &
	WithDataSlot & {
		/** The name of the button, such as `"Site navigation"`. It shows only an icon. */
		"aria-label": string;
	};

/**
 * The menu button that shows the whole list on a small screen. Renders a
 * `<button>` with `aria-expanded` and `aria-controls`, which shows only
 * below the `lg` breakpoint. Put it right before the top-level
 * `DisclosureNav.List`. Below `lg`, that list is hidden until a press on this
 * button opens it as a full-height overlay under the nav: the page stops
 * scrolling, each panel opens inline, and focus stays free to leave. A second
 * `Escape` after the one that closes a panel, a press on a link, focus that
 * leaves the nav, or a window that widens past `lg` closes the overlay.
 * Without a `ListTrigger`, the list stays in one row at each width.
 *
 * | Data Attribute  | Value                               | Description                                                                 |
 * | --------------- | ----------------------------------- | --------------------------------------------------------------------------- |
 * | `data-slot`     | `"disclosure-nav-list-trigger"`     | Always present.                                                             |
 * | `aria-expanded` | `"true"` \| `"false"`               | Whether the overlay shows. Style with `aria-expanded:`.                     |
 * | `data-mantle-scroll-lock` | present while the overlay shows | Presence-only. On `<html>`. The page stops scrolling.                   |
 *
 * The overlay list gets `--disclosure-nav-list-top` and
 * `--disclosure-nav-list-left` in its `style` when it opens: the bottom and the
 * left of the nav in the viewport, so it fills the screen under the nav.
 *
 * @see https://mantle.ngrok.com/components/navigation/disclosure-nav#disclosurenavlisttrigger
 *
 * @example
 * ```tsx
 * <DisclosureNav.Root aria-label="Main">
 * 	<DisclosureNav.ListTrigger aria-label="Site navigation" />
 * 	<DisclosureNav.List>
 * 		<DisclosureNav.Item>
 * 			<DisclosureNav.Link href="/pricing">Pricing</DisclosureNav.Link>
 * 		</DisclosureNav.Item>
 * 	</DisclosureNav.List>
 * </DisclosureNav.Root>
 * ```
 */
const ListTrigger = ({
	asChild,
	className,
	"data-slot": dataSlot,
	ref,
	...props
}: ListTriggerProps) => {
	const triggerProps = {
		ref,
		"aria-expanded": false,
		"data-slot": joinDataSlot(dataSlot, "disclosure-nav-list-trigger"),
		className: cx(
			"peer/disclosure-nav-list-trigger text-body hover:text-strong aria-expanded:text-strong focus-visible:focus-ring inline-flex size-9 cursor-pointer items-center justify-center rounded-md outline-none lg:hidden",
			className,
		),
		...props,
	};

	if (asChild) {
		// Why `type` also under `asChild`: a slotted `<button>` in a form would submit it.
		return <Slot type="button" {...triggerProps} />;
	}

	// Why two icons in one grid cell: they cross-fade on `aria-expanded`, with no render.
	const icon =
		"col-start-1 row-start-1 ease-out-strong duration-150 motion-safe:transition-[opacity,scale] motion-reduce:transition-opacity";
	return (
		<button type="button" {...triggerProps}>
			<span aria-hidden className="grid size-5">
				<span className={cx(icon, "in-aria-expanded:scale-75 in-aria-expanded:opacity-0")}>
					<ListIcon className="size-full" />
				</span>
				<span className={cx(icon, "not-in-aria-expanded:scale-75 not-in-aria-expanded:opacity-0")}>
					<XIcon className="size-full" />
				</span>
			</span>
		</button>
	);
};

export {
	//,
	Root,
	ListTrigger,
	Item,
	Trigger,
	Content,
};
