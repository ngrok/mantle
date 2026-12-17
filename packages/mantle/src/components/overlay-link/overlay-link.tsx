import type { ComponentProps } from "react";
import type { SelfClosingWithAsChild, WithAsChild } from "../../types/as-child.js";
import { cx } from "../../utils/cx/cx.js";
import type { WithDataSlot } from "../../utils/data-slot.js";
import { joinDataSlot } from "../../utils/data-slot.js";
import { Slot } from "../slot/index.js";

/**
 * Lifts every control in a box above the box's overlay link or button, so the control takes its
 * own clicks. Why `:where` on both sides: the rule has no specificity, so a control that sets its
 * own position, such as a sticky cell's button, keeps it.
 */
const overlayControlsClassName =
	"[:where(&)_:where(a[href],button,input,select,textarea,summary,[tabindex])]:relative [:where(&)_:where(a[href],button,input,select,textarea,summary,[tabindex])]:z-1";

/**
 * The overlay: it covers its positioned ancestor and paints above its static content, so the
 * browser treats a pointer anywhere on the box as on the link. It draws no focus style; the box
 * draws the ring. `z-0` is a class, so the control rule above does not lift the overlay.
 */
const overlayTargetClassName = "absolute inset-0 z-0 outline-hidden";

type OverlayLinkRootProps = ComponentProps<"div"> & WithAsChild & WithDataSlot;

/**
 * The box that the overlay link covers. Renders a positioned `<div>`, lifts each link, button,
 * and form control inside it above the overlay, and draws mantle's focus ring while the overlay
 * link has keyboard focus.
 *
 * | Data Attribute | Value                 | Description                                                    |
 * | -------------- | --------------------- | -------------------------------------------------------------- |
 * | `data-slot`    | `"overlay-link-root"` | On the box, and joined onto the child under `asChild`.         |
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
			data-slot={joinDataSlot(dataSlot, "overlay-link-root")}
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

type OverlayLinkLinkProps = Omit<ComponentProps<"a">, "aria-label" | "children"> &
	SelfClosingWithAsChild &
	WithDataSlot & {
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
	"data-slot": dataSlot,
	asChild = false,
	className,
	...props
}: OverlayLinkLinkProps) {
	const Component = asChild ? Slot : "a";
	return (
		<Component
			data-slot={joinDataSlot(dataSlot, "overlay-link-link")}
			className={cx(overlayTargetClassName, className)}
			{...props}
		/>
	);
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
			className={cx("relative z-1 cursor-text", className)}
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
