import { cloneElement, isValidElement, type ComponentProps, type ReactElement } from "react";
import type { WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

/**
 * Lifts every control in a box above the box's overlay link or button, so the control takes its
 * own clicks. Why `:where` on both sides: the rule has no specificity, so a control that sets its
 * own position, such as a sticky cell's button, keeps it. Why `label`: a click on a control's label
 * toggles the control. Why `:enabled`: a disabled control takes no click, so the box takes it. Why not a `td` or `th` with `tabindex`: a positioned cell would hold the
 * overlay inside itself.
 */
const overlayControlsClassName =
	"[:where(&)_:where(a[href],button:enabled,input:enabled,select:enabled,textarea:enabled,summary,label,[tabindex]:not(td,th))]:relative [:where(&)_:where(a[href],button:enabled,input:enabled,select:enabled,textarea:enabled,summary,label,[tabindex]:not(td,th))]:z-2";

/**
 * The overlay: it covers its positioned ancestor and paints above its static content, so the
 * browser treats a pointer anywhere on the box as on the link. It draws no focus style; the box
 * draws the ring. Why `z-1`: positioned content that follows the overlay with no `z-index`, such
 * as an avatar, paints under it, so a click there opens the link. Lifted controls sit at `z-2`.
 */
const overlayTargetClassName = "absolute inset-0 z-1 outline-hidden";

type OverlayLinkRootProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

/**
 * The box that the overlay link covers. Renders a positioned `<div>`, lifts each link, button,
 * and form control inside it above the overlay, and draws mantle's focus ring while the overlay
 * link has keyboard focus.
 *
 * | Data Attribute | Value                 | Description                                                    |
 * | -------------- | --------------------- | -------------------------------------------------------------- |
 * | `data-slot`    | `"overlay-link"`      | On the box, and joined onto the child under `asChild`.         |
 *
 * @see https://mantle.ngrok.com/components/primitives/overlay-link#overlaylinkroot
 *
 * @example
 * ```tsx
 * <OverlayLink.Root className="rounded-xl border p-4 hover:bg-card-hover">
 *   <OverlayLink.Link asChild aria-label="Endpoint ep_123">
 *     <Link to="/endpoints/ep_123" />
 *   </OverlayLink.Link>
 *   <h2>https://api.example.com</h2>
 *   <OverlayLink.Raised>ep_123</OverlayLink.Raised>
 *   <Button type="button" appearance="outlined" intent="neutral">Pause</Button>
 * </OverlayLink.Root>
 * ```
 */
function Root({
	"data-slot": dataSlot,
	asChild = false,
	className,
	...props
}: OverlayLinkRootProps) {
	const Component = asChild ? Slot : "div";
	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "overlay-link")}
			className={cx(
				"relative",
				overlayControlsClassName,
				"has-[[data-slot~=overlay-link-link]:focus-visible]:focus-ring",
				className,
			)}
			{...props}
		/>
	);
}

type OverlayLinkLinkProps = Omit<ComponentProps<"a">, "aria-label" | "children" | "href"> &
	WithDataSlot &
	(
		| {
				/**
				 * Renders the single child, such as your router's link, with the link's props.
				 *
				 * @default false
				 */
				asChild: true;
				/** The child that renders the `<a>`, with its own `to` or `href`. Required with `asChild`. */
				children: ReactElement;
				href?: never;
		  }
		| {
				asChild?: false;
				children?: undefined;
				/**
				 * The URL to open. Required without `asChild`, because an `<a>` with no
				 * `href` is not a link. With `asChild`, the child sets it.
				 */
				href: string;
		  }
	) & {
		/**
		 * The name of the link for screen readers and voice control. Required, because the link
		 * shows no text of its own. Name the target, such as `Endpoint ep_123`, so two boxes never
		 * share a name.
		 */
		"aria-label": string;
	};

