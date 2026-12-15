import { ListIcon } from "@ngrok/mantle-icons/List";
import { XIcon } from "@ngrok/mantle-icons/X";
import type { ComponentProps } from "react";
import type { SelfClosingWithAsChild, WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

/**
 * A list of items. Renders a `<ul>`: a row at the top level of the nav, and a
 * column inside a `DisclosureNav.Content`. Use one for each group of links in
 * a panel.
 *
 * @see https://mantle.ngrok.com/components/navigation/disclosure-nav#disclosurenavlist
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
const List = ({
	asChild,
	className,
	"data-slot": dataSlot,
	...props
}: ComponentProps<"ul"> & WithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "ul";

	return (
		<Comp
			data-slot={joinDataSlot(dataSlot, "disclosure-nav-list")}
			className={cx(
				"flex items-center gap-1 in-data-[slot~=disclosure-nav-content]:flex-col in-data-[slot~=disclosure-nav-content]:items-stretch",
				// Why a peer: below `lg`, the list after a `DisclosureNav.ListTrigger` is an overlay that the trigger's `aria-expanded` shows, with no script, also in the server HTML.
				// Why the layout in both states: the overlay fades out in place before it hides.
				"max-lg:[[data-slot~=disclosure-nav-list-trigger]~&]:bg-base max-lg:[[data-slot~=disclosure-nav-list-trigger]~&]:absolute max-lg:[[data-slot~=disclosure-nav-list-trigger]~&]:top-full max-lg:[[data-slot~=disclosure-nav-list-trigger]~&]:left-(--disclosure-nav-list-left) max-lg:[[data-slot~=disclosure-nav-list-trigger]~&]:z-30 max-lg:[[data-slot~=disclosure-nav-list-trigger]~&]:h-[calc(100dvh-var(--disclosure-nav-list-top,0px))] max-lg:[[data-slot~=disclosure-nav-list-trigger]~&]:w-dvw max-lg:[[data-slot~=disclosure-nav-list-trigger]~&]:flex-col max-lg:[[data-slot~=disclosure-nav-list-trigger]~&]:items-stretch max-lg:[[data-slot~=disclosure-nav-list-trigger]~&]:overflow-y-auto max-lg:[[data-slot~=disclosure-nav-list-trigger]~&]:overscroll-contain max-lg:[[data-slot~=disclosure-nav-list-trigger]~&]:px-4 max-lg:[[data-slot~=disclosure-nav-list-trigger]~&]:py-3",
				"max-lg:peer-aria-collapsed/disclosure-nav-list-trigger:hidden max-lg:peer-aria-collapsed/disclosure-nav-list-trigger:opacity-0 motion-safe:max-lg:peer-aria-collapsed/disclosure-nav-list-trigger:-translate-y-1 max-lg:peer-aria-collapsed/disclosure-nav-list-trigger:duration-150",
				"ease-out-strong transition-[opacity,translate,display] transition-discrete duration-200 max-lg:peer-aria-expanded/disclosure-nav-list-trigger:starting:opacity-0 motion-safe:max-lg:peer-aria-expanded/disclosure-nav-list-trigger:starting:-translate-y-1 motion-reduce:transition-[opacity,display]",
				className,
			)}
			{...props}
		/>
	);
};

type LinkProps = ComponentProps<"a"> &
	WithAsChild &
	WithDataSlot & {
		/**
		 * Whether the link goes to the page that shows now. Sets
		 * `aria-current="page"`. A router link that sets `aria-current` itself
		 * through `asChild` needs no `current`.
		 * @default false
		 */
		current?: boolean;
	};