/**
 * The link that covers its `OverlayLink.Root`. Renders an `<a>` with no visible content, so a
 * pointer anywhere on the box is on the link: the browser shows its URL, offers its menu on a
 * right-click, and opens it in a new tab on a middle-click or a modified click. It works before
 * hydration, and it is one tab stop.
 *
 * Pass `href` for a document navigation. Pass `asChild` with your router's link for a client
 * navigation; mantle imports no router.
 *
 * | Data Attribute | Value                 | Description                                            |
 * | -------------- | --------------------- | ------------------------------------------------------ |
 * | `data-slot`    | `"overlay-link-link"` | On the link, and joined onto the child under `asChild`. |
 *
 * @see https://mantle.ngrok.com/components/primitives/overlay-link#overlaylinklink
 *
 * @example
 * ```tsx
 * <OverlayLink.Root className="rounded-xl border p-4 hover:bg-card-hover">
 *   <OverlayLink.Link asChild aria-label="Endpoint ep_123">
 *     <Link to="/endpoints/ep_123" />
 *   </OverlayLink.Link>
 *   <h2>https://api.example.com</h2>
 *   <OverlayLink.Raised>ep_123</OverlayLink.Raised>
 *   <Button type="button" appearance="outlined" intent="neutral">Pause</Button>
 * </OverlayLink.Root>
 * ```
 */
function OverlayLinkLink({
	"aria-label": ariaLabel,
	"data-slot": dataSlot,
	asChild = false,
	children,
	className,
	...props
}: OverlayLinkLinkProps) {
	const shared = {
		"aria-label": ariaLabel,
		"data-slot": joinDataSlot(dataSlot, "overlay-link-link"),
		className: cx(overlayTargetClassName, className),
		...props,
	};
	if (asChild) {
		// Why clone the name in: a child's own `aria-label`, even `undefined`, wins over `Slot`'s,
		// and the link shows no text to fall back on.
		const child =
			isValidElement<{ "aria-label"?: string }>(children) && children.props["aria-label"] == null
				? cloneElement(children, { "aria-label": ariaLabel })
				: children;
		return <Slot {...shared}>{child}</Slot>;
	}
	return <a {...shared} />;
}

type OverlayLinkRaisedProps = ComponentProps<"span"> & WithAsChild & WithDataSlot;

/**
 * Content that sits above the overlay link. Renders a `<span>`. A pointer on it reaches the
 * content, not the link: its text selects with a drag, and a click on it does not open the link.
 * Controls need no wrapper; `OverlayLink.Root` lifts them.
 *
 * | Data Attribute | Value                   | Description                                             |
 * | -------------- | ----------------------- | ------------------------------------------------------- |
 * | `data-slot`    | `"overlay-link-raised"` | On the span, and joined onto the child under `asChild`. |
 *
 * @see https://mantle.ngrok.com/components/primitives/overlay-link#overlaylinkraised
 *
 * @example
 * ```tsx
 * <OverlayLink.Root className="rounded-xl border p-4 hover:bg-card-hover">
 *   <OverlayLink.Link asChild aria-label="Endpoint ep_123">
 *     <Link to="/endpoints/ep_123" />
 *   </OverlayLink.Link>
 *   <h2>https://api.example.com</h2>
 *   <OverlayLink.Raised>ep_123</OverlayLink.Raised>
 *   <Button type="button" appearance="outlined" intent="neutral">Pause</Button>
 * </OverlayLink.Root>
 * ```
 */
function Raised({
	"data-slot": dataSlot,
	asChild = false,
	className,
	...props
}: OverlayLinkRaisedProps) {
	const Component = asChild ? Slot : "span";
	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "overlay-link-raised")}
			className={cx("relative z-2 cursor-text", className)}
			{...props}
		/>
	);
}

export {
	//,
	Root,
	OverlayLinkLink,
	Raised,
	overlayControlsClassName,
	overlayTargetClassName,
};

export type {
	//,
	OverlayLinkLinkProps,
	OverlayLinkRaisedProps,
	OverlayLinkRootProps,
};