/**
 * A link in the nav, at the top level or in a panel. Renders an `<a>`. A
 * press on it closes the open panel, unless a modifier key opens it in a new
 * tab. Compose your router's link with `asChild`.
 *
 * | Data Attribute | Value                     | Description                                       |
 * | -------------- | ------------------------- | ------------------------------------------------- |
 * | `data-slot`    | `"disclosure-nav-link"`   | Always present.                                   |
 * | `aria-current` | `"page"`                  | Present with `current`. Style with `aria-current:`. |
 *
 * @see https://mantle.ngrok.com/components/navigation/disclosure-nav#disclosurenavlink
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
const Link = ({
	asChild,
	className,
	current = false,
	"data-slot": dataSlot,
	...props
}: LinkProps) => {
	const Comp = asChild ? Slot : "a";

	return (
		<Comp
			aria-current={current ? "page" : undefined}
			data-slot={joinDataSlot(dataSlot, "disclosure-nav-link")}
			className={cx(
				"text-body hover:text-strong aria-[current=page]:text-strong focus-visible:focus-ring block grow rounded-md px-3 py-2 text-sm font-medium outline-none",
				className,
			)}
			{...props}
		/>
	);
};

/**
 * The one surface that every panel shares. With a viewport, the panels draw
 * no surface of their own: the viewport moves and resizes to the open panel,
 * so a switch from one panel to the next morphs one box. Put it last in
 * `DisclosureNav.Root`. It reads the open panel through CSS anchor
 * positioning, with no script. A browser without anchor positioning hides
 * the viewport, and each panel draws its own surface, with no morph.
 *
 * | Data Attribute | Value                         | Description     |
 * | -------------- | ----------------------------- | --------------- |
 * | `data-slot`    | `"disclosure-nav-viewport"`   | Always present. |
 *
 * @see https://mantle.ngrok.com/components/navigation/disclosure-nav#disclosurenavviewport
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
const Viewport = ({
	asChild,
	className,
	"data-slot": dataSlot,
	...props
}: Omit<ComponentProps<"div">, "children"> & SelfClosingWithAsChild & WithDataSlot) => {
	const Comp = asChild ? Slot : "div";

	return (
		<Comp
			aria-hidden
			data-slot={joinDataSlot(dataSlot, "disclosure-nav-viewport")}
			className={cx(
				// Why the support check: without anchor positioning the viewport has no box, and each panel draws its own surface.
				"absolute z-10 hidden supports-[anchor-name:--a]:group-data-closing/disclosure-nav:block supports-[anchor-name:--a]:group-data-open/disclosure-nav:block",
				// Why: in the mobile overlay, each panel opens inline with no surface to share.
				"max-lg:peer-aria-expanded/disclosure-nav-list-trigger:hidden!",
				// Why four edges and not a size: each edge moves only between its two ends. A left and a width that a quick
				// switch back and forth sets at different points of their curves can sum to an edge past the window.
				"inset-[anchor(top)_anchor(right)_anchor(bottom)_anchor(left)] [position-anchor:--disclosure-nav-content]",
				"border-popover bg-popover rounded-lg border shadow-md",
				// Why no settle of its own: the viewport follows the open panel's settle through its anchor, so a second one doubles it.
				"ease-out-strong transition-[opacity,inset] duration-200 starting:opacity-0",
				"group-data-closing/disclosure-nav:opacity-0 group-data-closing/disclosure-nav:duration-150",
				"motion-reduce:transition-opacity",
				className,
			)}
			{...props}
		/>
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
	// Why `??` and not a `type` before the spread: a `type: undefined` in `props`
	// would drop the default, and a typeless button in a form submits it.
	const type = props.type ?? "button";
	const triggerProps = {
		ref,
		"aria-expanded": false,
		"data-slot": joinDataSlot(dataSlot, "disclosure-nav-list-trigger"),
		className: cx(
			"peer/disclosure-nav-list-trigger text-body hover:text-strong aria-expanded:text-strong focus-visible:focus-ring inline-flex size-9 cursor-pointer items-center justify-center rounded-md outline-none lg:hidden",
			className,
		),
		...props,
		type,
	};

	if (asChild) {
		// Why `type` also under `asChild`: a slotted `<button>` in a form would submit it.
		return <Slot {...triggerProps} />;
	}

	// Why two icons in one grid cell: they cross-fade on `aria-expanded`, with no render.
	const icon =
		"col-start-1 row-start-1 ease-out-strong duration-150 motion-safe:transition-[opacity,scale] motion-reduce:transition-opacity";
	return (
		// oxlint-disable-next-line react/button-has-type -- `type` falls back to "button".
		<button {...triggerProps} type={type}>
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
	List,
	ListTrigger,
	Link,
	Viewport,
};
